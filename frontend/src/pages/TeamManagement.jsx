/**
 * Team Management Page
 * Manage organization team members, roles, and invitations
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { orgAPI } from '../services/api';
import {
  Users,
  UserPlus,
  Mail,
  Shield,
  MoreVertical,
  Search,
  Phone,
  Settings,
  LogOut,
  Trash2,
  Edit,
  CheckCircle,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function TeamManagement() {
  const { user, organization, logout } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    role: 'AGENT',
  });

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const response = await orgAPI.getUsers();
      if (response.data.success) {
        // API returns { success: true, data: { users: [...] } }
        setUsers(response.data.data?.users || []);
      }
    } catch (error) {
      console.error('Failed to load users:', error);
      toast.error('Failed to load team members');
    } finally {
      setLoading(false);
    }
  };

  const handleInviteUser = async (e) => {
    e.preventDefault();
    try {
      const response = await orgAPI.addUser(inviteForm);
      if (response.data.success) {
        toast.success('Team member added successfully');
        setShowInviteModal(false);
        setInviteForm({ email: '', firstName: '', lastName: '', role: 'AGENT' });
        loadUsers();
      }
    } catch (error) {
      console.error('Failed to invite user:', error);
      toast.error(error.response?.data?.error || 'Failed to add team member');
    }
  };

  const handleRemoveUser = async (userId) => {
    if (!confirm('Are you sure you want to remove this team member?')) return;

    try {
      const response = await orgAPI.removeUser(userId);
      if (response.data.success) {
        toast.success('Team member removed');
        loadUsers();
      }
    } catch (error) {
      console.error('Failed to remove user:', error);
      toast.error(error.response?.data?.error || 'Failed to remove team member');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const filteredUsers = users.filter(u =>
    u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.lastName?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getRoleBadgeColor = (role) => {
    switch (role) {
      case 'SUPERADMIN': return 'bg-purple-500/20 text-purple-400';
      case 'ORG_ADMIN': return 'bg-blue-500/20 text-blue-400';
      case 'AGENT': return 'bg-green-500/20 text-green-400';
      default: return 'bg-gray-500/20 text-gray-400';
    }
  };

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case 'ACTIVE': return 'bg-green-500/20 text-green-400';
      case 'SUSPENDED': return 'bg-red-500/20 text-red-400';
      case 'DELETED': return 'bg-gray-500/20 text-gray-400';
      default: return 'bg-yellow-500/20 text-yellow-400';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-primary flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-display">Loading Team...</p>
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
              <button onClick={() => navigate('/dashboard')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Dashboard</button>
              <button onClick={() => navigate('/dialer')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Dialer</button>
              <button onClick={() => navigate('/campaigns')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Campaigns</button>
              <button onClick={() => navigate('/numbers')} className="px-4 py-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">Numbers</button>
              <button onClick={() => navigate('/team')} className="px-4 py-2 bg-dark-elevated rounded-lg text-primary-400">Team</button>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <button onClick={() => navigate('/settings')} className="p-2 hover:bg-dark-elevated rounded-lg text-gray-400 hover:text-white transition-all">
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
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-display font-bold mb-2">Team Management</h1>
            <p className="text-gray-400">Manage your organization's team members and roles</p>
          </div>
          <button
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-2 px-6 py-3 bg-gradient-primary rounded-lg hover:opacity-90 transition-all shadow-glow"
          >
            <UserPlus className="w-5 h-5" />
            Add Team Member
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-primary-500/20 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-primary-400" />
              </div>
            </div>
            <h3 className="text-2xl font-bold mb-1">{users.length}</h3>
            <p className="text-sm text-gray-400">Total Members</p>
          </div>

          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center">
                <CheckCircle className="w-6 h-6 text-green-400" />
              </div>
            </div>
            <h3 className="text-2xl font-bold mb-1">{users.filter(u => u.status === 'ACTIVE').length}</h3>
            <p className="text-sm text-gray-400">Active Members</p>
          </div>

          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-blue-500/20 rounded-lg flex items-center justify-center">
                <Shield className="w-6 h-6 text-blue-400" />
              </div>
            </div>
            <h3 className="text-2xl font-bold mb-1">{users.filter(u => u.role === 'ORG_ADMIN').length}</h3>
            <p className="text-sm text-gray-400">Administrators</p>
          </div>

          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
                <Phone className="w-6 h-6 text-purple-400" />
              </div>
            </div>
            <h3 className="text-2xl font-bold mb-1">{users.filter(u => u.role === 'AGENT').length}</h3>
            <p className="text-sm text-gray-400">Agents</p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6 mb-6">
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search team members..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
              />
            </div>
          </div>
        </div>

        {/* Team Members Table */}
        <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-dark-elevated border-b border-gray-700">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Member</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Role</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Joined</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {filteredUsers.map((member) => (
                  <tr key={member.id} className="hover:bg-dark-elevated/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-primary rounded-full flex items-center justify-center font-bold">
                          {member.firstName?.[0] ?? ''}{member.lastName?.[0] ?? ''}
                        </div>
                        <div>
                          <p className="font-medium text-white">{member.firstName} {member.lastName}</p>
                          <p className="text-sm text-gray-400">{member.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getRoleBadgeColor(member.role)}`}>
                        {member.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(member.status)}`}>
                        {member.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-400">
                      {new Date(member.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {member.id !== user?.id && (
                          <>
                            <button
                              onClick={() => {
                                setSelectedUser(member);
                                setShowEditModal(true);
                              }}
                              className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-all"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleRemoveUser(member.id)}
                              className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-400 transition-all"
                              title="Remove"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {member.id === user?.id && (
                          <span className="text-xs text-gray-500 italic">You</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredUsers.length === 0 && (
            <div className="text-center py-12">
              <Users className="w-12 h-12 mx-auto mb-4 text-gray-600" />
              <p className="text-gray-400">No team members found</p>
            </div>
          )}
        </div>
      </div>

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70">
          <div className="bg-dark-card rounded-2xl p-8 max-w-md w-full mx-4 border border-gray-700">
            <h2 className="text-2xl font-display font-bold mb-6">Add Team Member</h2>
            <form onSubmit={handleInviteUser}>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">First Name</label>
                    <input
                      type="text"
                      value={inviteForm.firstName}
                      onChange={(e) => setInviteForm({...inviteForm, firstName: e.target.value})}
                      className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Last Name</label>
                    <input
                      type="text"
                      value={inviteForm.lastName}
                      onChange={(e) => setInviteForm({...inviteForm, lastName: e.target.value})}
                      className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Email Address</label>
                  <input
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) => setInviteForm({...inviteForm, email: e.target.value})}
                    className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Role</label>
                  <select
                    value={inviteForm.role}
                    onChange={(e) => setInviteForm({...inviteForm, role: e.target.value})}
                    className="w-full px-4 py-3 bg-dark-elevated border border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-white"
                  >
                    <option value="AGENT">Agent</option>
                    <option value="ORG_ADMIN">Administrator</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-4 mt-8">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="flex-1 px-6 py-3 bg-gray-700 rounded-lg hover:bg-gray-600 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-gradient-primary rounded-lg hover:opacity-90 transition-all"
                >
                  Add Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
