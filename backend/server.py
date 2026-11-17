"""Aurique by Smart Sense — premium smart ring/bracelet companion API.

All routes are mounted under /api. Auth via JWT bearer tokens.
Synthetic but realistic, circadian-aware health data is generated on a
schedule per paired device and on manual "Check Now" requests.
"""
from __future__ import annotations

import asyncio
import logging
import os
import random
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional, Literal

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.routing import APIRouter
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

from auth import (
    create_access_token,
    get_current_user_id,
    hash_password,
    verify_password,
)
from data_generator import (
    discover_devices,
    generate_history,
    generate_reading_bundle,
    generate_sleep_session,
    generate_sleep_insights,
)
from models import (
    Alert,
    DeviceSettings,
    DiscoveredDevice,
    FirmwareUpdateState,
    ForgotPasswordRequest,
    PairDeviceRequest,
    PairedDevice,
    ProfileUpdate,
    ReadingBundle,
    RefreshRequest,
    ResetPasswordRequest,
    SleepSession,
    TokenResponse,
    UserLogin,
    UserPublic,
    UserRegister,
    _now,
    _uid,
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("aurique")

# ---------- DB ----------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get("DB_NAME", "aurique_db")]

# Collections
users_col = db.users
devices_col = db.devices
readings_col = db.readings
sleep_col = db.sleep_sessions
alerts_col = db.alerts
firmware_col = db.firmware_state
refresh_col = db.refresh_tokens
reset_col = db.password_resets


# ---------- Helpers ----------
def _clean(doc: dict | None) -> dict | None:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


async def _seed_demo_user():
    existing = await users_col.find_one({"email": "demo@aurique.com"})
    if existing:
        return
    user = {
        "id": _uid(),
        "email": "demo@aurique.com",
        "name": "Aurelia Demo",
        "password_hash": hash_password("Aurique123!"),
        "created_at": _now(),
        "date_of_birth": "1995-04-12",
        "height_cm": 168.0,
        "weight_kg": 58.0,
        "daily_step_goal": 8000,
        "daily_sleep_goal_hours": 8.0,
    }
    await users_col.insert_one(user)
    logger.info("Seeded demo user demo@aurique.com / Aurique123!")


async def _get_user_doc(user_id: str) -> dict:
    user = await users_col.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


async def _create_alert(user_id: str, type_: str, severity: str, title: str, message: str) -> dict:
    alert = {
        "id": _uid(),
        "user_id": user_id,
        "type": type_,
        "severity": severity,
        "title": title,
        "message": message,
        "created_at": _now(),
        "read": False,
    }
    await alerts_col.insert_one(alert.copy())
    return _clean(alert)


async def _maybe_alert_low_battery(user_id: str, device: dict):
    if not device.get("settings", {}).get("low_battery_alerts", True):
        return
    if device.get("battery_level", 100) < 10:
        # Don't spam: only create if no unread low_battery alert in last 6 hours
        cutoff = (datetime.now(timezone.utc) - timedelta(hours=6)).isoformat()
        existing = await alerts_col.find_one({
            "user_id": user_id,
            "type": "low_battery",
            "created_at": {"$gte": cutoff},
        })
        if not existing:
            await _create_alert(
                user_id, "low_battery", "warning",
                "Low battery",
                f"Your {device['name']} is at {device['battery_level']}%. Charge soon to keep tracking.",
            )


async def _drain_battery(device: dict, by_percent: float = 0.5):
    new_level = max(0, int(device.get("battery_level", 100) - by_percent))
    device["battery_level"] = new_level
    device["last_sync_at"] = _now()
    await devices_col.update_one(
        {"id": device["id"], "user_id": device["user_id"]},
        {"$set": {"battery_level": new_level, "last_sync_at": device["last_sync_at"]}},
    )


# ---------- Background scheduler ----------
_scheduler_task: Optional[asyncio.Task] = None


async def _scheduler_loop():
    """Every minute, for each paired device whose interval has elapsed, generate a reading."""
    logger.info("Scheduler started")
    while True:
        try:
            now = datetime.now(timezone.utc)
            cursor = devices_col.find({"connected": True})
            async for device in cursor:
                device = _clean(device)
                interval = device.get("settings", {}).get("measurement_interval_minutes", 15)
                last_sync = device.get("last_sync_at")
                try:
                    last_dt = datetime.fromisoformat(last_sync) if last_sync else now - timedelta(minutes=interval + 1)
                except Exception:
                    last_dt = now - timedelta(minutes=interval + 1)
                if (now - last_dt).total_seconds() >= interval * 60:
                    user = await _get_user_doc(device["user_id"])
                    bundle = generate_reading_bundle(
                        user_id=device["user_id"],
                        device_id=device["id"],
                        weight_kg=user.get("weight_kg") or 60.0,
                        interval_minutes=interval,
                        source="auto",
                    )
                    await readings_col.insert_one(bundle.copy())
                    await _drain_battery(device, by_percent=random.uniform(0.2, 0.5))
                    await _maybe_alert_low_battery(device["user_id"], device)
                    # Abnormal readings alert
                    if device.get("settings", {}).get("abnormal_readings_alerts", True):
                        if bundle["heart_rate"] > 110:
                            await _create_alert(
                                device["user_id"], "abnormal_heart_rate", "warning",
                                "Elevated heart rate",
                                f"Heart rate reached {bundle['heart_rate']} bpm. Take a deep breath.",
                            )
                        if bundle["spo2"] < 92:
                            await _create_alert(
                                device["user_id"], "abnormal_spo2", "warning",
                                "Low SpO\u2082",
                                f"Blood oxygen dropped to {bundle['spo2']}%. Reposition the device and try again.",
                            )
        except Exception as e:
            logger.exception("Scheduler tick failed: %s", e)
        await asyncio.sleep(60)


# ---------- App lifecycle ----------
@asynccontextmanager
async def lifespan(app: FastAPI):
    await _seed_demo_user()
    global _scheduler_task
    _scheduler_task = asyncio.create_task(_scheduler_loop())
    logger.info("Aurique API ready")
    try:
        yield
    finally:
        if _scheduler_task:
            _scheduler_task.cancel()
            try:
                await _scheduler_task
            except Exception:
                pass
        client.close()


app = FastAPI(title="Aurique API", lifespan=lifespan)
api = APIRouter(prefix="/api")


# ---------- Health ----------
@api.get("/")
async def root():
    return {"app": "Aurique by Smart Sense", "status": "ok", "time": _now()}


# ---------- Auth ----------
def _user_public(user: dict) -> dict:
    return {
        "id": user["id"],
        "email": user["email"],
        "name": user["name"],
        "created_at": user["created_at"],
        "date_of_birth": user.get("date_of_birth"),
        "height_cm": user.get("height_cm"),
        "weight_kg": user.get("weight_kg"),
        "daily_step_goal": user.get("daily_step_goal", 8000),
        "daily_sleep_goal_hours": user.get("daily_sleep_goal_hours", 8.0),
        "units": user.get("units", "metric"),
        "hr_zone_rest": user.get("hr_zone_rest", 60),
        "hr_zone_max": user.get("hr_zone_max", 180),
        "avatar_url": user.get("avatar_url"),
    }


async def _issue_refresh_token(user_id: str) -> str:
    token = _uid() + _uid()
    await refresh_col.insert_one({
        "token": token,
        "user_id": user_id,
        "created_at": _now(),
        "expires_at": (datetime.now(timezone.utc) + timedelta(days=60)).isoformat(),
        "revoked": False,
    })
    return token


def _token_pair(user: dict) -> dict:
    access = create_access_token(user["id"], user["email"])
    return {"access_token": access, "token_type": "bearer", "expires_in": 60 * 60 * 24 * 30}


@api.post("/auth/register", response_model=TokenResponse)
async def register(body: UserRegister):
    existing = await users_col.find_one({"email": body.email.lower()})
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    user = {
        "id": _uid(),
        "email": body.email.lower(),
        "name": body.name,
        "password_hash": hash_password(body.password),
        "created_at": _now(),
        "daily_step_goal": 8000,
        "daily_sleep_goal_hours": 8.0,
        "units": "metric",
        "hr_zone_rest": 60,
        "hr_zone_max": 180,
    }
    await users_col.insert_one(user.copy())
    refresh = await _issue_refresh_token(user["id"])
    return {**_token_pair(user), "refresh_token": refresh, "user": _user_public(user)}


@api.post("/auth/login", response_model=TokenResponse)
async def login(body: UserLogin):
    user = await users_col.find_one({"email": body.email.lower()}, {"_id": 0})
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    refresh = await _issue_refresh_token(user["id"])
    return {**_token_pair(user), "refresh_token": refresh, "user": _user_public(user)}


@api.post("/auth/refresh")
async def refresh_token(body: RefreshRequest):
    record = await refresh_col.find_one({"token": body.refresh_token, "revoked": False})
    if not record:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    try:
        exp = datetime.fromisoformat(record["expires_at"])
        if exp < datetime.now(timezone.utc):
            raise HTTPException(status_code=401, detail="Refresh token expired")
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await users_col.find_one({"id": record["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    # Rotate refresh
    await refresh_col.update_one({"token": body.refresh_token}, {"$set": {"revoked": True}})
    new_refresh = await _issue_refresh_token(user["id"])
    return {**_token_pair(user), "refresh_token": new_refresh, "user": _user_public(user)}


@api.post("/auth/logout")
async def logout_endpoint(body: Optional[RefreshRequest] = None, user_id: str = Depends(get_current_user_id)):
    if body and body.refresh_token:
        await refresh_col.update_one({"token": body.refresh_token, "user_id": user_id}, {"$set": {"revoked": True}})
    else:
        await refresh_col.update_many({"user_id": user_id}, {"$set": {"revoked": True}})
    return {"success": True}


@api.post("/auth/forgot-password")
async def forgot_password(body: ForgotPasswordRequest):
    user = await users_col.find_one({"email": body.email.lower()})
    # Always return success to prevent email enumeration
    if user:
        token = _uid()
        await reset_col.insert_one({
            "token": token,
            "user_id": user["id"],
            "created_at": _now(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(),
            "used": False,
        })
        logger.info("Password reset token for %s: %s (MOCK email)", body.email, token)
        # In production: send email via SES/SendGrid. For demo: surface in response.
        return {"success": True, "message": "If the email exists, a reset link has been sent.", "demo_token": token}
    return {"success": True, "message": "If the email exists, a reset link has been sent."}


@api.post("/auth/reset-password")
async def reset_password(body: ResetPasswordRequest):
    record = await reset_col.find_one({"token": body.token, "used": False})
    if not record:
        raise HTTPException(status_code=400, detail="Invalid or used reset token")
    try:
        if datetime.fromisoformat(record["expires_at"]) < datetime.now(timezone.utc):
            raise HTTPException(status_code=400, detail="Reset token expired")
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid token")
    new_hash = hash_password(body.new_password)
    await users_col.update_one({"id": record["user_id"]}, {"$set": {"password_hash": new_hash}})
    await reset_col.update_one({"token": body.token}, {"$set": {"used": True}})
    await refresh_col.update_many({"user_id": record["user_id"]}, {"$set": {"revoked": True}})
    return {"success": True, "message": "Password updated. Please sign in with your new password."}


@api.get("/auth/me", response_model=UserPublic)
async def me(user_id: str = Depends(get_current_user_id)):
    user = await _get_user_doc(user_id)
    return _user_public(user)


@api.put("/profile", response_model=UserPublic)
async def update_profile(body: ProfileUpdate, user_id: str = Depends(get_current_user_id)):
    update = {k: v for k, v in body.model_dump().items() if v is not None}
    if update:
        await users_col.update_one({"id": user_id}, {"$set": update})
    user = await _get_user_doc(user_id)
    return _user_public(user)


# ---------- Device ----------
@api.get("/device/scan", response_model=List[DiscoveredDevice])
async def scan_devices(user_id: str = Depends(get_current_user_id)):
    # Simulate a small scan delay handled on frontend; here we just return list.
    return discover_devices()


@api.post("/device/pair", response_model=PairedDevice)
async def pair_device(body: PairDeviceRequest, user_id: str = Depends(get_current_user_id)):
    # Enforce one-device-per-user
    existing = await devices_col.find_one({"user_id": user_id})
    if existing:
        raise HTTPException(
            status_code=409,
            detail="You already have a paired device. Unpair it first to add a new one.",
        )
    # Look up the simulated discovered device by id
    discovered = next((d for d in discover_devices() if d["id"] == body.device_id), None)
    if not discovered:
        # Allow pairing any plausible AUR-* id with default
        if not body.device_id.startswith("AUR-"):
            raise HTTPException(status_code=404, detail="Device not found in scan results")
        discovered = {
            "id": body.device_id,
            "name": "Aurique Device",
            "model": "Ring Pro",
            "type": "ring",
            "color": "Rose Gold",
            "rssi": -55,
        }
    device = {
        "id": discovered["id"],
        "user_id": user_id,
        "name": discovered["name"],
        "model": discovered["model"],
        "type": discovered["type"],
        "color": discovered["color"],
        "battery_level": random.randint(72, 99),
        "firmware_version": "1.4.2",
        "latest_firmware": "1.5.0",
        "signal_strength": discovered["rssi"],
        "connected": True,
        "paired_at": _now(),
        "last_sync_at": _now(),
        "settings": DeviceSettings().model_dump(),
    }
    await devices_col.insert_one(device.copy())

    # Backfill history so charts have data immediately
    user = await _get_user_doc(user_id)
    weight = user.get("weight_kg") or 60.0
    history = generate_history(user_id, device["id"], hours=48, step_minutes=15, weight_kg=weight)
    if history:
        await readings_col.insert_many([h.copy() for h in history])

    # Backfill last 7 sleep sessions
    sleeps = [generate_sleep_session(user_id, device["id"], nights_ago=n) for n in range(0, 7)]
    if sleeps:
        await sleep_col.insert_many([s.copy() for s in sleeps])

    # Welcome alert
    await _create_alert(
        user_id, "info", "info",
        "Welcome to Aurique",
        f"{device['name']} is paired and syncing every {device['settings']['measurement_interval_minutes']} minutes.",
    )
    # Firmware update available
    if device["firmware_version"] != device["latest_firmware"]:
        await _create_alert(
            user_id, "firmware_available", "info",
            "Firmware update available",
            f"Version {device['latest_firmware']} brings improved heart rate accuracy.",
        )

    return _clean(device)


@api.post("/device/unpair")
async def unpair_device(user_id: str = Depends(get_current_user_id)):
    device = await devices_col.find_one({"user_id": user_id})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device to unpair")
    await devices_col.delete_one({"id": device["id"], "user_id": user_id})
    await readings_col.delete_many({"user_id": user_id})
    await sleep_col.delete_many({"user_id": user_id})
    await firmware_col.delete_many({"device_id": device["id"], "user_id": user_id})
    return {"success": True, "message": "Device unpaired"}


@api.post("/device/reconnect")
async def reconnect(user_id: str = Depends(get_current_user_id)):
    device = await devices_col.find_one({"user_id": user_id})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    await devices_col.update_one(
        {"id": device["id"], "user_id": user_id},
        {"$set": {"connected": True, "signal_strength": random.randint(-65, -45), "last_sync_at": _now()}},
    )
    device = await devices_col.find_one({"user_id": user_id}, {"_id": 0})
    return device


@api.post("/device/disconnect")
async def disconnect(user_id: str = Depends(get_current_user_id)):
    """Simulate the device going out of range / off-wrist."""
    device = await devices_col.find_one({"user_id": user_id})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    await devices_col.update_one({"id": device["id"], "user_id": user_id}, {"$set": {"connected": False}})
    await _create_alert(
        user_id, "disconnected", "warning",
        "Device disconnected",
        f"We lost connection to {device['name']}. Tap reconnect when you're back in range.",
    )
    return {"success": True, "connected": False}


@api.get("/device/me")
async def get_my_device(user_id: str = Depends(get_current_user_id)):
    device = await devices_col.find_one({"user_id": user_id}, {"_id": 0})
    return device


@api.post("/device/check-now", response_model=ReadingBundle)
async def check_now(user_id: str = Depends(get_current_user_id)):
    device = await devices_col.find_one({"user_id": user_id}, {"_id": 0})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    if not device.get("connected"):
        raise HTTPException(status_code=409, detail="Device is disconnected. Reconnect first.")
    user = await _get_user_doc(user_id)
    bundle = generate_reading_bundle(
        user_id=user_id,
        device_id=device["id"],
        weight_kg=user.get("weight_kg") or 60.0,
        interval_minutes=device["settings"]["measurement_interval_minutes"],
        source="manual",
    )
    await readings_col.insert_one(bundle.copy())
    await _drain_battery(device, by_percent=0.3)
    await _maybe_alert_low_battery(user_id, device)
    return bundle


class SettingsUpdate(BaseModel):
    measurement_interval_minutes: Optional[int] = None
    notifications_enabled: Optional[bool] = None
    low_battery_alerts: Optional[bool] = None
    abnormal_readings_alerts: Optional[bool] = None
    auto_sleep_detection: Optional[bool] = None


@api.put("/device/settings", response_model=PairedDevice)
async def update_settings(body: SettingsUpdate, user_id: str = Depends(get_current_user_id)):
    device = await devices_col.find_one({"user_id": user_id})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    settings = device.get("settings", DeviceSettings().model_dump())
    for k, v in body.model_dump().items():
        if v is not None:
            settings[k] = v
    # Validate measurement interval
    if settings["measurement_interval_minutes"] not in (5, 15, 30, 60):
        raise HTTPException(status_code=400, detail="Interval must be 5, 15, 30, or 60 minutes")
    await devices_col.update_one({"id": device["id"], "user_id": user_id}, {"$set": {"settings": settings}})
    device = await devices_col.find_one({"user_id": user_id}, {"_id": 0})
    return device


@api.post("/device/firmware-update")
async def firmware_update(user_id: str = Depends(get_current_user_id)):
    device = await devices_col.find_one({"user_id": user_id})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    if device["firmware_version"] == device["latest_firmware"]:
        return {"in_progress": False, "progress": 100, "message": "Already up to date"}
    state = {
        "id": _uid(),
        "device_id": device["id"],
        "user_id": user_id,
        "in_progress": True,
        "progress": 0,
        "started_at": _now(),
        "target_version": device["latest_firmware"],
    }
    await firmware_col.update_one(
        {"device_id": device["id"], "user_id": user_id},
        {"$set": state},
        upsert=True,
    )
    # Schedule async progress update
    asyncio.create_task(_simulate_firmware_progress(device["id"], user_id, device["latest_firmware"]))
    return {"in_progress": True, "progress": 0, "target_version": device["latest_firmware"]}


async def _simulate_firmware_progress(device_id: str, user_id: str, target_version: str):
    try:
        for p in [10, 25, 45, 65, 85, 100]:
            await asyncio.sleep(2.5)
            await firmware_col.update_one(
                {"device_id": device_id, "user_id": user_id},
                {"$set": {"progress": p}},
            )
        await firmware_col.update_one(
            {"device_id": device_id, "user_id": user_id},
            {"$set": {"in_progress": False, "progress": 100, "completed_at": _now()}},
        )
        await devices_col.update_one(
            {"id": device_id, "user_id": user_id},
            {"$set": {"firmware_version": target_version}},
        )
        await _create_alert(
            user_id, "info", "info",
            "Firmware updated",
            f"Your device is now running version {target_version}.",
        )
    except Exception as e:
        logger.exception("Firmware sim failed: %s", e)


@api.get("/device/firmware-status")
async def firmware_status(user_id: str = Depends(get_current_user_id)):
    state = await firmware_col.find_one({"user_id": user_id}, {"_id": 0})
    if not state:
        return {"in_progress": False, "progress": 0}
    return state


@api.post("/device/reset")
async def factory_reset(user_id: str = Depends(get_current_user_id)):
    """Factory reset = unpair + wipe device data + remove alerts about the device."""
    device = await devices_col.find_one({"user_id": user_id})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    await devices_col.delete_one({"id": device["id"], "user_id": user_id})
    await readings_col.delete_many({"user_id": user_id})
    await sleep_col.delete_many({"user_id": user_id})
    await alerts_col.delete_many({"user_id": user_id})
    await firmware_col.delete_many({"device_id": device["id"], "user_id": user_id})
    return {"success": True, "message": "Device reset to factory defaults"}


# ---------- Readings ----------
@api.get("/readings/latest")
async def readings_latest(user_id: str = Depends(get_current_user_id)):
    device = await devices_col.find_one({"user_id": user_id}, {"_id": 0})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    latest = await readings_col.find_one(
        {"user_id": user_id},
        {"_id": 0},
        sort=[("timestamp", -1)],
    )
    if not latest:
        # Generate one on-demand so dashboards never look empty
        user = await _get_user_doc(user_id)
        latest = generate_reading_bundle(
            user_id=user_id,
            device_id=device["id"],
            weight_kg=user.get("weight_kg") or 60.0,
            interval_minutes=device["settings"]["measurement_interval_minutes"],
            source="auto",
        )
        await readings_col.insert_one(latest.copy())
    return latest


@api.get("/readings/history")
async def readings_history(
    metric: Literal["heart_rate", "spo2", "skin_temperature_c", "steps_delta", "calories_delta", "stress", "recovery", "hrv_ms"] = "heart_rate",
    range_: Literal["day", "week", "month"] = "day",
    user_id: str = Depends(get_current_user_id),
):
    now = datetime.now(timezone.utc)
    if range_ == "day":
        cutoff = now - timedelta(days=1)
    elif range_ == "week":
        cutoff = now - timedelta(days=7)
    else:
        cutoff = now - timedelta(days=30)
    cursor = readings_col.find(
        {"user_id": user_id, "timestamp": {"$gte": cutoff.isoformat()}},
        {"_id": 0},
    ).sort("timestamp", 1)
    rows = await cursor.to_list(length=5000)
    return {"metric": metric, "range": range_, "points": [{"t": r["timestamp"], "v": r.get(metric)} for r in rows if r.get(metric) is not None]}


# Pydantic forbids 'range' as a param name conflict, alias via path
@api.get("/readings/history-by-range/{range_value}")
async def readings_history_alias(range_value: str, metric: str = "heart_rate", user_id: str = Depends(get_current_user_id)):
    return await readings_history(metric=metric, range_=range_value, user_id=user_id)  # type: ignore


# ---------- Insights ----------
def _safe_avg(values: list[float]) -> Optional[float]:
    return round(sum(values) / len(values), 2) if values else None


@api.get("/insights/{period}")
async def insights(period: Literal["daily", "weekly", "monthly"], user_id: str = Depends(get_current_user_id)):
    now = datetime.now(timezone.utc)
    if period == "daily":
        cutoff = now - timedelta(days=1)
        prev_cutoff = now - timedelta(days=2)
    elif period == "weekly":
        cutoff = now - timedelta(days=7)
        prev_cutoff = now - timedelta(days=14)
    else:
        cutoff = now - timedelta(days=30)
        prev_cutoff = now - timedelta(days=60)

    def _aggregate(rows: list[dict]) -> dict:
        if not rows:
            return {
                "heart_rate_avg": None, "heart_rate_min": None, "heart_rate_max": None,
                "spo2_avg": None, "spo2_min": None,
                "temperature_avg": None,
                "steps_total": 0, "calories_total": 0.0,
                "stress_avg": None, "recovery_avg": None,
                "sample_count": 0,
            }
        hrs = [r["heart_rate"] for r in rows]
        spo2s = [r["spo2"] for r in rows]
        temps = [r["skin_temperature_c"] for r in rows]
        steps = sum(r["steps_delta"] for r in rows)
        cals = sum(r["calories_delta"] for r in rows)
        return {
            "heart_rate_avg": _safe_avg(hrs),
            "heart_rate_min": min(hrs),
            "heart_rate_max": max(hrs),
            "spo2_avg": _safe_avg(spo2s),
            "spo2_min": min(spo2s),
            "temperature_avg": _safe_avg(temps),
            "steps_total": steps,
            "calories_total": round(cals, 1),
            "stress_avg": _safe_avg([r["stress"] for r in rows]),
            "recovery_avg": _safe_avg([r["recovery"] for r in rows]),
            "sample_count": len(rows),
        }

    cur_rows = await readings_col.find(
        {"user_id": user_id, "timestamp": {"$gte": cutoff.isoformat()}},
        {"_id": 0},
    ).to_list(length=10000)
    prev_rows = await readings_col.find(
        {"user_id": user_id, "timestamp": {"$gte": prev_cutoff.isoformat(), "$lt": cutoff.isoformat()}},
        {"_id": 0},
    ).to_list(length=10000)

    current = _aggregate(cur_rows)
    previous = _aggregate(prev_rows)

    def _delta(cur, prev):
        if cur is None or prev is None or prev == 0:
            return None
        return round((cur - prev) / prev * 100, 1)

    deltas = {
        "heart_rate_avg": _delta(current["heart_rate_avg"], previous["heart_rate_avg"]),
        "spo2_avg": _delta(current["spo2_avg"], previous["spo2_avg"]),
        "steps_total": _delta(current["steps_total"], previous["steps_total"]),
        "calories_total": _delta(current["calories_total"], previous["calories_total"]),
        "stress_avg": _delta(current["stress_avg"], previous["stress_avg"]),
        "recovery_avg": _delta(current["recovery_avg"], previous["recovery_avg"]),
    }

    # Sleep aggregate
    sleep_rows = await sleep_col.find(
        {"user_id": user_id, "start_time": {"$gte": cutoff.isoformat()}},
        {"_id": 0},
    ).to_list(length=200)
    sleep_summary = {
        "avg_total_minutes": _safe_avg([s["total_minutes"] for s in sleep_rows]) if sleep_rows else None,
        "avg_deep_minutes": _safe_avg([s["deep_minutes"] for s in sleep_rows]) if sleep_rows else None,
        "avg_rem_minutes": _safe_avg([s["rem_minutes"] for s in sleep_rows]) if sleep_rows else None,
        "avg_score": _safe_avg([s["sleep_score"] for s in sleep_rows]) if sleep_rows else None,
        "sessions": len(sleep_rows),
    }

    return {
        "period": period,
        "current": current,
        "previous": previous,
        "deltas_percent": deltas,
        "sleep": sleep_summary,
    }


# ---------- Sleep ----------
@api.get("/sleep/latest")
async def sleep_latest(user_id: str = Depends(get_current_user_id)):
    session = await sleep_col.find_one(
        {"user_id": user_id},
        {"_id": 0},
        sort=[("start_time", -1)],
    )
    if not session:
        raise HTTPException(status_code=404, detail="No sleep data yet")
    return session


@api.get("/sleep/history")
async def sleep_history(days: int = 7, user_id: str = Depends(get_current_user_id)):
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    rows = await sleep_col.find(
        {"user_id": user_id, "start_time": {"$gte": cutoff}},
        {"_id": 0},
    ).sort("start_time", -1).to_list(length=60)
    return {"sessions": rows}


@api.get("/sleep/insights")
async def sleep_insights_latest(user_id: str = Depends(get_current_user_id)):
    """Return contextual insight cards for the most recent sleep session."""
    session = await sleep_col.find_one({"user_id": user_id}, {"_id": 0}, sort=[("start_time", -1)])
    if not session:
        return {"insights": []}
    return {"insights": generate_sleep_insights(session), "session_id": session["id"]}


@api.get("/sleep/report/{period}")
async def sleep_report(period: Literal["weekly", "monthly"], user_id: str = Depends(get_current_user_id)):
    days = 7 if period == "weekly" else 30
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    sessions = await sleep_col.find(
        {"user_id": user_id, "start_time": {"$gte": cutoff}},
        {"_id": 0, "epochs": 0},
    ).sort("start_time", -1).to_list(length=60)

    if not sessions:
        return {"period": period, "sessions": [], "avg_score": None, "best_night": None, "worst_night": None, "insights": []}

    avg_score = round(sum(s["sleep_score"] for s in sessions) / len(sessions))
    avg_total = round(sum(s["total_minutes"] for s in sessions) / len(sessions))
    avg_deep = round(sum(s["deep_minutes"] for s in sessions) / len(sessions))
    avg_rem = round(sum(s["rem_minutes"] for s in sessions) / len(sessions))
    avg_hrv = round(sum(s.get("avg_hrv_ms", 0) for s in sessions) / len(sessions))

    sorted_sessions = sorted(sessions, key=lambda s: s["sleep_score"])
    worst = sorted_sessions[0]
    best = sorted_sessions[-1]

    insights: List[dict] = []
    if avg_score < 60:
        insights.append({"type": "warning", "title": f"Tough {period.replace('ly', '')} for sleep",
                         "body": f"Your average score was {avg_score}. Try to lock in a consistent bedtime."})
    elif avg_score >= 80:
        insights.append({"type": "positive", "title": f"Excellent sleep {period.replace('ly', '')}",
                         "body": f"Average score of {avg_score} — your body is getting the recovery it needs."})
    else:
        insights.append({"type": "neutral", "title": "Steady recovery",
                         "body": f"Average score of {avg_score}. A few tweaks could push you into the optimal range."})

    if avg_hrv >= 50:
        insights.append({"type": "positive", "title": "Strong HRV trend",
                         "body": f"Average HRV of {avg_hrv} ms reflects great cardiovascular recovery."})
    elif avg_hrv > 0 and avg_hrv < 25:
        insights.append({"type": "warning", "title": "HRV trending low",
                         "body": "Your overnight HRV is depressed — review caffeine, alcohol, and bedtime stress."})

    return {
        "period": period,
        "sessions": sessions,
        "avg_score": avg_score,
        "avg_total_minutes": avg_total,
        "avg_deep_minutes": avg_deep,
        "avg_rem_minutes": avg_rem,
        "avg_hrv_ms": avg_hrv,
        "best_night": best,
        "worst_night": worst,
        "insights": insights,
    }


# ---------- Alerts ----------
@api.get("/alerts")
async def list_alerts(user_id: str = Depends(get_current_user_id), limit: int = 50):
    rows = await alerts_col.find({"user_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(length=limit)
    unread = await alerts_col.count_documents({"user_id": user_id, "read": False})
    return {"alerts": rows, "unread_count": unread}


@api.put("/alerts/{alert_id}/read")
async def mark_alert_read(alert_id: str, user_id: str = Depends(get_current_user_id)):
    res = await alerts_col.update_one({"id": alert_id, "user_id": user_id}, {"$set": {"read": True}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Alert not found")
    return {"success": True}


@api.post("/alerts/mark-all-read")
async def mark_all_read(user_id: str = Depends(get_current_user_id)):
    await alerts_col.update_many({"user_id": user_id, "read": False}, {"$set": {"read": True}})
    return {"success": True}


# ---------- Test/Demo helpers (for QA + low-battery flow) ----------
class BatteryOverride(BaseModel):
    level: int = Field(ge=0, le=100)


@api.post("/device/dev/set-battery")
async def dev_set_battery(body: BatteryOverride, user_id: str = Depends(get_current_user_id)):
    """QA helper: set battery to a specific level, used to verify low-battery flow."""
    device = await devices_col.find_one({"user_id": user_id})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    await devices_col.update_one({"id": device["id"], "user_id": user_id}, {"$set": {"battery_level": body.level}})
    device["battery_level"] = body.level
    await _maybe_alert_low_battery(user_id, device)
    return {"battery_level": body.level}


# ---------- Firmware metadata ----------
@api.get("/device/firmware-info")
async def firmware_info(user_id: str = Depends(get_current_user_id)):
    """Return the latest firmware metadata: current + latest version, changelog, size, download URL."""
    device = await devices_col.find_one({"user_id": user_id}, {"_id": 0})
    if not device:
        raise HTTPException(status_code=404, detail="No paired device")
    current = device["firmware_version"]
    latest = device["latest_firmware"]
    return {
        "current_version": current,
        "latest_version": latest,
        "update_required": current != latest,
        "changelog": (
            "v1.5.0\n"
            "\u2022 15% better heart rate accuracy at low PPG signal\n"
            "\u2022 Improved sleep onset detection\n"
            "\u2022 New skin temperature baseline calibration\n"
            "\u2022 Reduced overnight battery drain by 8%\n"
            "\u2022 Bug fixes and stability improvements"
        ),
        "size_bytes": 1_245_184,  # ~1.2 MB
        "download_url": f"https://firmware.aurique.local/aurique-ring-{latest}.bin",
    }


# ---------- Privacy / Data Export & Delete (GDPR/DPDP) ----------
@api.post("/privacy/export")
async def privacy_export(user_id: str = Depends(get_current_user_id)):
    """Return all data associated with this user in a single JSON bundle."""
    user = await users_col.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    device = await devices_col.find_one({"user_id": user_id}, {"_id": 0})
    readings = await readings_col.find({"user_id": user_id}, {"_id": 0}).to_list(length=100000)
    sleeps = await sleep_col.find({"user_id": user_id}, {"_id": 0}).to_list(length=1000)
    alerts = await alerts_col.find({"user_id": user_id}, {"_id": 0}).to_list(length=10000)
    return {
        "exported_at": _now(),
        "format_version": "1.0",
        "user": user,
        "device": device,
        "readings_count": len(readings),
        "readings": readings,
        "sleep_sessions_count": len(sleeps),
        "sleep_sessions": sleeps,
        "alerts_count": len(alerts),
        "alerts": alerts,
    }


@api.delete("/privacy/data")
async def privacy_delete_account(user_id: str = Depends(get_current_user_id)):
    """Permanently delete this user and ALL associated data (GDPR right to erasure)."""
    user = await users_col.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    # Refuse to delete demo user (so the demo never breaks)
    if user.get("email") == "demo@aurique.com":
        raise HTTPException(status_code=403, detail="The demo account cannot be deleted.")
    await users_col.delete_one({"id": user_id})
    await devices_col.delete_many({"user_id": user_id})
    await readings_col.delete_many({"user_id": user_id})
    await sleep_col.delete_many({"user_id": user_id})
    await alerts_col.delete_many({"user_id": user_id})
    await firmware_col.delete_many({"user_id": user_id})
    await refresh_col.delete_many({"user_id": user_id})
    await reset_col.delete_many({"user_id": user_id})
    return {"success": True, "message": "Your account and all data have been permanently deleted."}


# ---------- Wire up ----------
from aurique_simulator_router import sim_router
api.include_router(sim_router)
app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)
