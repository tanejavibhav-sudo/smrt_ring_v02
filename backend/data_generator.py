"""Realistic, circadian-aware synthetic data generator for Aurique.

All values are deterministic-ish but with natural noise. They mirror what a real
photoplethysmography ring would surface so the UX feels authentic.
"""
import math
import random
from datetime import datetime, timedelta, timezone
from typing import Tuple, List, Dict

from models import _now, _uid


def _hour_fraction(ts: datetime) -> float:
    return ts.hour + ts.minute / 60.0


def _circadian_hr(ts: datetime, baseline: int = 68) -> int:
    """HR follows a circadian rhythm. Lower at night (50-60), higher midday (70-85)."""
    h = _hour_fraction(ts)
    # cosine min at ~04:00, max at ~16:00
    cycle = math.cos((h - 16) / 24 * 2 * math.pi)
    base = baseline + cycle * 14  # +14 at peak, -14 at trough
    noise = random.gauss(0, 3.5)
    return max(42, min(125, int(round(base + noise))))


def _circadian_spo2(ts: datetime) -> int:
    h = _hour_fraction(ts)
    # Slight dip during deep sleep (2-5am): 94-97; daytime 96-99
    if 2 <= h <= 5:
        base = 96
    else:
        base = 98
    return max(89, min(100, int(round(base + random.gauss(0, 0.8)))))


def _circadian_temp(ts: datetime, baseline: float = 36.4) -> float:
    h = _hour_fraction(ts)
    # Body temp lower at ~04:00, higher at ~18:00 - amplitude ~0.5C
    cycle = math.cos((h - 18) / 24 * 2 * math.pi)
    base = baseline + cycle * 0.45
    return round(base + random.gauss(0, 0.08), 2)


def _steps_delta(ts: datetime, interval_minutes: int) -> int:
    h = _hour_fraction(ts)
    # Active hours: 7-22, peak commute 8-10 and 17-19
    if h < 6.5 or h > 22.5:
        return random.randint(0, 3)  # nighttime
    base_rate = 8  # steps per minute baseline (mostly sedentary)
    if 8 <= h <= 10 or 17 <= h <= 19:
        base_rate = 35
    elif 12 <= h <= 14:
        base_rate = 20
    activity = random.choice([0, 0, 0, 0, 0.2, 0.5, 0.9, 1.2])  # mostly resting
    return max(0, int(base_rate * activity * interval_minutes + random.gauss(0, 8)))


def _calories_from_steps(steps: int, weight_kg: float = 60.0) -> float:
    # ~0.04 kcal per step at average pace, scaled by weight
    return round(steps * 0.04 * (weight_kg / 60.0), 2)


def _stress(ts: datetime, hr: int) -> int:
    h = _hour_fraction(ts)
    # Stress correlates with HR elevation above resting + circadian
    base = 30
    if 9 <= h <= 12 or 14 <= h <= 18:
        base = 45
    if 22 <= h or h <= 6:
        base = 15
    hr_factor = max(0, (hr - 68)) * 0.8
    return max(5, min(95, int(round(base + hr_factor + random.gauss(0, 6)))))


def _recovery(stress: int) -> int:
    base = 100 - int(stress * 0.7)
    return max(20, min(99, base + random.randint(-5, 5)))


def generate_reading_bundle(user_id: str, device_id: str, weight_kg: float = 60.0,
                            interval_minutes: int = 15, source: str = "auto") -> dict:
    now = datetime.now(timezone.utc)
    hr = _circadian_hr(now)
    spo2 = _circadian_spo2(now)
    temp = _circadian_temp(now)
    steps = _steps_delta(now, interval_minutes)
    cal = _calories_from_steps(steps, weight_kg)
    stress = _stress(now, hr)
    recovery = _recovery(stress)
    return {
        "id": _uid(),
        "user_id": user_id,
        "device_id": device_id,
        "timestamp": now.isoformat(),
        "heart_rate": hr,
        "spo2": spo2,
        "skin_temperature_c": temp,
        "steps_delta": steps,
        "calories_delta": cal,
        "stress": stress,
        "recovery": recovery,
        "source": source,
    }


def generate_history(user_id: str, device_id: str, hours: int = 24,
                     step_minutes: int = 15, weight_kg: float = 60.0) -> List[dict]:
    """Generate a backfill of past readings stretching back `hours`."""
    out = []
    now = datetime.now(timezone.utc)
    points = int(hours * 60 / step_minutes)
    for i in range(points, 0, -1):
        ts = now - timedelta(minutes=i * step_minutes)
        # Inline generation pegged at ts
        hr = _circadian_hr(ts)
        spo2 = _circadian_spo2(ts)
        temp = _circadian_temp(ts)
        steps = _steps_delta(ts, step_minutes)
        cal = _calories_from_steps(steps, weight_kg)
        stress = _stress(ts, hr)
        recovery = _recovery(stress)
        out.append({
            "id": _uid(),
            "user_id": user_id,
            "device_id": device_id,
            "timestamp": ts.isoformat(),
            "heart_rate": hr,
            "spo2": spo2,
            "skin_temperature_c": temp,
            "steps_delta": steps,
            "calories_delta": cal,
            "stress": stress,
            "recovery": recovery,
            "source": "auto",
        })
    return out


def generate_sleep_session(user_id: str, device_id: str, nights_ago: int = 0) -> dict:
    """Generate a realistic sleep session for last night (or nights_ago in past)."""
    now = datetime.now(timezone.utc)
    # Bedtime around 23:00 - 00:30, wake 06:30 - 08:00
    bedtime_hour = 23 + random.uniform(-0.5, 1.5)
    duration_h = random.uniform(6.5, 8.5)
    base_date = (now - timedelta(days=nights_ago + 1)).replace(hour=0, minute=0, second=0, microsecond=0)
    start = base_date + timedelta(hours=bedtime_hour)
    end = start + timedelta(hours=duration_h)
    total = int(duration_h * 60)

    # Stage distribution
    deep = int(total * random.uniform(0.15, 0.22))
    rem = int(total * random.uniform(0.20, 0.25))
    awake = int(total * random.uniform(0.03, 0.07))
    light = total - deep - rem - awake

    # Build a stages timeline (90-min cycles roughly)
    stages = []
    cursor = start
    remaining = {"deep": deep, "rem": rem, "light": light, "awake": awake}
    sequence = ["light", "deep", "light", "rem", "light", "deep", "rem", "light", "rem", "awake", "light"]
    for stage in sequence:
        if remaining[stage] <= 0:
            continue
        chunk = min(remaining[stage], random.randint(15, 50))
        stages.append({
            "stage": stage,
            "start": cursor.isoformat(),
            "duration": chunk,
        })
        cursor += timedelta(minutes=chunk)
        remaining[stage] -= chunk
    # Append remainders
    for stage, mins in remaining.items():
        if mins > 0:
            stages.append({
                "stage": stage,
                "start": cursor.isoformat(),
                "duration": mins,
            })
            cursor += timedelta(minutes=mins)

    score = int(min(100, max(45,
        70 + (deep / total) * 60 + (rem / total) * 40 - (awake / total) * 80 + random.gauss(0, 4)
    )))

    return {
        "id": _uid(),
        "user_id": user_id,
        "device_id": device_id,
        "start_time": start.isoformat(),
        "end_time": end.isoformat(),
        "total_minutes": total,
        "deep_minutes": deep,
        "light_minutes": light,
        "rem_minutes": rem,
        "awake_minutes": awake,
        "sleep_score": score,
        "avg_heart_rate": random.randint(52, 62),
        "avg_spo2": random.randint(95, 98),
        "avg_temp_c": round(36.1 + random.uniform(-0.2, 0.2), 2),
        "stages": stages,
    }


DISCOVERABLE_DEVICES = [
    {"name": "Aurique Lumière Ring", "model": "Ring Pro", "type": "ring", "color": "Rose Gold"},
    {"name": "Aurique Éclat Bracelet", "model": "Bracelet Éclat", "type": "bracelet", "color": "Champagne"},
    {"name": "Aurique Noir Ring", "model": "Ring Pro", "type": "ring", "color": "Onyx"},
    {"name": "Aurique Aurora Bracelet", "model": "Bracelet Aurora", "type": "bracelet", "color": "Pearl"},
]


def discover_devices() -> List[dict]:
    """Return a list of nearby simulated Aurique devices."""
    out = []
    for i, base in enumerate(DISCOVERABLE_DEVICES):
        out.append({
            "id": f"AUR-{base['model'].replace(' ', '').upper()}-{1000 + i}",
            "name": base["name"],
            "model": base["model"],
            "type": base["type"],
            "color": base["color"],
            "rssi": random.randint(-78, -45),
        })
    return out
