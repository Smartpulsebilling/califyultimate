/**
 * CalifyUltimate - Main Application
 * Routing and layout management
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import HeroCalify from './components/HeroCalify';
import Login from './pages/Login';
import OrgDashboard from './pages/OrgDashboard';
import DialerPage from './pages/DialerPage';
import MessagingPage from './pages/MessagingPage';
import CampaignPage from './pages/CampaignPage';
import NumberMarketplace from './pages/NumberMarketplace';
import TeamManagement from './pages/TeamManagement';
import SettingsPage from './pages/SettingsPage';
import BillingPage from './pages/BillingPage';
import CallLogsPage from './pages/CallLogsPage';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import { Toaster } from 'react-hot-toast';

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Toaster position="top-right" />
          <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HeroCalify />} />
          <Route path="/login" element={<Login />} />

          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <OrgDashboard />
              </ProtectedRoute>
            }
          />

          {/* Messaging (Google Voice-style) */}
          <Route
            path="/messaging"
            element={
              <ProtectedRoute>
                <MessagingPage />
              </ProtectedRoute>
            }
          />

          {/* Dialer & Campaigns */}
          <Route
            path="/dialer"
            element={
              <ProtectedRoute>
                <DialerPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/campaigns"
            element={
              <ProtectedRoute>
                <CampaignPage />
              </ProtectedRoute>
            }
          />

          {/* Phone Number Marketplace */}
          <Route
            path="/numbers"
            element={
              <ProtectedRoute>
                <NumberMarketplace />
              </ProtectedRoute>
            }
          />

          <Route
            path="/team"
            element={
              <ProtectedRoute requireRole="ORG_ADMIN">
                <TeamManagement />
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/billing"
            element={
              <ProtectedRoute requireRole="ORG_ADMIN">
                <BillingPage />
              </ProtectedRoute>
            }
          />

          {/* Call Logs */}
          <Route
            path="/call-logs"
            element={
              <ProtectedRoute>
                <CallLogsPage />
              </ProtectedRoute>
            }
          />

          {/* SuperAdmin Dashboard */}
          <Route
            path="/superadmin"
            element={
              <ProtectedRoute requireRole="SUPERADMIN">
                <SuperAdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Catch all - redirect to home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
