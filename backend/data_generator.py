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


def _circadian_hrv(ts: datetime, hr: int) -> int:
    """HRV (RMSSD ms). Inversely correlated with HR & stress; higher at night."""
    h = _hour_fraction(ts)
    base = 42
    if 0 <= h <= 6:
        base = 55
    elif 22 <= h <= 24:
        base = 48
    elif 12 <= h <= 18:
        base = 35
    hr_factor = max(0, (hr - 60)) * -0.3
    return max(12, min(120, int(round(base + hr_factor + random.gauss(0, 5)))))


def _classify_epoch(hrv: int, movement: int, hr: int) -> str:
    """Classify a 5-min epoch into awake/rem/light/deep using HRV + movement heuristics.
    Mirrors the SleepService.ts spec.
    """
    if movement > 40:
        return "awake"
    if hrv > 55 and movement < 10:
        return "deep"
    if hrv > 38 and hr < 62:
        return "rem"
    return "light"


def _aurique_sleep_score(total_minutes: int, deep_minutes: int, rem_minutes: int,
                          interruptions: int) -> int:
    """Aurique sleep score: duration 35% + deep 30% + REM 20% + interruptions 15%."""
    total_h = total_minutes / 60.0
    deep_pct = deep_minutes / max(total_minutes, 1)
    rem_pct = rem_minutes / max(total_minutes, 1)
    int_factor = max(0.0, 1.0 - interruptions * 0.05)
    duration_score = min(100.0, (total_h / 8.0) * 100.0) * 0.35
    deep_score = min(100.0, (deep_pct / 0.2) * 100.0) * 0.30
    rem_score = min(100.0, (rem_pct / 0.22) * 100.0) * 0.20
    int_score = int_factor * 100.0 * 0.15
    return int(round(duration_score + deep_score + rem_score + int_score))


def generate_sleep_session(user_id: str, device_id: str, nights_ago: int = 0) -> dict:
    """Generate a realistic sleep session with 5-min epoch granularity."""
    now = datetime.now(timezone.utc)
    bedtime_hour = 23 + random.uniform(-0.5, 1.5)
    duration_h = random.uniform(6.5, 8.5)
    base_date = (now - timedelta(days=nights_ago + 1)).replace(hour=0, minute=0, second=0, microsecond=0)
    start = base_date + timedelta(hours=bedtime_hour)
    end = start + timedelta(hours=duration_h)
    total = int(duration_h * 60)
    epoch_count = total // 5

    # Generate 5-min epochs with realistic stage progression (90-min cycles)
    epochs = []
    awake = rem = light = deep = 0
    total_hr = total_hrv = 0
    interruptions = 0
    prev_stage = None
    cursor = start

    for i in range(epoch_count):
        # Position in 90-min cycle (0..1)
        cycle_pos = ((i * 5) % 90) / 90.0
        # First third of night → more deep; last third → more REM
        night_pos = i / max(epoch_count, 1)

        if night_pos < 0.15 or night_pos > 0.95:
            # Sleep onset / wake-up - more wake/light
            movement = random.randint(15, 60)
            hr = random.randint(58, 72)
            hrv = random.randint(20, 40)
        elif cycle_pos < 0.4:
            # Light sleep phase
            movement = random.randint(2, 15)
            hr = random.randint(54, 62)
            hrv = random.randint(35, 50)
        elif cycle_pos < 0.65 and night_pos < 0.6:
            # Deep sleep phase (earlier in night)
            movement = random.randint(0, 8)
            hr = random.randint(48, 56)
            hrv = random.randint(55, 80)
        elif cycle_pos < 0.9 and night_pos > 0.4:
            # REM phase (later in night)
            movement = random.randint(2, 12)
            hr = random.randint(56, 64)
            hrv = random.randint(40, 60)
        else:
            movement = random.randint(2, 18)
            hr = random.randint(54, 62)
            hrv = random.randint(35, 50)

        # Occasional micro-arousal
        if random.random() < 0.04:
            movement = random.randint(45, 70)
            hr += random.randint(5, 12)

        stage = _classify_epoch(hrv, movement, hr)
        if stage == "awake":
            awake += 1
        elif stage == "rem":
            rem += 1
        elif stage == "light":
            light += 1
        else:
            deep += 1

        if prev_stage and prev_stage != "awake" and stage == "awake":
            interruptions += 1
        prev_stage = stage
        total_hr += hr
        total_hrv += hrv

        epochs.append({
            "timestamp": cursor.isoformat(),
            "stage": stage,
            "heart_rate": hr,
            "hrv_ms": hrv,
            "movement": movement,
        })
        cursor += timedelta(minutes=5)

    EP = 5
    deep_min = deep * EP
    light_min = light * EP
    rem_min = rem * EP
    awake_min = awake * EP
    actual_total = deep_min + light_min + rem_min + awake_min

    score = _aurique_sleep_score(actual_total, deep_min, rem_min, interruptions)

    # Legacy stages chunk rollup for backward compat
    stages_chunks = []
    if epochs:
        chunk_start = epochs[0]["timestamp"]
        chunk_stage = epochs[0]["stage"]
        chunk_dur = 0
        for e in epochs:
            if e["stage"] == chunk_stage:
                chunk_dur += EP
            else:
                stages_chunks.append({"stage": chunk_stage, "start": chunk_start, "duration": chunk_dur})
                chunk_stage = e["stage"]
                chunk_start = e["timestamp"]
                chunk_dur = EP
        stages_chunks.append({"stage": chunk_stage, "start": chunk_start, "duration": chunk_dur})

    return {
        "id": _uid(),
        "user_id": user_id,
        "device_id": device_id,
        "start_time": start.isoformat(),
        "end_time": end.isoformat(),
        "total_minutes": actual_total,
        "deep_minutes": deep_min,
        "light_minutes": light_min,
        "rem_minutes": rem_min,
        "awake_minutes": awake_min,
        "sleep_score": score,
        "avg_heart_rate": int(round(total_hr / max(len(epochs), 1))),
        "avg_hrv_ms": int(round(total_hrv / max(len(epochs), 1))),
        "avg_spo2": random.randint(95, 98),
        "avg_temp_c": round(36.1 + random.uniform(-0.2, 0.2), 2),
        "respiratory_rate": round(random.uniform(13.5, 17.5), 1),
        "interruptions": interruptions,
        "epochs": epochs,
        "stages": stages_chunks,
    }


def generate_sleep_insights(session: dict) -> List[dict]:
    """Generate contextual positive/warning/neutral insight cards for a session."""
    insights: List[dict] = []
    total_h = session["total_minutes"] / 60.0
    deep_pct = (session["deep_minutes"] / max(session["total_minutes"], 1)) * 100

    if total_h < 6:
        insights.append({
            "type": "warning",
            "title": "Short sleep night",
            "body": f"You slept {total_h:.1f}h. Most adults need 7\u20139h for full recovery.",
        })
    elif total_h >= 7.5:
        insights.append({
            "type": "positive",
            "title": "Great sleep duration",
            "body": f"{total_h:.1f}h puts you in the optimal recovery range.",
        })

    if deep_pct < 12:
        insights.append({
            "type": "warning",
            "title": "Low deep sleep",
            "body": f"Only {session['deep_minutes']} min of deep sleep. Try avoiding alcohol and late exercise.",
        })
    elif deep_pct > 20:
        insights.append({
            "type": "positive",
            "title": "Strong deep sleep",
            "body": f"{session['deep_minutes']} min of deep sleep \u2014 excellent physical recovery.",
        })

    if session.get("interruptions", 0) > 6:
        insights.append({
            "type": "warning",
            "title": "Fragmented sleep",
            "body": f"{session['interruptions']} wake-ups detected. Consider room temperature and noise levels.",
        })

    avg_hrv = session.get("avg_hrv_ms", 0)
    if avg_hrv > 50:
        insights.append({
            "type": "positive",
            "title": "High HRV",
            "body": f"Your overnight HRV of {avg_hrv} ms indicates good recovery and low stress.",
        })
    elif 0 < avg_hrv < 25:
        insights.append({
            "type": "warning",
            "title": "Low HRV",
            "body": f"HRV of {avg_hrv} ms suggests elevated stress or incomplete recovery.",
        })

    if not insights:
        insights.append({
            "type": "neutral",
            "title": "Solid night",
            "body": "Your sleep metrics look balanced. Keep maintaining a consistent bedtime.",
        })
    return insights
    """HRV (RMSSD ms). Inversely correlated with HR & stress; higher at night."""
    h = _hour_fraction(ts)
    base = 42
    if 0 <= h <= 6:
        base = 55  # higher overnight
    elif 22 <= h <= 24:
        base = 48
    elif 12 <= h <= 18:
        base = 35
    hr_factor = max(0, (hr - 60)) * -0.3
    return max(12, min(120, int(round(base + hr_factor + random.gauss(0, 5)))))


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
    hrv = _circadian_hrv(now, hr)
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
        "hrv_ms": hrv,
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
        hr = _circadian_hr(ts)
        spo2 = _circadian_spo2(ts)
        temp = _circadian_temp(ts)
        steps = _steps_delta(ts, step_minutes)
        cal = _calories_from_steps(steps, weight_kg)
        stress = _stress(ts, hr)
        recovery = _recovery(stress)
        hrv = _circadian_hrv(ts, hr)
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
            "hrv_ms": hrv,
            "source": "auto",
        })
    return out


def generate_sleep_session_legacy(user_id: str, device_id: str, nights_ago: int = 0) -> dict:
    """DEPRECATED: kept for reference. Use generate_sleep_session above."""
    now = datetime.now(timezone.utc)
    bedtime_hour = 23 + random.uniform(-0.5, 1.5)
    duration_h = random.uniform(6.5, 8.5)
    base_date = (now - timedelta(days=nights_ago + 1)).replace(hour=0, minute=0, second=0, microsecond=0)
    start = base_date + timedelta(hours=bedtime_hour)
    end = start + timedelta(hours=duration_h)
    return {"id": _uid(), "user_id": user_id, "device_id": device_id, "start_time": start.isoformat(), "end_time": end.isoformat(), "total_minutes": int(duration_h * 60), "deep_minutes": 0, "light_minutes": 0, "rem_minutes": 0, "awake_minutes": 0, "sleep_score": 70, "avg_heart_rate": 55, "avg_spo2": 96, "avg_temp_c": 36.2, "respiratory_rate": 15.0, "interruptions": 0, "epochs": [], "stages": []}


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
