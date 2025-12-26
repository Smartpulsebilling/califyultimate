/**
 * CalifyUltimate - Organization Dashboard
 * Main dashboard for organizations with metrics and quick actions
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { orgAPI } from '../services/api';
import {
  Phone,
  PhoneCall,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Zap,
  TrendingUp,
  Clock,
  DollarSign,
  Activity,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function OrgDashboard() {
  const { user, organization, subscription, logout } = useAuth();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const response = await orgAPI.getDashboard();
      if (response.data.success) {
        setDashboard(response.data.data);
      }
    } catch (error) {
      console.error('Dashboard error:', error);
      toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-primary flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-display">Loading Dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-dark-primary text-white">
      {/* Navigation */}
      <nav className="bg-dark-card border-b border-gray-800">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 bg-gradient-primary rounded-lg flex items-center justify-center shadow-glow">
                <Phone className="w-6 h-6" />
              </div>
              <span className="text-xl font-display font-bold">CalifyUltimate</span>
            </div>

            <div className="hidden md:flex items-center space-x-1">
              <button
                onClick={() => navigate('/dashboard')}
                className="px-4 py-2 bg-dark-elevated rounded-lg text-primary-400"
              >
                Dashboard
              </button>
              <button
                onClick={() => navigate('/dialer')}
                className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all"
              >
                Dialer
              </button>
              <button
                onClick={() => navigate('/campaigns')}
                className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all"
              >
                Campaigns
              </button>
              <button
                onClick={() => navigate('/numbers')}
                className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all"
              >
                Numbers
              </button>
              <button
                onClick={() => navigate('/team')}
                className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all"
              >
                Team
              </button>
              <button
                onClick={() => navigate('/call-logs')}
                className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all"
              >
                Call Logs
              </button>
              <button
                onClick={() => navigate('/billing')}
                className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all"
              >
                Billing
              </button>
              {user?.role === 'SUPERADMIN' && (
                <button
                  onClick={() => navigate('/superadmin')}
                  className="px-4 py-2 bg-yellow-600/20 hover:bg-yellow-600/30 rounded-lg text-yellow-400 transition-all"
                >
                  SuperAdmin
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <button
              onClick={() => navigate('/settings')}
              className="p-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all"
            >
              <Settings className="w-5 h-5" />
            </button>
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-red-400 transition-all"
            >
              <LogOut className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-3 pl-4 border-l border-gray-700">
              <div className="text-right">
                <p className="text-sm font-medium">{user?.firstName} {user?.lastName}</p>
                <p className="text-xs text-gray-400">{organization?.name}</p>
              </div>
              <div className="w-10 h-10 bg-gradient-primary rounded-full flex items-center justify-center font-bold">
                {user?.firstName?.[0] ?? ''}{user?.lastName?.[0] ?? ''}
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold mb-2">
            Welcome back, {user?.firstName}!
          </h1>
          <p className="text-gray-400">
            Here's what's happening with your calling operations today.
          </p>
        </div>

        {/* Subscription Banner */}
        {subscription && (
          <div className="mb-8 bg-gradient-primary rounded-xl p-6 shadow-glow">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-display font-semibold mb-1">
                  {subscription.plan} Plan
                </h3>
                <p className="text-white/80 text-sm">
                  {subscription.usedCallMinutes} / {subscription.maxCallMinutes} minutes used
                  {' | '}
                  {subscription.usedAICalls} / {subscription.maxAICalls} AI calls used
                </p>
              </div>
              <button
                onClick={() => navigate('/billing')}
                className="px-6 py-2 bg-white/20 backdrop-blur-sm rounded-lg hover:bg-white/30 transition-all"
              >
                Upgrade Plan
              </button>
            </div>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Total Calls */}
          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6 hover:border-primary-500/50 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-primary-500/20 rounded-lg flex items-center justify-center">
                <PhoneCall className="w-6 h-6 text-primary-400" />
              </div>
              <span className="text-xs text-green-400">+12.5%</span>
            </div>
            <h3 className="text-2xl font-bold mb-1">
              {dashboard?.monthStats?.totalCalls || 0}
            </h3>
            <p className="text-sm text-gray-400">Total Calls This Month</p>
          </div>

          {/* Call Minutes */}
          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6 hover:border-primary-500/50 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-accent-cyan/20 rounded-lg flex items-center justify-center">
                <Clock className="w-6 h-6 text-accent-cyan" />
              </div>
              <span className="text-xs text-green-400">+8.2%</span>
            </div>
            <h3 className="text-2xl font-bold mb-1">
              {dashboard?.monthStats?.totalMinutes || 0}
            </h3>
            <p className="text-sm text-gray-400">Minutes This Month</p>
          </div>

          {/* Team Members */}
          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6 hover:border-primary-500/50 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-400" />
              </div>
            </div>
            <h3 className="text-2xl font-bold mb-1">
              {dashboard?.counts?.users || 0}
            </h3>
            <p className="text-sm text-gray-400">Active Team Members</p>
          </div>

          {/* Success Rate */}
          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6 hover:border-primary-500/50 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-green-400" />
              </div>
              <span className="text-xs text-green-400">+3.1%</span>
            </div>
            <h3 className="text-2xl font-bold mb-1">
              {dashboard?.recentCalls?.length > 0
                ? `${((dashboard.recentCalls.filter(c => c.status === 'COMPLETED').length / dashboard.recentCalls.length) * 100).toFixed(1)}%`
                : '0%'}
            </h3>
            <p className="text-sm text-gray-400">Success Rate</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mb-8">
          <h2 className="text-xl font-display font-semibold mb-4">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => navigate('/dialer?mode=manual')}
              className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6 hover:border-primary-500 hover:shadow-glow transition-all text-left group"
            >
              <Phone className="w-8 h-8 text-primary-400 mb-3 group-hover:scale-110 transition-transform" />
              <h3 className="font-display font-semibold mb-1">Make Manual Call</h3>
              <p className="text-sm text-gray-400">
                Start a manual call to a lead or customer
              </p>
            </button>

            <button
              onClick={() => navigate('/dialer?mode=ai')}
              className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6 hover:border-purple-500 hover:shadow-glow-purple transition-all text-left group"
            >
              <Zap className="w-8 h-8 text-purple-400 mb-3 group-hover:scale-110 transition-transform" />
              <h3 className="font-display font-semibold mb-1">Start AI Call</h3>
              <p className="text-sm text-gray-400">
                Launch an AI-powered automated call
              </p>
            </button>

            <button
              onClick={() => navigate('/campaigns/new')}
              className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6 hover:border-accent-cyan hover:shadow-glow-cyan transition-all text-left group"
            >
              <Activity className="w-8 h-8 text-accent-cyan mb-3 group-hover:scale-110 transition-transform" />
              <h3 className="font-display font-semibold mb-1">Create Campaign</h3>
              <p className="text-sm text-gray-400">
                Set up a new AI dialer campaign
              </p>
            </button>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Calls */}
          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-display font-semibold">Recent Calls</h2>
              <button
                onClick={() => navigate('/calls')}
                className="text-sm text-primary-400 hover:text-primary-300"
              >
                View All
              </button>
            </div>

            {dashboard?.recentCalls?.length > 0 ? (
              <div className="space-y-4">
                {dashboard.recentCalls.slice(0, 5).map((call) => (
                  <div
                    key={call.id}
                    className="flex items-center justify-between p-4 bg-dark-elevated rounded-lg"
                  >
                    <div className="flex items-center space-x-3">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          call.type === 'AI'
                            ? 'bg-purple-500/20'
                            : 'bg-primary-500/20'
                        }`}
                      >
                        {call.type === 'AI' ? (
                          <Zap className="w-5 h-5 text-purple-400" />
                        ) : (
                          <Phone className="w-5 h-5 text-primary-400" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">{call.toNumber}</p>
                        <p className="text-sm text-gray-400">
                          {call.user.firstName} {call.user.lastName}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${
                          call.status === 'COMPLETED'
                            ? 'bg-green-500/20 text-green-400'
                            : call.status === 'FAILED'
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-yellow-500/20 text-yellow-400'
                        }`}
                      >
                        {call.status}
                      </span>
                      <p className="text-xs text-gray-500 mt-1">
                        {new Date(call.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                <PhoneCall className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No calls yet. Start making calls!</p>
              </div>
            )}
          </div>

          {/* Team Overview */}
          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-display font-semibold">Team Overview</h2>
              <button
                onClick={() => navigate('/team')}
                className="text-sm text-primary-400 hover:text-primary-300"
              >
                Manage Team
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-dark-elevated rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-gradient-primary rounded-full flex items-center justify-center font-bold">
                    {user?.firstName?.[0] ?? ''}{user?.lastName?.[0] ?? ''}
                  </div>
                  <div>
                    <p className="font-medium">{user?.firstName} {user?.lastName}</p>
                    <p className="text-sm text-gray-400">{user?.role}</p>
                  </div>
                </div>
                <span className="text-xs bg-green-500/20 text-green-400 px-2 py-1 rounded-full">
                  Active
                </span>
              </div>

              <div className="text-center py-8 text-gray-500">
                <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Invite team members to get started</p>
                <button
                  onClick={() => navigate('/team')}
                  className="mt-3 px-4 py-2 bg-primary-500/20 text-primary-400 rounded-lg hover:bg-primary-500/30 transition-all text-sm"
                >
                  Invite Team
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
