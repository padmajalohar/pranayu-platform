import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { SocketProvider } from './context/SocketContext';
import { Layout } from './components/Layout';
import { PageLoader } from './components/ui';

import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PatientsPage } from './pages/PatientsPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { IoTSimulatorPage } from './pages/IoTSimulatorPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AlertsPage } from './pages/AlertsPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AdminPage } from './pages/AdminPage';
import { CloudStatusPage } from './pages/CloudStatusPage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  roles?: Array<'ADMIN' | 'DOCTOR' | 'NURSE' | 'PATIENT'>;
}> = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader label="Verifying PRANAYU session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    if (user.role === 'PATIENT' && user.linkedPatientId) {
      return <Navigate to={`/patients/${user.linkedPatientId}`} replace />;
    }
    return <Navigate to="/" replace />;
  }
  return <Layout>{children}</Layout>;
};

const HomeRedirect: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'PATIENT' && user.linkedPatientId) {
    return <Navigate to={`/patients/${user.linkedPatientId}`} replace />;
  }
  return <DashboardPage />;
};

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <HomeRedirect />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/patients"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE', 'PATIENT']}>
                    <PatientsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/patients/:id"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE', 'PATIENT']}>
                    <PatientDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/iot-simulator"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE']}>
                    <IoTSimulatorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/analytics"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/alerts"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE', 'PATIENT']}>
                    <AlertsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/doctors"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE']}>
                    <DoctorsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE', 'PATIENT']}>
                    <ReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['ADMIN']}>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cloud-status"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE', 'PATIENT']}>
                    <CloudStatusPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute roles={['ADMIN', 'DOCTOR', 'NURSE', 'PATIENT']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
