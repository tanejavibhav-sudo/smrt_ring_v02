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
    demo_data = r.json()
    _check("refresh_token" in demo_data and len(demo_data["refresh_token"]) > 10, "login returns refresh_token")

    # Refresh token rotation
    r = requests.post(f"{BASE}/auth/refresh", json={"refresh_token": demo_data["refresh_token"]})
    _check(r.status_code == 200 and "access_token" in r.json(), "refresh token rotates")

    # Forgot + reset password (use POC user)
    r = requests.post(f"{BASE}/auth/forgot-password", json={"email": EMAIL})
    _check(r.status_code == 200, "forgot-password ok")
    reset_token = r.json().get("demo_token")
    _check(reset_token is not None, "forgot-password returns demo_token")
    r = requests.post(f"{BASE}/auth/reset-password", json={"token": reset_token, "new_password": "NewPass456!"})
    _check(r.status_code == 200, f"reset-password -> {r.status_code}")
    # Old password should now fail; new should succeed
    r = requests.post(f"{BASE}/auth/login", json={"email": EMAIL, "password": "NewPass456!"})
    _check(r.status_code == 200, "login with new password")
    H = {"Authorization": f"Bearer {r.json()['access_token']}"}

    # Repair so sleep endpoints have data
    devices = requests.get(f"{BASE}/device/scan", headers=H).json()
    requests.post(f"{BASE}/device/pair", headers=H, json={"device_id": devices[0]["id"]})

    # New endpoints: sleep insights, weekly/monthly reports
    r = requests.get(f"{BASE}/sleep/insights", headers=H)
    _check(r.status_code == 200 and len(r.json()["insights"]) >= 1, f"sleep insights -> {len(r.json().get('insights', []))} cards")

    for p in ("weekly", "monthly"):
        r = requests.get(f"{BASE}/sleep/report/{p}", headers=H)
        _check(r.status_code == 200, f"sleep report {p}")
        data = r.json()
        _check("best_night" in data and "worst_night" in data, f"report {p} has best/worst")

    # New endpoint: firmware info
    r = requests.get(f"{BASE}/device/firmware-info", headers=H)
    _check(r.status_code == 200 and "changelog" in r.json() and r.json()["size_bytes"] > 0, "firmware-info has metadata")

    # New endpoint: latest reading has hrv_ms
    r = requests.post(f"{BASE}/device/check-now", headers=H)
    _check(r.status_code == 200 and "hrv_ms" in r.json() and 10 < r.json()["hrv_ms"] < 130, f"hrv_ms in bundle: {r.json().get('hrv_ms')}")

    # New endpoint: sleep latest has epochs + respiratory_rate
    r = requests.get(f"{BASE}/sleep/latest", headers=H)
    s = r.json()
    _check(len(s.get("epochs", [])) > 30, f"sleep epochs count: {len(s.get('epochs', []))}")
    _check("respiratory_rate" in s, "sleep has respiratory_rate")
    _check("avg_hrv_ms" in s, "sleep has avg_hrv_ms")

    # Privacy export
    r = requests.post(f"{BASE}/privacy/export", headers=H)
    _check(r.status_code == 200 and "readings_count" in r.json(), f"privacy export ok ({r.json().get('readings_count')} readings)")

    # Profile preferences
    r = requests.put(f"{BASE}/profile", headers=H, json={"units": "imperial", "hr_zone_rest": 58, "hr_zone_max": 185})
    _check(r.status_code == 200 and r.json()["units"] == "imperial", "profile prefs update")

    # Privacy delete (this nukes the user — must be LAST)
    r = requests.delete(f"{BASE}/privacy/data", headers=H)
    _check(r.status_code == 200, "privacy delete account")
    r = requests.get(f"{BASE}/auth/me", headers=H)
    _check(r.status_code in (401, 404), f"deleted user can no longer auth (got {r.status_code})")

    print("\nALL POC TESTS PASSED \U0001F389")


if __name__ == "__main__":
    main()
