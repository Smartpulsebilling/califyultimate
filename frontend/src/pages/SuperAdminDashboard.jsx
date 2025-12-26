/**
 * SuperAdminDashboard - Platform Administration
 * Manage all organizations, view analytics, and monitor system health
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { superadminAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const SuperAdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // State
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [revenue, setRevenue] = useState(null);
  const [health, setHealth] = useState(null);
  const [selectedOrg, setSelectedOrg] = useState(null);

  // Filters
  const [orgFilters, setOrgFilters] = useState({
    status: '',
    search: '',
  });

  // Pagination
  const [pagination, setPagination] = useState({
    total: 0,
    limit: 20,
    offset: 0,
  });

  // Load initial data
  useEffect(() => {
    loadDashboard();
    loadHealth();
  }, []);

  useEffect(() => {
    if (activeTab === 'organizations') {
      loadOrganizations();
    } else if (activeTab === 'analytics') {
      loadAnalytics();
    } else if (activeTab === 'revenue') {
      loadRevenue();
    }
  }, [activeTab, orgFilters, pagination.offset]);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const response = await superadminAPI.getDashboard();
      setDashboard(response.data?.data || response.data);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
      toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  const loadOrganizations = async () => {
    try {
      const params = {
        limit: pagination.limit,
        offset: pagination.offset,
        ...(orgFilters.status && { status: orgFilters.status }),
        ...(orgFilters.search && { search: orgFilters.search }),
      };
      const response = await superadminAPI.getOrganizations(params);
      const data = response.data?.data || response.data;
      setOrganizations(data.organizations || []);
      setPagination(prev => ({
        ...prev,
        total: data.pagination?.total || 0,
      }));
    } catch (error) {
      console.error('Failed to load organizations:', error);
      toast.error('Failed to load organizations');
    }
  };

  const loadAnalytics = async () => {
    try {
      const response = await superadminAPI.getAnalytics({});
      setAnalytics(response.data?.data || response.data);
    } catch (error) {
      console.error('Failed to load analytics:', error);
    }
  };

  const loadRevenue = async () => {
    try {
      const response = await superadminAPI.getRevenue({});
      setRevenue(response.data?.data || response.data);
    } catch (error) {
      console.error('Failed to load revenue:', error);
    }
  };

  const loadHealth = async () => {
    try {
      const response = await superadminAPI.getHealth();
      setHealth(response.data?.data || response.data);
    } catch (error) {
      console.error('Failed to load health:', error);
      setHealth({ database: 'error' });
    }
  };

  const handleSuspendOrg = async (orgId) => {
    if (!window.confirm('Are you sure you want to suspend this organization?')) return;

    try {
      await superadminAPI.suspendOrganization(orgId, 'Suspended by admin');
      toast.success('Organization suspended');
      loadOrganizations();
    } catch (error) {
      console.error('Failed to suspend organization:', error);
      toast.error('Failed to suspend organization');
    }
  };

  const handleReactivateOrg = async (orgId) => {
    try {
      await superadminAPI.reactivateOrganization(orgId);
      toast.success('Organization reactivated');
      loadOrganizations();
    } catch (error) {
      console.error('Failed to reactivate organization:', error);
      toast.error('Failed to reactivate organization');
    }
  };

  const loadOrgDetails = async (orgId) => {
    try {
      const response = await superadminAPI.getOrganization(orgId);
      setSelectedOrg(response.data?.data || response.data);
    } catch (error) {
      console.error('Failed to load organization details:', error);
      toast.error('Failed to load organization details');
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount / 100);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusBadge = (status) => {
    const colors = {
      ACTIVE: 'bg-green-500/20 text-green-400 border-green-500/30',
      SUSPENDED: 'bg-red-500/20 text-red-400 border-red-500/30',
      TRIAL: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
      INACTIVE: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
    };
    return colors[status] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  };

  const getPlanBadge = (plan) => {
    const colors = {
      FREE: 'bg-gray-500/20 text-gray-400',
      STARTER: 'bg-blue-500/20 text-blue-400',
      PROFESSIONAL: 'bg-purple-500/20 text-purple-400',
      ENTERPRISE: 'bg-yellow-500/20 text-yellow-400',
    };
    return colors[plan] || 'bg-gray-500/20 text-gray-400';
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z' },
    { id: 'organizations', label: 'Organizations', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
    { id: 'analytics', label: 'Analytics', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
    { id: 'revenue', label: 'Revenue', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  ];

  return (
    <div className="min-h-screen bg-[#0B0F19] text-white">
      {/* Header */}
      <header className="bg-gray-900/50 border-b border-gray-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold">Super Admin Console</h1>
              <p className="text-gray-400 text-sm">Platform Management</p>
            </div>
          </div>

          {/* Health Status */}
          <div className="flex items-center gap-4">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full ${
              health?.database === 'healthy'
                ? 'bg-green-500/20 text-green-400'
                : 'bg-red-500/20 text-red-400'
            }`}>
              <div className={`w-2 h-2 rounded-full ${
                health?.database === 'healthy' ? 'bg-green-500' : 'bg-red-500'
              }`} />
              <span className="text-sm">System {health?.database === 'healthy' ? 'Healthy' : 'Error'}</span>
            </div>
            <button
              onClick={() => {
                loadDashboard();
                loadHealth();
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-2 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-4">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} />
              </svg>
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="p-6">
        {/* Overview Tab */}
        {activeTab === 'overview' && dashboard && (
          <div className="space-y-6">
            {/* Main Stats */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">Total Organizations</p>
                <p className="text-3xl font-bold text-white">{dashboard.overview?.totalOrganizations || 0}</p>
              </div>
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">Active Organizations</p>
                <p className="text-3xl font-bold text-green-400">{dashboard.overview?.activeOrganizations || 0}</p>
              </div>
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">Total Users</p>
                <p className="text-3xl font-bold text-blue-400">{dashboard.overview?.totalUsers || 0}</p>
              </div>
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">Total Calls</p>
                <p className="text-3xl font-bold text-purple-400">{dashboard.overview?.totalCallSessions || 0}</p>
              </div>
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">Total Revenue</p>
                <p className="text-3xl font-bold text-yellow-400">
                  {formatCurrency(dashboard.overview?.totalRevenue || 0)}
                </p>
              </div>
            </div>

            {/* Growth (Last 30 Days) */}
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Growth (Last 30 Days)</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-3xl font-bold text-green-400">+{dashboard.growth?.newOrganizations || 0}</p>
                  <p className="text-gray-400 text-sm">New Organizations</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-blue-400">+{dashboard.growth?.newUsers || 0}</p>
                  <p className="text-gray-400 text-sm">New Users</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold text-purple-400">+{dashboard.growth?.newCalls || 0}</p>
                  <p className="text-gray-400 text-sm">New Calls</p>
                </div>
              </div>
            </div>

            {/* System Health */}
            {health && (
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <h3 className="text-lg font-semibold mb-4">System Health</h3>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-gray-400 text-sm">Database</p>
                    <p className={`text-lg font-medium ${health.database === 'healthy' ? 'text-green-400' : 'text-red-400'}`}>
                      {health.database === 'healthy' ? 'Healthy' : 'Error'}
                    </p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-gray-400 text-sm">Failed Calls (24h)</p>
                    <p className={`text-lg font-medium ${health.recentFailedCalls > 0 ? 'text-yellow-400' : 'text-green-400'}`}>
                      {health.recentFailedCalls || 0}
                    </p>
                  </div>
                  <div className="bg-gray-800/50 rounded-lg p-4">
                    <p className="text-gray-400 text-sm">Failed Payments (24h)</p>
                    <p className={`text-lg font-medium ${health.recentFailedPayments > 0 ? 'text-red-400' : 'text-green-400'}`}>
                      {health.recentFailedPayments || 0}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Organizations Tab */}
        {activeTab === 'organizations' && (
          <div className="flex gap-6">
            {/* Organizations List */}
            <div className="flex-1">
              {/* Filters */}
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-4 mb-4">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Search organizations..."
                      value={orgFilters.search}
                      onChange={(e) => setOrgFilters(prev => ({ ...prev, search: e.target.value }))}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <select
                    value={orgFilters.status}
                    onChange={(e) => setOrgFilters(prev => ({ ...prev, status: e.target.value }))}
                    className="bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="">All Status</option>
                    <option value="ACTIVE">Active</option>
                    <option value="SUSPENDED">Suspended</option>
                    <option value="TRIAL">Trial</option>
                  </select>
                </div>
              </div>

              {/* Organizations Table */}
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl overflow-hidden">
                <table className="w-full">
                  <thead className="bg-gray-800/50">
                    <tr>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Organization</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Status</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Plan</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Users</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Calls</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Created</th>
                      <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-800">
                    {organizations.map((org) => (
                      <tr
                        key={org.id}
                        className="hover:bg-gray-800/30 cursor-pointer"
                        onClick={() => loadOrgDetails(org.id)}
                      >
                        <td className="px-4 py-3">
                          <p className="text-white font-medium">{org.name}</p>
                          <p className="text-gray-400 text-sm">{org.contactEmail}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs border ${getStatusBadge(org.status)}`}>
                            {org.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-1 rounded-full text-xs ${getPlanBadge(org.subscription?.plan)}`}>
                            {org.subscription?.plan || 'FREE'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-400">{org._count?.users || 0}</td>
                        <td className="px-4 py-3 text-gray-400">{org._count?.callSessions || 0}</td>
                        <td className="px-4 py-3 text-gray-400">{formatDate(org.createdAt)}</td>
                        <td className="px-4 py-3">
                          {org.status === 'ACTIVE' ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSuspendOrg(org.id);
                              }}
                              className="px-3 py-1 bg-red-600/20 text-red-400 rounded-lg text-sm hover:bg-red-600/30 transition-colors"
                            >
                              Suspend
                            </button>
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleReactivateOrg(org.id);
                              }}
                              className="px-3 py-1 bg-green-600/20 text-green-400 rounded-lg text-sm hover:bg-green-600/30 transition-colors"
                            >
                              Reactivate
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {organizations.length === 0 && (
                  <div className="text-center py-12">
                    <p className="text-gray-400">No organizations found</p>
                  </div>
                )}
              </div>
            </div>

            {/* Organization Details Panel */}
            {selectedOrg && (
              <div className="w-96 bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold">Organization Details</h3>
                  <button
                    onClick={() => setSelectedOrg(null)}
                    className="p-1 hover:bg-gray-800 rounded"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <div className="space-y-4">
                  <div>
                    <h4 className="text-xl font-bold">{selectedOrg.organization?.name}</h4>
                    <p className="text-gray-400">{selectedOrg.organization?.contactEmail}</p>
                  </div>

                  <div className="flex gap-2">
                    <span className={`px-3 py-1 rounded-full text-sm border ${getStatusBadge(selectedOrg.organization?.status)}`}>
                      {selectedOrg.organization?.status}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-sm ${getPlanBadge(selectedOrg.organization?.subscription?.plan)}`}>
                      {selectedOrg.organization?.subscription?.plan || 'FREE'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-800/50 rounded-lg p-3">
                      <p className="text-xs text-gray-500">Users</p>
                      <p className="text-xl font-bold">{selectedOrg.organization?.users?.length || 0}</p>
                    </div>
                    <div className="bg-gray-800/50 rounded-lg p-3">
                      <p className="text-xs text-gray-500">Phone Numbers</p>
                      <p className="text-xl font-bold">{selectedOrg.organization?.phoneNumbers?.length || 0}</p>
                    </div>
                    <div className="bg-gray-800/50 rounded-lg p-3">
                      <p className="text-xs text-gray-500">Calls</p>
                      <p className="text-xl font-bold">{selectedOrg.organization?._count?.callSessions || 0}</p>
                    </div>
                    <div className="bg-gray-800/50 rounded-lg p-3">
                      <p className="text-xs text-gray-500">Revenue</p>
                      <p className="text-xl font-bold text-green-400">{formatCurrency(selectedOrg.revenue || 0)}</p>
                    </div>
                  </div>

                  {/* Users List */}
                  <div>
                    <p className="text-sm text-gray-400 mb-2">Team Members</p>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {selectedOrg.organization?.users?.map((u) => (
                        <div key={u.id} className="flex items-center gap-3 bg-gray-800/50 rounded-lg p-2">
                          <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                            <span className="text-xs font-medium">{u.firstName?.[0]}{u.lastName?.[0]}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-white truncate">{u.firstName} {u.lastName}</p>
                            <p className="text-xs text-gray-400">{u.role}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === 'analytics' && analytics && (
          <div className="space-y-6">
            {/* Subscription Distribution */}
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Subscription Distribution</h3>
              <div className="grid grid-cols-4 gap-4">
                {['FREE', 'STARTER', 'PROFESSIONAL', 'ENTERPRISE'].map((plan) => {
                  const count = analytics.subscriptionStats?.filter(s => s.plan === plan).reduce((sum, s) => sum + s._count, 0) || 0;
                  return (
                    <div key={plan} className="bg-gray-800/50 rounded-lg p-4 text-center">
                      <p className={`text-2xl font-bold ${getPlanBadge(plan).replace('bg-', 'text-').replace('/20', '')}`}>
                        {count}
                      </p>
                      <p className="text-gray-400 text-sm">{plan}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Call Type Distribution */}
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Call Type Distribution</h3>
              <div className="grid grid-cols-2 gap-4">
                {['MANUAL', 'AI'].map((type) => {
                  const count = analytics.callTypeStats?.filter(s => s.type === type).reduce((sum, s) => sum + s._count, 0) || 0;
                  return (
                    <div key={type} className="bg-gray-800/50 rounded-lg p-4 text-center">
                      <p className={`text-3xl font-bold ${type === 'MANUAL' ? 'text-blue-400' : 'text-purple-400'}`}>
                        {count}
                      </p>
                      <p className="text-gray-400">{type} Calls</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Top Organizations */}
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Top Organizations by Call Volume</h3>
              <div className="space-y-3">
                {analytics.topOrganizations?.map((item, index) => (
                  <div key={index} className="flex items-center gap-4 bg-gray-800/50 rounded-lg p-3">
                    <span className="text-2xl font-bold text-gray-600 w-8">#{index + 1}</span>
                    <div className="flex-1">
                      <p className="text-white font-medium">{item.organization?.name || 'Unknown'}</p>
                    </div>
                    <span className="text-lg font-bold text-blue-400">{item.callCount} calls</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Revenue Tab */}
        {activeTab === 'revenue' && revenue && (
          <div className="space-y-6">
            {/* Revenue Overview */}
            <div className="grid grid-cols-4 gap-4">
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">Total Revenue</p>
                <p className="text-3xl font-bold text-green-400">{formatCurrency(revenue.totalRevenue || 0)}</p>
              </div>
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">Transactions</p>
                <p className="text-3xl font-bold text-white">{revenue.totalTransactions || 0}</p>
              </div>
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">MRR</p>
                <p className="text-3xl font-bold text-blue-400">{formatCurrency((revenue.mrr || 0) * 100)}</p>
              </div>
              <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
                <p className="text-gray-400 text-sm">Active Subscriptions</p>
                <p className="text-3xl font-bold text-purple-400">{revenue.activeSubscriptions || 0}</p>
              </div>
            </div>

            {/* Revenue by Plan */}
            <div className="bg-gray-900/50 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4">Revenue by Plan</h3>
              <div className="space-y-4">
                {revenue.revenueByPlan?.map((item, index) => (
                  <div key={index} className="flex items-center gap-4">
                    <span className={`px-3 py-1 rounded-full text-sm ${getPlanBadge(item.plan)}`}>
                      {item.plan || 'Unknown'}
                    </span>
                    <div className="flex-1 bg-gray-800 rounded-full h-2">
                      <div
                        className="bg-green-500 h-2 rounded-full"
                        style={{ width: `${Math.min(100, (item.revenue / (revenue.totalRevenue || 1)) * 100)}%` }}
                      />
                    </div>
                    <span className="text-white font-medium w-24 text-right">{formatCurrency(item.revenue || 0)}</span>
                    <span className="text-gray-400 text-sm w-20">{item.transactions} txns</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SuperAdminDashboard;
