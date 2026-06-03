"""Pydantic models for Aurique app."""
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Optional, List, Literal
from datetime import datetime, timezone
import uuid


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _uid() -> str:
    return str(uuid.uuid4())


# ---------- Auth ----------
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1, max_length=80)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: EmailStr
    name: str
    created_at: str
    date_of_birth: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    daily_step_goal: int = 8000
    daily_sleep_goal_hours: float = 8.0
    units: Literal["metric", "imperial"] = "metric"
    hr_zone_rest: int = 60
    hr_zone_max: int = 180
    avatar_url: Optional[str] = None


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    date_of_birth: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    daily_step_goal: Optional[int] = None
    daily_sleep_goal_hours: Optional[float] = None
    units: Optional[Literal["metric", "imperial"]] = None
    hr_zone_rest: Optional[int] = None
    hr_zone_max: Optional[int] = None
    avatar_url: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in: int = 1800  # access token TTL in seconds
    user: UserPublic


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=6)


# ---------- Device ----------
DeviceType = Literal["ring", "bracelet"]


class DiscoveredDevice(BaseModel):
    id: str
    name: str
    model: str
    type: DeviceType
    rssi: int  # signal strength (negative dBm)
    color: str


class PairDeviceRequest(BaseModel):
    device_id: str


class DeviceSettings(BaseModel):
    measurement_interval_minutes: int = 15  # 5/15/30/60
    notifications_enabled: bool = True
    low_battery_alerts: bool = True
    abnormal_readings_alerts: bool = True
    auto_sleep_detection: bool = True


class PairedDevice(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    name: str
    model: str
    type: DeviceType
    color: str
    battery_level: int = 100
    firmware_version: str = "1.4.2"
    latest_firmware: str = "1.4.2"
    signal_strength: int = -55
    connected: bool = True
    paired_at: str
    last_sync_at: str
    settings: DeviceSettings = Field(default_factory=DeviceSettings)


class FirmwareUpdateState(BaseModel):
    in_progress: bool = False
    progress: int = 0
    started_at: Optional[str] = None
    completed_at: Optional[str] = None
    target_version: Optional[str] = None


# ---------- Readings ----------
Metric = Literal[
    "heart_rate", "spo2", "temperature", "steps", "calories", "stress", "recovery"
]


class ReadingBundle(BaseModel):
    """A single 'check' captures a snapshot of multiple metrics together."""
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    device_id: str
    timestamp: str
    heart_rate: int
    spo2: int
    skin_temperature_c: float
    steps_delta: int
    calories_delta: float
    stress: int  # 0-100
    recovery: int  # 0-100
    hrv_ms: int = 0  # heart rate variability (RMSSD ms)
    source: Literal["manual", "auto"] = "auto"


# ---------- Sleep ----------
# ---------- Sleep ----------
SleepStageT = Literal["awake", "rem", "light", "deep"]


class SleepEpoch(BaseModel):
    """A 5-minute window with classified stage + signals."""
    timestamp: str
    stage: SleepStageT
    heart_rate: int
    hrv_ms: int
    movement: int  # 0-100


class SleepInsight(BaseModel):
    type: Literal["positive", "warning", "neutral"]
    title: str
    body: str


class SleepSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    device_id: str
    start_time: str
    end_time: str
    total_minutes: int
    deep_minutes: int
    light_minutes: int
    rem_minutes: int
    awake_minutes: int
    sleep_score: int  # Aurique formula: dur 35% + deep 30% + REM 20% + interruptions 15%
    avg_heart_rate: int
    avg_hrv_ms: int = 0
    avg_spo2: int
    avg_temp_c: float
    respiratory_rate: float = 0.0
    interruptions: int = 0
    epochs: List[SleepEpoch] = []
    stages: List[dict] = []  # legacy chunk-level rollup


# ---------- Alerts ----------
AlertType = Literal[
    "low_battery", "disconnected", "reading_failed", "abnormal_heart_rate",
    "abnormal_spo2", "firmware_available", "goal_reached", "info"
]
AlertSeverity = Literal["info", "warning", "critical"]


class Alert(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    type: AlertType
    severity: AlertSeverity
    title: str
    message: str
    created_at: str
    read: bool = False
rtSeverity = Literal["info", "warning", "critical"]


class Alert(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    user_id: str
    type: AlertType
    severity: AlertSeverity
    title: str
    message: str
    created_at: str
    read: bool = False
