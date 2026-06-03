"""Combined POC test for Aurique core flow.

Covers user stories:
1. Register & login (or login with seeded demo)
2. Pair exactly one device, second pair attempt blocked
3. Manual check-now generates fresh readings
4. Latest readings & history accessible
5. Insights daily/weekly/monthly aggregates
6. Low-battery alert when battery < 10%
7. Disconnect alert + reconnect flow
8. Firmware update progress
9. Settings update (measurement interval)
10. Unpair / factory reset
"""
import os
import time
import sys
import requests

BASE = os.environ.get("AURIQUE_BASE", "http://localhost:8001/api")
EMAIL = f"poc_{int(time.time())}@aurique.com"
PASSWORD = "TestPass123!"


def _check(cond: bool, label: str):
    status = "OK" if cond else "FAIL"
    print(f"[{status}] {label}")
    if not cond:
        sys.exit(1)


def main():
    print(f"Hitting {BASE}")

    # 1) Register
    r = requests.post(f"{BASE}/auth/register", json={"email": EMAIL, "password": PASSWORD, "name": "POC User"})
    _check(r.status_code == 200, f"register -> {r.status_code} {r.text[:200]}")
    token = r.json()["access_token"]
    H = {"Authorization": f"Bearer {token}"}

    # me
    r = requests.get(f"{BASE}/auth/me", headers=H)
    _check(r.status_code == 200 and r.json()["email"] == EMAIL, "/auth/me returns user")

    # 2) Scan -> Pair -> Second pair blocked
    r = requests.get(f"{BASE}/device/scan", headers=H)
    _check(r.status_code == 200 and len(r.json()) >= 1, "scan returns devices")
    devices = r.json()
    first_id = devices[0]["id"]
    r = requests.post(f"{BASE}/device/pair", headers=H, json={"device_id": first_id})
    _check(r.status_code == 200, f"pair first device -> {r.status_code} {r.text[:200]}")
    paired = r.json()
    _check(paired["user_id"] is not None, "paired device has user_id")

    # second pair should 409
    r = requests.post(f"{BASE}/device/pair", headers=H, json={"device_id": devices[1]["id"]})
    _check(r.status_code == 409, f"second pair blocked -> {r.status_code}")

    # 3) Check-now
    r = requests.post(f"{BASE}/device/check-now", headers=H)
    _check(r.status_code == 200, f"check-now -> {r.status_code} {r.text[:200]}")
    bundle = r.json()
    _check(40 <= bundle["heart_rate"] <= 200, f"HR in range: {bundle['heart_rate']}")
    _check(85 <= bundle["spo2"] <= 100, f"SpO2 in range: {bundle['spo2']}")

    # 4) Latest
    r = requests.get(f"{BASE}/readings/latest", headers=H)
    _check(r.status_code == 200 and "heart_rate" in r.json(), "latest readings present")

    # History (backfill ensured by pair)
    r = requests.get(f"{BASE}/readings/history?metric=heart_rate&range_=day", headers=H)
    _check(r.status_code == 200 and len(r.json()["points"]) > 5, f"history points: {len(r.json().get('points', []))}")

    # 5) Insights
    for period in ("daily", "weekly", "monthly"):
        r = requests.get(f"{BASE}/insights/{period}", headers=H)
        _check(r.status_code == 200, f"insights/{period} -> {r.status_code}")
        data = r.json()
        _check("current" in data and "deltas_percent" in data, f"insights/{period} structure")

    # Sleep
    r = requests.get(f"{BASE}/sleep/latest", headers=H)
    _check(r.status_code == 200 and "sleep_score" in r.json(), "sleep latest")

    r = requests.get(f"{BASE}/sleep/history?days=7", headers=H)
    _check(r.status_code == 200 and len(r.json()["sessions"]) >= 1, "sleep history")

    # 6) Low battery flow
    r = requests.post(f"{BASE}/device/dev/set-battery", headers=H, json={"level": 8})
    _check(r.status_code == 200, "force low battery")
    r = requests.get(f"{BASE}/alerts", headers=H)
    alerts = r.json()["alerts"]
    has_low = any(a["type"] == "low_battery" for a in alerts)
    _check(has_low, "low battery alert created")

    # 7) Disconnect + reconnect
    r = requests.post(f"{BASE}/device/disconnect", headers=H)
    _check(r.status_code == 200, "disconnect ok")
    # check-now should now 409
    r = requests.post(f"{BASE}/device/check-now", headers=H)
    _check(r.status_code == 409, f"check-now blocked when disconnected -> {r.status_code}")
    r = requests.post(f"{BASE}/device/reconnect", headers=H)
    _check(r.status_code == 200 and r.json()["connected"] is True, "reconnect restores connection")

    # 8) Firmware update
    r = requests.post(f"{BASE}/device/firmware-update", headers=H)
    _check(r.status_code == 200, f"firmware-update start -> {r.status_code}")
    # poll
    completed = False
    for _ in range(20):
        time.sleep(1.5)
        r = requests.get(f"{BASE}/device/firmware-status", headers=H)
        if r.status_code == 200 and r.json().get("progress", 0) >= 100:
            completed = True
            break
    _check(completed, "firmware update completes")

    # 9) Settings update
    r = requests.put(f"{BASE}/device/settings", headers=H, json={"measurement_interval_minutes": 5})
    _check(r.status_code == 200 and r.json()["settings"]["measurement_interval_minutes"] == 5, "settings interval updated")

    # invalid interval
    r = requests.put(f"{BASE}/device/settings", headers=H, json={"measurement_interval_minutes": 7})
    _check(r.status_code == 400, "invalid interval rejected")

    # Alerts mark read
    r = requests.get(f"{BASE}/alerts", headers=H)
    if r.json()["alerts"]:
        a_id = r.json()["alerts"][0]["id"]
        r = requests.put(f"{BASE}/alerts/{a_id}/read", headers=H)
        _check(r.status_code == 200, "mark single alert read")
    r = requests.post(f"{BASE}/alerts/mark-all-read", headers=H)
    _check(r.status_code == 200, "mark all alerts read")

    # 10) Unpair (we'll test factory reset path)
    r = requests.post(f"{BASE}/device/reset", headers=H)
    _check(r.status_code == 200, "factory reset")
    r = requests.get(f"{BASE}/device/me", headers=H)
    _check(r.status_code == 200 and r.json() in (None, {}), "no device after reset")

    # Login flow with seeded demo
    r = requests.post(f"{BASE}/auth/login", json={"email": "demo@aurique.com", "password": "Aurique123!"})
    _check(r.status_code == 200, f"demo login -> {r.status_code} {r.text[:200]}")

    print("\nALL POC TESTS PASSED \U0001F389")


if __name__ == "__main__":
    main()
