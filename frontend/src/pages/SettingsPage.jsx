/**
 * Settings Page
 * Organization and user settings management
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { orgAPI, usersAPI } from '../services/api';
import {
  Settings,
  User,
  Building,
  Bell,
  Shield,
  Key,
  Phone,
  LogOut,
  Save,
  Eye,
  EyeOff,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function SettingsPage() {
  const { user, organization, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
  });

  // Password form state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  // Organization form state
  const [orgForm, setOrgForm] = useState({
    name: organization?.name || '',
    contactEmail: organization?.contactEmail || '',
    contactPhone: organization?.contactPhone || '',
    address: organization?.address || '',
    primaryColor: organization?.primaryColor || '#3B82F6',
    logoUrl: organization?.logoUrl || '',
  });

  useEffect(() => {
    if (user) {
      setProfileForm({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        email: user.email || '',
      });
    }
    if (organization) {
      setOrgForm({
        name: organization.name || '',
        contactEmail: organization.contactEmail || '',
        contactPhone: organization.contactPhone || '',
        address: organization.address || '',
        primaryColor: organization.primaryColor || '#3B82F6',
        logoUrl: organization.logoUrl || '',
      });
    }
  }, [user, organization]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await usersAPI.updateProfile(profileForm);
      if (response.data.success) {
        toast.success('Profile updated successfully');
        if (refreshUser) refreshUser();
      }
    } catch (error) {
      console.error('Failed to update profile:', error);
      toast.error(error.response?.data?.error || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }

    if (passwordForm.newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }

    setLoading(true);
    try {
      const response = await usersAPI.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      if (response.data.success) {
        toast.success('Password changed successfully');
        setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (error) {
      console.error('Failed to change password:', error);
      toast.error(error.response?.data?.error || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  const handleOrgSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await orgAPI.updateSettings(orgForm);
      if (response.data.success) {
        toast.success('Organization settings updated');
        if (refreshUser) refreshUser();
      }
    } catch (error) {
      console.error('Failed to update organization:', error);
      toast.error(error.response?.data?.error || 'Failed to update organization');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'organization', label: 'Organization', icon: Building, adminOnly: true },
    { id: 'notifications', label: 'Notifications', icon: Bell },
  ];

  const isAdmin = user?.role === 'ORG_ADMIN' || user?.role === 'SUPERADMIN';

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
              <button onClick={() => navigate('/dashboard')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Dashboard</button>
              <button onClick={() => navigate('/dialer')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Dialer</button>
              <button onClick={() => navigate('/campaigns')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Campaigns</button>
              <button onClick={() => navigate('/numbers')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Numbers</button>
              <button onClick={() => navigate('/team')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Team</button>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <button onClick={() => navigate('/settings')} className="p-2 bg-dark-elevated rounded-lg text-primary-400">
              <Settings className="w-5 h-5" />
            </button>
            <button onClick={handleLogout} className="p-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-red-400 transition-all">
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
        <div className="flex gap-8">
          {/* Sidebar */}
          <div className="w-64 flex-shrink-0">
            <h1 className="text-2xl font-display font-bold mb-6">Settings</h1>
            <nav className="space-y-1">
              {tabs.filter(tab => !tab.adminOnly || isAdmin).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                    activeTab === tab.id
                      ? 'bg-primary-500/20 text-primary-400'
                      : 'text-gray-400 hover:bg-dark-elevated hover:text-white'
                  }`}
                >
                  <tab.icon className="w-5 h-5" />
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          {/* Content */}
          <div className="flex-1">
            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-8">
                <h2 className="text-xl font-display font-semibold mb-6">Profile Settings</h2>
                <form onSubmit={handleProfileSubmit} className="space-y-6">
                  <div className="flex items-center gap-6 mb-8">
                    <div className="w-20 h-20 bg-gradient-primary rounded-full flex items-center justify-center text-2xl font-bold">
                      {profileForm.firstName?.[0] ?? ''}{profileForm.lastName?.[0] ?? ''}
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold">{profileForm.firstName} {profileForm.lastName}</h3>
                      <p className="text-gray-400">{user?.role}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm text-gray-400 mb-2">First Name</label>
                      <input
                        type="text"
                        value={profileForm.firstName}
                        onChange={(e) => setProfileForm({...profileForm, firstName: e.target.value})}
                        className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-400 mb-2">Last Name</label>
                      <input
                        type="text"
                        value={profileForm.lastName}
                        onChange={(e) => setProfileForm({...profileForm, lastName: e.target.value})}
                        className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Email Address</label>
                    <input
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({...profileForm, email: e.target.value})}
                      className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-primary rounded-lg hover:opacity-90 transition-all disabled:opacity-50"
                  >
                    <Save className="w-5 h-5" />
                    {loading ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              </div>
            )}

            {/* Security Tab */}
            {activeTab === 'security' && (
              <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-8">
                <h2 className="text-xl font-display font-semibold mb-6">Security Settings</h2>
                <form onSubmit={handlePasswordSubmit} className="space-y-6">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Current Password</label>
                    <div className="relative">
                      <input
                        type={showPasswords.current ? 'text' : 'password'}
                        value={passwordForm.currentPassword}
                        onChange={(e) => setPasswordForm({...passwordForm, currentPassword: e.target.value})}
                        className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white pr-12"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords({...showPasswords, current: !showPasswords.current})}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                      >
                        {showPasswords.current ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">New Password</label>
                    <div className="relative">
                      <input
                        type={showPasswords.new ? 'text' : 'password'}
                        value={passwordForm.newPassword}
                        onChange={(e) => setPasswordForm({...passwordForm, newPassword: e.target.value})}
                        className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white pr-12"
                        required
                        minLength={8}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords({...showPasswords, new: !showPasswords.new})}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                      >
                        {showPasswords.new ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Confirm New Password</label>
                    <div className="relative">
                      <input
                        type={showPasswords.confirm ? 'text' : 'password'}
                        value={passwordForm.confirmPassword}
                        onChange={(e) => setPasswordForm({...passwordForm, confirmPassword: e.target.value})}
                        className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white pr-12"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords({...showPasswords, confirm: !showPasswords.confirm})}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                      >
                        {showPasswords.confirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-primary rounded-lg hover:opacity-90 transition-all disabled:opacity-50"
                  >
                    <Key className="w-5 h-5" />
                    {loading ? 'Changing...' : 'Change Password'}
                  </button>
                </form>
              </div>
            )}

            {/* Organization Tab */}
            {activeTab === 'organization' && isAdmin && (
              <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-8">
                <h2 className="text-xl font-display font-semibold mb-6">Organization Settings</h2>
                <form onSubmit={handleOrgSubmit} className="space-y-6">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Organization Name</label>
                    <input
                      type="text"
                      value={orgForm.name}
                      onChange={(e) => setOrgForm({...orgForm, name: e.target.value})}
                      className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm text-gray-400 mb-2">Contact Email</label>
                      <input
                        type="email"
                        value={orgForm.contactEmail}
                        onChange={(e) => setOrgForm({...orgForm, contactEmail: e.target.value})}
                        className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-400 mb-2">Contact Phone</label>
                      <input
                        type="tel"
                        value={orgForm.contactPhone}
                        onChange={(e) => setOrgForm({...orgForm, contactPhone: e.target.value})}
                        className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Address</label>
                    <textarea
                      value={orgForm.address}
                      onChange={(e) => setOrgForm({...orgForm, address: e.target.value})}
                      rows={3}
                      className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Primary Brand Color</label>
                    <div className="flex items-center gap-4">
                      <input
                        type="color"
                        value={orgForm.primaryColor}
                        onChange={(e) => setOrgForm({...orgForm, primaryColor: e.target.value})}
                        className="w-12 h-12 rounded-lg cursor-pointer border-0"
                      />
                      <input
                        type="text"
                        value={orgForm.primaryColor}
                        onChange={(e) => setOrgForm({...orgForm, primaryColor: e.target.value})}
                        className="flex-1 px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex items-center gap-2 px-6 py-3 bg-gradient-primary rounded-lg hover:opacity-90 transition-all disabled:opacity-50"
                  >
                    <Save className="w-5 h-5" />
                    {loading ? 'Saving...' : 'Save Organization Settings'}
                  </button>
                </form>
              </div>
            )}

            {/* Notifications Tab */}
            {activeTab === 'notifications' && (
              <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-8">
                <h2 className="text-xl font-display font-semibold mb-6">Notification Preferences</h2>
                <div className="space-y-6">
                  <div className="flex items-center justify-between p-4 bg-dark-elevated rounded-lg">
                    <div>
                      <h3 className="font-medium">Email Notifications</h3>
                      <p className="text-sm text-gray-400">Receive email alerts for important events</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" className="sr-only peer" defaultChecked />
                      <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-500/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-dark-elevated rounded-lg">
                    <div>
                      <h3 className="font-medium">Call Notifications</h3>
                      <p className="text-sm text-gray-400">Browser notifications for incoming calls</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" className="sr-only peer" defaultChecked />
                      <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-500/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-dark-elevated rounded-lg">
                    <div>
                      <h3 className="font-medium">Campaign Updates</h3>
                      <p className="text-sm text-gray-400">Get notified when campaigns complete</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" className="sr-only peer" defaultChecked />
                      <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-500/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                    </label>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-dark-elevated rounded-lg">
                    <div>
                      <h3 className="font-medium">Billing Alerts</h3>
                      <p className="text-sm text-gray-400">Notifications for billing and subscription events</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input type="checkbox" className="sr-only peer" defaultChecked />
                      <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-500/25 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-500"></div>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
