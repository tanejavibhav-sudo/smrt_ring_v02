import React from 'react';
import '@/App.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider } from '@/lib/auth';
import { ThemeProvider } from '@/lib/theme';
import { MobileShell } from '@/components/MobileShell';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { Welcome } from '@/pages/Welcome';
import { Onboarding } from '@/pages/Onboarding';
import { Login } from '@/pages/Login';
import { Register } from '@/pages/Register';
import { Pair } from '@/pages/Pair';
import { Dashboard } from '@/pages/Dashboard';
import { HeartRate, SpO2, Temperature, Stress, HRV } from '@/pages/MetricDetails';
import { Sleep } from '@/pages/Sleep';
import { Activity } from '@/pages/Activity';
import { Insights } from '@/pages/Insights';
import { Device } from '@/pages/Device';
import { Alerts } from '@/pages/Alerts';
import { Profile } from '@/pages/Profile';
import { ForgotPassword } from '@/pages/ForgotPassword';
import { BleTest } from '@/pages/BleTest';

function Shell({ children }) {
  return <MobileShell>{children}</MobileShell>;
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <ThemeProvider>
            <AnimatePresence mode="wait">
              <Routes>
                <Route path="/welcome" element={<Shell><Welcome /></Shell>} />
                <Route path="/onboarding" element={<Shell><Onboarding /></Shell>} />
                <Route path="/auth/login" element={<Shell><Login /></Shell>} />
                <Route path="/auth/register" element={<Shell><Register /></Shell>} />
                <Route path="/auth/forgot-password" element={<Shell><ForgotPassword /></Shell>} />
                <Route path="/pair" element={<Shell><ProtectedRoute><Pair /></ProtectedRoute></Shell>} />
                <Route path="/" element={<Shell><ProtectedRoute><Dashboard /></ProtectedRoute></Shell>} />
                <Route path="/heart-rate" element={<Shell><ProtectedRoute><HeartRate /></ProtectedRoute></Shell>} />
                <Route path="/spo2" element={<Shell><ProtectedRoute><SpO2 /></ProtectedRoute></Shell>} />
                <Route path="/temperature" element={<Shell><ProtectedRoute><Temperature /></ProtectedRoute></Shell>} />
                <Route path="/stress" element={<Shell><ProtectedRoute><Stress /></ProtectedRoute></Shell>} />
                <Route path="/hrv" element={<Shell><ProtectedRoute><HRV /></ProtectedRoute></Shell>} />
                <Route path="/sleep" element={<Shell><ProtectedRoute><Sleep /></ProtectedRoute></Shell>} />
                <Route path="/activity" element={<Shell><ProtectedRoute><Activity /></ProtectedRoute></Shell>} />
                <Route path="/insights" element={<Shell><ProtectedRoute><Insights /></ProtectedRoute></Shell>} />
                <Route path="/device" element={<Shell><ProtectedRoute><Device /></ProtectedRoute></Shell>} />
                <Route path="/alerts" element={<Shell><ProtectedRoute><Alerts /></ProtectedRoute></Shell>} />
                <Route path="/profile" element={<Shell><ProtectedRoute><Profile /></ProtectedRoute></Shell>} />
                <Route path="/ble-test" element={<Shell><ProtectedRoute><BleTest /></ProtectedRoute></Shell>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </AnimatePresence>
          </ThemeProvider>
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
