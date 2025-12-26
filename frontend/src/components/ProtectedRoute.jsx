/**
 * CalifyUltimate - Protected Route Component
 * Restricts access to authenticated users
 */

import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, requireRole }) {
  const { isAuthenticated, loading, user } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-primary flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-display">Loading CalifyUltimate...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Check role if required
  if (requireRole && user?.role !== requireRole && user?.role !== 'SUPERADMIN') {
    return (
      <div className="min-h-screen bg-dark-primary flex items-center justify-center p-4">
        <div className="bg-dark-card border border-red-500/20 rounded-xl p-8 max-w-md text-center">
          <div className="text-red-500 text-6xl mb-4">⛔</div>
          <h1 className="text-2xl font-display text-white mb-2">Access Denied</h1>
          <p className="text-gray-400 mb-6">
            You don't have permission to access this area.
          </p>
          <button
            onClick={() => navigate('/dashboard')}
            className="px-6 py-3 bg-gradient-primary text-white rounded-lg font-medium hover:shadow-glow transition-all"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return children;
}
