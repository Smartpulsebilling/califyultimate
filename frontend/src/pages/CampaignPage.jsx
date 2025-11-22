/**
 * CalifyUltimate - Campaign Management Page
 * Create and manage AI dialer campaigns
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Play, Pause, Trash2, Edit, BarChart3, Users, Phone } from 'lucide-react';
import { campaignsAPI } from '../services/api';
import toast from 'react-hot-toast';

export default function CampaignPage() {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);

  const [newCampaign, setNewCampaign] = useState({
    name: '',
    description: '',
    aiScript: '',
    skipVoicemail: true,
    callsPerHour: 30,
    startTime: '',
    endTime: '',
  });

  useEffect(() => {
    loadCampaigns();
  }, []);

  const loadCampaigns = async () => {
    try {
      const response = await campaignsAPI.getCampaigns();
      if (response.data.success) {
        setCampaigns(response.data.data.campaigns);
      }
    } catch (error) {
      console.error('Failed to load campaigns:', error);
    } finally {
      setLoading(false);
    }
  };

  const createCampaign = async () => {
    try {
      const response = await campaignsAPI.createCampaign(newCampaign);
      if (response.data.success) {
        toast.success('Campaign created successfully!');
        setShowCreateModal(false);
        loadCampaigns();
        setNewCampaign({
          name: '',
          description: '',
          aiScript: '',
          skipVoicemail: true,
          callsPerHour: 30,
          startTime: '',
          endTime: '',
        });
      }
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create campaign');
    }
  };

  const startCampaign = async (id) => {
    try {
      await campaignsAPI.startCampaign(id);
      toast.success('Campaign started!');
      loadCampaigns();
    } catch (error) {
      toast.error('Failed to start campaign');
    }
  };

  const pauseCampaign = async (id) => {
    try {
      await campaignsAPI.pauseCampaign(id);
      toast.success('Campaign paused');
      loadCampaigns();
    } catch (error) {
      toast.error('Failed to pause campaign');
    }
  };

  const deleteCampaign = async (id) => {
    if (!confirm('Are you sure you want to delete this campaign?')) return;

    try {
      await campaignsAPI.deleteCampaign(id);
      toast.success('Campaign deleted');
      loadCampaigns();
    } catch (error) {
      toast.error('Failed to delete campaign');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ACTIVE': return 'text-green-400 bg-green-400/20';
      case 'PAUSED': return 'text-yellow-400 bg-yellow-400/20';
      case 'COMPLETED': return 'text-blue-400 bg-blue-400/20';
      case 'DRAFT': return 'text-gray-400 bg-gray-400/20';
      default: return 'text-gray-400 bg-gray-400/20';
    }
  };

  return (
    <div className="min-h-screen bg-dark-primary">
      {/* Header */}
      <div className="bg-dark-secondary border-b border-gray-700 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/dashboard')}
              className="p-2 hover:bg-dark-elevated rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-400" />
            </button>
            <div>
              <h1 className="text-2xl font-display font-bold bg-gradient-primary bg-clip-text text-transparent">
                Campaign Management
              </h1>
              <p className="text-sm text-gray-400">Create and manage AI dialer campaigns</p>
            </div>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 bg-gradient-primary rounded-lg text-white font-medium flex items-center gap-2 shadow-glow hover:shadow-neon-blue transition-all"
          >
            <Plus className="w-5 h-5" />
            New Campaign
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="spinner"></div>
          </div>
        ) : campaigns.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {campaigns.map((campaign) => (
              <div key={campaign.id} className="glass-card p-6 hover:border-primary-500 transition-all">
                {/* Campaign Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-xl font-semibold text-white mb-1">{campaign.name}</h3>
                    <p className="text-sm text-gray-400 line-clamp-2">{campaign.description}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(campaign.status)}`}>
                    {campaign.status}
                  </span>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 mb-4 pb-4 border-b border-gray-700">
                  <div>
                    <div className="flex items-center gap-1 text-gray-400 text-xs mb-1">
                      <Users className="w-3 h-3" />
                      Leads
                    </div>
                    <p className="text-white font-semibold">{campaign.totalLeads || 0}</p>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-gray-400 text-xs mb-1">
                      <Phone className="w-3 h-3" />
                      Called
                    </div>
                    <p className="text-white font-semibold">{campaign.calledLeads || 0}</p>
                  </div>
                  <div>
                    <div className="flex items-center gap-1 text-gray-400 text-xs mb-1">
                      <BarChart3 className="w-3 h-3" />
                      Success
                    </div>
                    <p className="text-white font-semibold">
                      {campaign.totalLeads ? Math.round((campaign.successfulCalls / campaign.totalLeads) * 100) : 0}%
                    </p>
                  </div>
                </div>

                {/* AI Script Preview */}
                <div className="mb-4">
                  <p className="text-xs text-gray-400 mb-2">AI Script:</p>
                  <p className="text-sm text-gray-300 line-clamp-2 bg-dark-elevated p-2 rounded">
                    {campaign.aiScript || 'No script set'}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  {campaign.status === 'DRAFT' || campaign.status === 'PAUSED' ? (
                    <button
                      onClick={() => startCampaign(campaign.id)}
                      className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-500 rounded-lg text-white text-sm font-medium flex items-center justify-center gap-1 transition-colors"
                    >
                      <Play className="w-4 h-4" />
                      Start
                    </button>
                  ) : campaign.status === 'ACTIVE' ? (
                    <button
                      onClick={() => pauseCampaign(campaign.id)}
                      className="flex-1 px-3 py-2 bg-yellow-600 hover:bg-yellow-500 rounded-lg text-white text-sm font-medium flex items-center justify-center gap-1 transition-colors"
                    >
                      <Pause className="w-4 h-4" />
                      Pause
                    </button>
                  ) : null}

                  <button
                    onClick={() => setSelectedCampaign(campaign)}
                    className="px-3 py-2 bg-dark-elevated hover:bg-dark-card rounded-lg text-white text-sm transition-colors"
                  >
                    <Edit className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => deleteCampaign(campaign.id)}
                    className="px-3 py-2 bg-red-600/20 hover:bg-red-600/30 rounded-lg text-red-400 text-sm transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-primary/20 flex items-center justify-center">
              <BarChart3 className="w-10 h-10 text-primary-500" />
            </div>
            <h3 className="text-2xl font-semibold text-white mb-2">No Campaigns Yet</h3>
            <p className="text-gray-400 mb-6">Create your first AI dialer campaign to get started</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-6 py-3 bg-gradient-primary rounded-lg text-white font-medium shadow-glow hover:shadow-neon-blue transition-all"
            >
              Create Campaign
            </button>
          </div>
        )}
      </div>

      {/* Create Campaign Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="glass-card p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-display font-bold text-white mb-6">Create New Campaign</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Campaign Name</label>
                <input
                  type="text"
                  value={newCampaign.name}
                  onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })}
                  placeholder="e.g., Q4 Sales Outreach"
                  className="w-full bg-dark-elevated border border-gray-600 rounded-lg text-white p-3 outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Description</label>
                <textarea
                  value={newCampaign.description}
                  onChange={(e) => setNewCampaign({ ...newCampaign, description: e.target.value })}
                  placeholder="Describe the purpose of this campaign..."
                  className="w-full bg-dark-elevated border border-gray-600 rounded-lg text-white p-3 outline-none focus:border-primary-500 resize-none"
                  rows="3"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">AI Script</label>
                <textarea
                  value={newCampaign.aiScript}
                  onChange={(e) => setNewCampaign({ ...newCampaign, aiScript: e.target.value })}
                  placeholder="Hi, this is calling from [Company]. I wanted to discuss..."
                  className="w-full bg-dark-elevated border border-gray-600 rounded-lg text-white p-3 outline-none focus:border-primary-500 resize-none"
                  rows="5"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Calls Per Hour</label>
                  <input
                    type="number"
                    value={newCampaign.callsPerHour}
                    onChange={(e) => setNewCampaign({ ...newCampaign, callsPerHour: parseInt(e.target.value) })}
                    min="1"
                    max="100"
                    className="w-full bg-dark-elevated border border-gray-600 rounded-lg text-white p-3 outline-none focus:border-primary-500"
                  />
                </div>

                <div className="flex items-center">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newCampaign.skipVoicemail}
                      onChange={(e) => setNewCampaign({ ...newCampaign, skipVoicemail: e.target.checked })}
                      className="w-5 h-5 rounded border-gray-600"
                    />
                    <span className="text-sm text-gray-300">Skip Voicemail</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 px-4 py-3 bg-gray-600 hover:bg-gray-500 rounded-lg text-white font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={createCampaign}
                disabled={!newCampaign.name || !newCampaign.aiScript}
                className="flex-1 px-4 py-3 bg-gradient-primary rounded-lg text-white font-medium shadow-glow hover:shadow-neon-blue transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Create Campaign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
