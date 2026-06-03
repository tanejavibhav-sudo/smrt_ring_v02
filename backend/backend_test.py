"""Comprehensive backend API tests for Aurique by Smart Sense.

Tests all backend endpoints as specified in the review request.
"""
import os
import sys
import time
import requests
from datetime import datetime

# Use public endpoint
BASE_URL = "https://aurique-connect.preview.emergentagent.com/api"

class AuriqueBackendTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.token = None
        self.user_id = None
        self.device_id = None
        self.tests_passed = 0
        self.tests_failed = 0
        self.failed_tests = []
        
    def log(self, status, message):
        """Log test result"""
        symbol = "✅" if status == "PASS" else "❌"
        print(f"{symbol} {message}")
        if status == "PASS":
            self.tests_passed += 1
        else:
            self.tests_failed += 1
            self.failed_tests.append(message)
    
    def test_auth_register(self):
        """Test POST /api/auth/register with fresh user"""
        print("\n=== Testing Auth Registration ===")
        email = f"test_{int(time.time())}@aurique.com"
        try:
            r = requests.post(f"{self.base_url}/auth/register", json={
                "email": email,
                "password": "TestPass123!",
                "name": "Test User"
            }, timeout=10)
            
            if r.status_code == 200:
                data = r.json()
                if "access_token" in data and "user" in data:
                    self.token = data["access_token"]
                    self.user_id = data["user"]["id"]
                    self.log("PASS", f"Register new user: {r.status_code}")
                    return True
                else:
                    self.log("FAIL", f"Register missing token/user: {r.text[:200]}")
            else:
                self.log("FAIL", f"Register failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Register exception: {str(e)}")
        return False
    
    def test_auth_login_demo(self):
        """Test POST /api/auth/login with demo@aurique.com / Aurique123!"""
        print("\n=== Testing Demo Login ===")
        try:
            r = requests.post(f"{self.base_url}/auth/login", json={
                "email": "demo@aurique.com",
                "password": "Aurique123!"
            }, timeout=10)
            
            if r.status_code == 200:
                data = r.json()
                if "access_token" in data:
                    self.log("PASS", f"Demo login successful: {r.status_code}")
                    return True
                else:
                    self.log("FAIL", f"Demo login missing token: {r.text[:200]}")
            else:
                self.log("FAIL", f"Demo login failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Demo login exception: {str(e)}")
        return False
    
    def test_auth_me(self):
        """Test GET /api/auth/me"""
        print("\n=== Testing Auth Me ===")
        if not self.token:
            self.log("FAIL", "Auth me: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            r = requests.get(f"{self.base_url}/auth/me", headers=headers, timeout=10)
            
            if r.status_code == 200:
                data = r.json()
                if "id" in data and "email" in data:
                    self.log("PASS", f"Auth me returns user: {r.status_code}")
                    return True
                else:
                    self.log("FAIL", f"Auth me missing fields: {r.text[:200]}")
            else:
                self.log("FAIL", f"Auth me failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Auth me exception: {str(e)}")
        return False
    
    def test_device_scan(self):
        """Test GET /api/device/scan returns 4 nearby devices"""
        print("\n=== Testing Device Scan ===")
        if not self.token:
            self.log("FAIL", "Device scan: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            r = requests.get(f"{self.base_url}/device/scan", headers=headers, timeout=10)
            
            if r.status_code == 200:
                devices = r.json()
                if isinstance(devices, list) and len(devices) == 4:
                    self.log("PASS", f"Device scan returns 4 devices: {len(devices)}")
                    return devices
                else:
                    self.log("FAIL", f"Device scan expected 4 devices, got {len(devices) if isinstance(devices, list) else 'non-list'}")
            else:
                self.log("FAIL", f"Device scan failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Device scan exception: {str(e)}")
        return False
    
    def test_device_pair_first(self, device_id):
        """Test POST /api/device/pair with first device"""
        print("\n=== Testing Device Pair (First) ===")
        if not self.token:
            self.log("FAIL", "Device pair: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            r = requests.post(f"{self.base_url}/device/pair", 
                            headers=headers, 
                            json={"device_id": device_id},
                            timeout=15)
            
            if r.status_code == 200:
                device = r.json()
                if "id" in device and "user_id" in device:
                    self.device_id = device["id"]
                    self.log("PASS", f"First device paired successfully: {device['name']}")
                    return True
                else:
                    self.log("FAIL", f"Device pair missing fields: {r.text[:200]}")
            else:
                self.log("FAIL", f"Device pair failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Device pair exception: {str(e)}")
        return False
    
    def test_device_pair_second_blocked(self, device_id):
        """Test POST /api/device/pair blocks second device with 409"""
        print("\n=== Testing Device Pair (Second - Should Block) ===")
        if not self.token:
            self.log("FAIL", "Device pair second: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            r = requests.post(f"{self.base_url}/device/pair", 
                            headers=headers, 
                            json={"device_id": device_id},
                            timeout=10)
            
            if r.status_code == 409:
                self.log("PASS", f"Second device pair blocked with 409: {r.status_code}")
                return True
            else:
                self.log("FAIL", f"Second device pair should return 409, got {r.status_code}")
        except Exception as e:
            self.log("FAIL", f"Device pair second exception: {str(e)}")
        return False
    
    def test_device_check_now(self):
        """Test POST /api/device/check-now returns ReadingBundle"""
        print("\n=== Testing Device Check Now ===")
        if not self.token:
            self.log("FAIL", "Check now: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            r = requests.post(f"{self.base_url}/device/check-now", headers=headers, timeout=10)
            
            if r.status_code == 200:
                bundle = r.json()
                # Verify all required fields
                required = ["heart_rate", "spo2", "skin_temperature_c", "steps_delta", "stress", "recovery"]
                missing = [f for f in required if f not in bundle]
                
                if not missing:
                    # Verify ranges
                    hr_ok = 42 <= bundle["heart_rate"] <= 125
                    spo2_ok = 89 <= bundle["spo2"] <= 100
                    
                    if hr_ok and spo2_ok:
                        self.log("PASS", f"Check now returns valid ReadingBundle: HR={bundle['heart_rate']}, SpO2={bundle['spo2']}")
                        return True
                    else:
                        self.log("FAIL", f"Check now values out of range: HR={bundle['heart_rate']}, SpO2={bundle['spo2']}")
                else:
                    self.log("FAIL", f"Check now missing fields: {missing}")
            else:
                self.log("FAIL", f"Check now failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Check now exception: {str(e)}")
        return False
    
    def test_device_disconnect_and_check(self):
        """Test POST /api/device/disconnect and verify check-now returns 409"""
        print("\n=== Testing Device Disconnect & Check Now (Should Fail) ===")
        if not self.token:
            self.log("FAIL", "Disconnect: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            
            # Disconnect
            r = requests.post(f"{self.base_url}/device/disconnect", headers=headers, timeout=10)
            if r.status_code != 200:
                self.log("FAIL", f"Disconnect failed: {r.status_code}")
                return False
            
            self.log("PASS", "Device disconnected successfully")
            
            # Try check-now (should fail with 409)
            r = requests.post(f"{self.base_url}/device/check-now", headers=headers, timeout=10)
            if r.status_code == 409:
                self.log("PASS", f"Check now blocked when disconnected: {r.status_code}")
                return True
            else:
                self.log("FAIL", f"Check now should return 409 when disconnected, got {r.status_code}")
        except Exception as e:
            self.log("FAIL", f"Disconnect/check exception: {str(e)}")
        return False
    
    def test_device_reconnect(self):
        """Test POST /api/device/reconnect restores connection"""
        print("\n=== Testing Device Reconnect ===")
        if not self.token:
            self.log("FAIL", "Reconnect: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            r = requests.post(f"{self.base_url}/device/reconnect", headers=headers, timeout=10)
            
            if r.status_code == 200:
                device = r.json()
                if device.get("connected") is True:
                    self.log("PASS", f"Device reconnected successfully: connected={device['connected']}")
                    return True
                else:
                    self.log("FAIL", f"Reconnect returned but connected={device.get('connected')}")
            else:
                self.log("FAIL", f"Reconnect failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Reconnect exception: {str(e)}")
        return False
    
    def test_readings_latest(self):
        """Test GET /api/readings/latest"""
        print("\n=== Testing Readings Latest ===")
        if not self.token:
            self.log("FAIL", "Readings latest: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            r = requests.get(f"{self.base_url}/readings/latest", headers=headers, timeout=10)
            
            if r.status_code == 200:
                data = r.json()
                if "heart_rate" in data and "timestamp" in data:
                    self.log("PASS", f"Readings latest returns data: HR={data['heart_rate']}")
                    return True
                else:
                    self.log("FAIL", f"Readings latest missing fields: {r.text[:200]}")
            else:
                self.log("FAIL", f"Readings latest failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Readings latest exception: {str(e)}")
        return False
    
    def test_readings_history(self):
        """Test GET /api/readings/history?metric=heart_rate&range_=day"""
        print("\n=== Testing Readings History ===")
        if not self.token:
            self.log("FAIL", "Readings history: No token available")
            return False
        
        try:
            headers = {"Authorization": f"Bearer {self.token}"}
            r = requests.get(f"{self.base_url}/readings/history?metric=heart_rate&range_=day", 
                           headers=headers, timeout=10)
            
            if r.status_code == 200:
                data = r.json()
                if "points" in data and isinstance(data["points"], list):
                    self.log("PASS", f"Readings history returns {len(data['points'])} points")
                    return True
                else:
                    self.log("FAIL", f"Readings history missing points: {r.text[:200]}")
            else:
                self.log("FAIL", f"Readings history failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Readings history exception: {str(e)}")
        return False
    
    def test_insights(self):
        """Test GET /api/insights/daily, /weekly, /monthly"""
        print("\n=== Testing Insights Endpoints ===")
        if not self.token:
            self.log("FAIL", "Insights: No token available")
            return False
        
        headers = {"Authorization": f"Bearer {self.token}"}
        all_passed = True
        
        for period in ["daily", "weekly", "monthly"]:
            try:
                r = requests.get(f"{self.base_url}/insights/{period}", headers=headers, timeout=10)
                
                if r.status_code == 200:
                    data = r.json()
                    if "current" in data and "previous" in data and "deltas_percent" in data:
                        self.log("PASS", f"Insights {period} returns aggregates with deltas")
                    else:
                        self.log("FAIL", f"Insights {period} missing fields: {r.text[:200]}")
                        all_passed = False
                else:
                    self.log("FAIL", f"Insights {period} failed: {r.status_code} - {r.text[:200]}")
                    all_passed = False
            except Exception as e:
                self.log("FAIL", f"Insights {period} exception: {str(e)}")
                all_passed = False
        
        return all_passed
    
    def test_sleep_endpoints(self):
        """Test GET /api/sleep/latest and /api/sleep/history?days=7"""
        print("\n=== Testing Sleep Endpoints ===")
        if not self.token:
            self.log("FAIL", "Sleep: No token available")
            return False
        
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Latest
        try:
            r = requests.get(f"{self.base_url}/sleep/latest", headers=headers, timeout=10)
            if r.status_code == 200:
                data = r.json()
                if "sleep_score" in data and "total_minutes" in data:
                    self.log("PASS", f"Sleep latest returns session: score={data['sleep_score']}")
                else:
                    self.log("FAIL", f"Sleep latest missing fields: {r.text[:200]}")
                    return False
            else:
                self.log("FAIL", f"Sleep latest failed: {r.status_code} - {r.text[:200]}")
                return False
        except Exception as e:
            self.log("FAIL", f"Sleep latest exception: {str(e)}")
            return False
        
        # History
        try:
            r = requests.get(f"{self.base_url}/sleep/history?days=7", headers=headers, timeout=10)
            if r.status_code == 200:
                data = r.json()
                if "sessions" in data and isinstance(data["sessions"], list):
                    self.log("PASS", f"Sleep history returns {len(data['sessions'])} sessions")
                    return True
                else:
                    self.log("FAIL", f"Sleep history missing sessions: {r.text[:200]}")
            else:
                self.log("FAIL", f"Sleep history failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Sleep history exception: {str(e)}")
        return False
    
    def test_alerts_and_low_battery(self):
        """Test GET /api/alerts and POST /api/device/dev/set-battery creates low_battery alert"""
        print("\n=== Testing Alerts & Low Battery ===")
        if not self.token:
            self.log("FAIL", "Alerts: No token available")
            return False
        
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Set battery to 8% (< 10%)
        try:
            r = requests.post(f"{self.base_url}/device/dev/set-battery", 
                            headers=headers, 
                            json={"level": 8},
                            timeout=10)
            if r.status_code != 200:
                self.log("FAIL", f"Set battery failed: {r.status_code}")
                return False
            
            self.log("PASS", "Battery set to 8%")
        except Exception as e:
            self.log("FAIL", f"Set battery exception: {str(e)}")
            return False
        
        # Check alerts
        try:
            r = requests.get(f"{self.base_url}/alerts", headers=headers, timeout=10)
            if r.status_code == 200:
                data = r.json()
                if "alerts" in data:
                    alerts = data["alerts"]
                    low_battery_alert = any(a.get("type") == "low_battery" for a in alerts)
                    
                    if low_battery_alert:
                        self.log("PASS", f"Low battery alert created (< 10%)")
                        return True
                    else:
                        self.log("FAIL", f"No low_battery alert found in {len(alerts)} alerts")
                else:
                    self.log("FAIL", f"Alerts response missing alerts field: {r.text[:200]}")
            else:
                self.log("FAIL", f"Get alerts failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Get alerts exception: {str(e)}")
        return False
    
    def test_firmware_update(self):
        """Test POST /api/device/firmware-update and GET /api/device/firmware-status"""
        print("\n=== Testing Firmware Update ===")
        if not self.token:
            self.log("FAIL", "Firmware: No token available")
            return False
        
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Start update
        try:
            r = requests.post(f"{self.base_url}/device/firmware-update", headers=headers, timeout=10)
            if r.status_code != 200:
                self.log("FAIL", f"Firmware update start failed: {r.status_code}")
                return False
            
            self.log("PASS", "Firmware update started")
        except Exception as e:
            self.log("FAIL", f"Firmware update exception: {str(e)}")
            return False
        
        # Poll status until 100%
        max_attempts = 20
        for i in range(max_attempts):
            try:
                time.sleep(1.5)
                r = requests.get(f"{self.base_url}/device/firmware-status", headers=headers, timeout=10)
                if r.status_code == 200:
                    status = r.json()
                    progress = status.get("progress", 0)
                    print(f"  Firmware progress: {progress}%")
                    
                    if progress >= 100:
                        self.log("PASS", f"Firmware update completed: {progress}%")
                        return True
                else:
                    self.log("FAIL", f"Firmware status check failed: {r.status_code}")
                    return False
            except Exception as e:
                self.log("FAIL", f"Firmware status exception: {str(e)}")
                return False
        
        self.log("FAIL", "Firmware update did not complete in time")
        return False
    
    def test_device_settings(self):
        """Test PUT /api/device/settings accepts valid intervals and rejects invalid"""
        print("\n=== Testing Device Settings ===")
        if not self.token:
            self.log("FAIL", "Settings: No token available")
            return False
        
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Test valid intervals
        for interval in [5, 15, 30, 60]:
            try:
                r = requests.put(f"{self.base_url}/device/settings", 
                               headers=headers, 
                               json={"measurement_interval_minutes": interval},
                               timeout=10)
                if r.status_code == 200:
                    device = r.json()
                    if device.get("settings", {}).get("measurement_interval_minutes") == interval:
                        self.log("PASS", f"Settings accepts interval {interval}")
                    else:
                        self.log("FAIL", f"Settings interval {interval} not applied")
                        return False
                else:
                    self.log("FAIL", f"Settings update failed for {interval}: {r.status_code}")
                    return False
            except Exception as e:
                self.log("FAIL", f"Settings exception for {interval}: {str(e)}")
                return False
        
        # Test invalid interval (should reject with 400)
        try:
            r = requests.put(f"{self.base_url}/device/settings", 
                           headers=headers, 
                           json={"measurement_interval_minutes": 7},
                           timeout=10)
            if r.status_code == 400:
                self.log("PASS", f"Settings rejects invalid interval 7 with 400")
                return True
            else:
                self.log("FAIL", f"Settings should reject 7 with 400, got {r.status_code}")
        except Exception as e:
            self.log("FAIL", f"Settings invalid interval exception: {str(e)}")
        return False
    
    def test_device_reset(self):
        """Test POST /api/device/reset removes paired device"""
        print("\n=== Testing Device Reset ===")
        if not self.token:
            self.log("FAIL", "Reset: No token available")
            return False
        
        headers = {"Authorization": f"Bearer {self.token}"}
        
        try:
            r = requests.post(f"{self.base_url}/device/reset", headers=headers, timeout=10)
            if r.status_code != 200:
                self.log("FAIL", f"Device reset failed: {r.status_code}")
                return False
            
            self.log("PASS", "Device reset successful")
            
            # Verify device is gone
            r = requests.get(f"{self.base_url}/device/me", headers=headers, timeout=10)
            if r.status_code == 200:
                device = r.json()
                if device is None or device == {}:
                    self.log("PASS", "Device removed after reset")
                    return True
                else:
                    self.log("FAIL", f"Device still exists after reset: {device}")
            else:
                self.log("FAIL", f"Get device after reset failed: {r.status_code}")
        except Exception as e:
            self.log("FAIL", f"Reset exception: {str(e)}")
        return False
    
    def test_profile_update(self):
        """Test PUT /api/profile updates user fields"""
        print("\n=== Testing Profile Update ===")
        if not self.token:
            self.log("FAIL", "Profile: No token available")
            return False
        
        headers = {"Authorization": f"Bearer {self.token}"}
        
        try:
            update_data = {
                "name": "Updated Test User",
                "height_cm": 170.0,
                "weight_kg": 65.0,
                "daily_step_goal": 10000,
                "daily_sleep_goal_hours": 8.5
            }
            
            r = requests.put(f"{self.base_url}/profile", 
                           headers=headers, 
                           json=update_data,
                           timeout=10)
            
            if r.status_code == 200:
                user = r.json()
                if (user.get("name") == update_data["name"] and 
                    user.get("height_cm") == update_data["height_cm"]):
                    self.log("PASS", f"Profile updated successfully: {user['name']}")
                    return True
                else:
                    self.log("FAIL", f"Profile fields not updated: {r.text[:200]}")
            else:
                self.log("FAIL", f"Profile update failed: {r.status_code} - {r.text[:200]}")
        except Exception as e:
            self.log("FAIL", f"Profile update exception: {str(e)}")
        return False
    
    def run_all_tests(self):
        """Run all backend tests in sequence"""
        print("=" * 60)
        print("AURIQUE BACKEND API TEST SUITE")
        print(f"Testing: {self.base_url}")
        print("=" * 60)
        
        # Auth tests
        if not self.test_auth_register():
            print("\n⚠️  Registration failed, cannot continue with full test suite")
            return False
        
        self.test_auth_login_demo()
        self.test_auth_me()
        
        # Device tests
        devices = self.test_device_scan()
        if devices and len(devices) >= 2:
            # Pair first device
            if self.test_device_pair_first(devices[0]["id"]):
                # Try to pair second (should block)
                self.test_device_pair_second_blocked(devices[1]["id"])
                
                # Check now
                self.test_device_check_now()
                
                # Disconnect and verify check-now fails
                self.test_device_disconnect_and_check()
                
                # Reconnect
                self.test_device_reconnect()
                
                # Readings
                self.test_readings_latest()
                self.test_readings_history()
                
                # Insights
                self.test_insights()
                
                # Sleep
                self.test_sleep_endpoints()
                
                # Alerts & low battery
                self.test_alerts_and_low_battery()
                
                # Firmware
                self.test_firmware_update()
                
                # Settings
                self.test_device_settings()
                
                # Profile
                self.test_profile_update()
                
                # Reset (last test as it removes device)
                self.test_device_reset()
        
        # Summary
        print("\n" + "=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        print(f"✅ Passed: {self.tests_passed}")
        print(f"❌ Failed: {self.tests_failed}")
        print(f"📊 Success Rate: {self.tests_passed}/{self.tests_passed + self.tests_failed} ({100 * self.tests_passed / (self.tests_passed + self.tests_failed):.1f}%)")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for test in self.failed_tests:
                print(f"  - {test}")
        
        print("=" * 60)
        
        return self.tests_failed == 0


if __name__ == "__main__":
    tester = AuriqueBackendTester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)
