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
                <div className="min-h-screen bg-dark-primary text-white flex items-center justify-center">
                  <div className="text-center">
                    <h1 className="text-4xl font-display font-bold mb-4">Team Management</h1>
                    <p className="text-gray-400 mb-6">Manage your team members...</p>
                    <button
                      onClick={() => window.history.back()}
                      className="px-6 py-3 bg-gradient-primary rounded-lg"
                    >
                      Go Back
                    </button>
                  </div>
                </div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <div className="min-h-screen bg-dark-primary text-white flex items-center justify-center">
                  <div className="text-center">
                    <h1 className="text-4xl font-display font-bold mb-4">Settings</h1>
                    <p className="text-gray-400 mb-6">Manage your account settings...</p>
                    <button
                      onClick={() => window.history.back()}
                      className="px-6 py-3 bg-gradient-primary rounded-lg"
                    >
                      Go Back
                    </button>
                  </div>
                </div>
              </ProtectedRoute>
            }
          />

          <Route
            path="/billing"
            element={
              <ProtectedRoute requireRole="ORG_ADMIN">
                <div className="min-h-screen bg-dark-primary text-white flex items-center justify-center">
                  <div className="text-center">
                    <h1 className="text-4xl font-display font-bold mb-4">Billing & Subscription</h1>
                    <p className="text-gray-400 mb-6">Manage your subscription and payments...</p>
                    <button
                      onClick={() => window.history.back()}
                      className="px-6 py-3 bg-gradient-primary rounded-lg"
                    >
                      Go Back
                    </button>
                  </div>
                </div>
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
