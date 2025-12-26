/**
 * Billing Page
 * Subscription management, payment methods, and invoices
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { billingAPI } from '../services/api';
import {
  CreditCard,
  FileText,
  CheckCircle,
  Clock,
  AlertCircle,
  Phone,
  Settings,
  LogOut,
  Users,
  PhoneCall,
  Zap,
  Download,
  ArrowRight,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function BillingPage() {
  const { user, organization, subscription, logout } = useAuth();
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    loadBillingData();
  }, []);

  const loadBillingData = async () => {
    try {
      const invoicesRes = await billingAPI.getInvoices();

      if (invoicesRes.data.success) {
        // API returns { success: true, data: { invoices: [], pagination: {} } }
        setInvoices(invoicesRes.data.data?.invoices || []);
      }
    } catch (error) {
      console.error('Failed to load billing data:', error);
      toast.error('Failed to load billing information');
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async (planId) => {
    try {
      const response = await billingAPI.subscribe({ plan: planId });
      if (response.data.success) {
        toast.success('Subscription updated successfully');
        loadBillingData();
      }
    } catch (error) {
      console.error('Failed to upgrade plan:', error);
      toast.error(error.response?.data?.error || 'Failed to change plan');
    }
  };

  const handleCancelSubscription = async () => {
    if (!confirm('Are you sure you want to cancel your subscription? You will lose access to premium features.')) return;

    try {
      const response = await billingAPI.cancelSubscription();
      if (response.data.success) {
        toast.success('Subscription cancelled');
        loadBillingData();
      }
    } catch (error) {
      console.error('Failed to cancel subscription:', error);
      toast.error(error.response?.data?.error || 'Failed to cancel subscription');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getPlanIcon = (planName) => {
    switch (planName) {
      case 'FREE': return Users;
      case 'STARTER': return PhoneCall;
      case 'PROFESSIONAL': return Zap;
      case 'ENTERPRISE': return CreditCard;
      default: return Users;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ACTIVE': return { color: 'bg-green-500/20 text-green-400', icon: CheckCircle };
      case 'TRIALING': return { color: 'bg-blue-500/20 text-blue-400', icon: Clock };
      case 'PAST_DUE': return { color: 'bg-yellow-500/20 text-yellow-400', icon: AlertCircle };
      case 'CANCELLED': return { color: 'bg-red-500/20 text-red-400', icon: AlertCircle };
      default: return { color: 'bg-gray-500/20 text-gray-400', icon: Clock };
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-primary flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400 font-display">Loading Billing...</p>
        </div>
      </div>
    );
  }

  const statusBadge = getStatusBadge(subscription?.status);
  const StatusIcon = statusBadge.icon;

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
        <div className="mb-8">
          <h1 className="text-3xl font-display font-bold mb-2">Billing & Subscription</h1>
          <p className="text-gray-400">Manage your subscription, payment methods, and view invoices</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-8 border-b border-gray-700 pb-4">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-lg transition-all ${activeTab === 'overview' ? 'bg-primary-500/20 text-primary-400' : 'text-gray-400 hover:text-white'}`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('plans')}
            className={`px-4 py-2 rounded-lg transition-all ${activeTab === 'plans' ? 'bg-primary-500/20 text-primary-400' : 'text-gray-400 hover:text-white'}`}
          >
            Plans
          </button>
          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-4 py-2 rounded-lg transition-all ${activeTab === 'invoices' ? 'bg-primary-500/20 text-primary-400' : 'text-gray-400 hover:text-white'}`}
          >
            Invoices
          </button>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Current Plan Card */}
            <div className="bg-gradient-primary rounded-xl p-8 shadow-glow">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <h2 className="text-2xl font-display font-bold">{subscription?.plan || 'FREE'} Plan</h2>
                    <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${statusBadge.color}`}>
                      <StatusIcon className="w-3 h-3" />
                      {subscription?.status || 'ACTIVE'}
                    </span>
                  </div>
                  <p className="text-white/80">
                    {subscription?.currentPeriodEnd
                      ? `Renews on ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
                      : 'No active subscription'}
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('plans')}
                  className="flex items-center gap-2 px-6 py-3 bg-white/20 backdrop-blur-sm rounded-lg hover:bg-white/30 transition-all"
                >
                  Upgrade Plan
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Usage Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-primary-500/20 rounded-lg flex items-center justify-center">
                    <Clock className="w-6 h-6 text-primary-400" />
                  </div>
                </div>
                <h3 className="text-2xl font-bold mb-1">
                  {subscription?.usedCallMinutes || 0} / {subscription?.maxCallMinutes || 100}
                </h3>
                <p className="text-sm text-gray-400">Call Minutes Used</p>
                <div className="mt-4 h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-primary rounded-full"
                    style={{ width: `${Math.min(((subscription?.usedCallMinutes || 0) / (subscription?.maxCallMinutes || 100)) * 100, 100)}%` }}
                  />
                </div>
              </div>

              <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
                    <Zap className="w-6 h-6 text-purple-400" />
                  </div>
                </div>
                <h3 className="text-2xl font-bold mb-1">
                  {subscription?.usedAICalls || 0} / {subscription?.maxAICalls || 50}
                </h3>
                <p className="text-sm text-gray-400">AI Calls Used</p>
                <div className="mt-4 h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-500 rounded-full"
                    style={{ width: `${Math.min(((subscription?.usedAICalls || 0) / (subscription?.maxAICalls || 50)) * 100, 100)}%` }}
                  />
                </div>
              </div>

              <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center">
                    <PhoneCall className="w-6 h-6 text-green-400" />
                  </div>
                </div>
                <h3 className="text-2xl font-bold mb-1">
                  {subscription?.usedPhoneNumbers || 0} / {subscription?.maxPhoneNumbers || 1}
                </h3>
                <p className="text-sm text-gray-400">Phone Numbers</p>
                <div className="mt-4 h-2 bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-green-500 rounded-full"
                    style={{ width: `${Math.min(((subscription?.usedPhoneNumbers || 0) / (subscription?.maxPhoneNumbers || 1)) * 100, 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Cancel Subscription */}
            {subscription?.status === 'ACTIVE' && (
              <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
                <h3 className="text-lg font-semibold mb-2">Cancel Subscription</h3>
                <p className="text-gray-400 mb-4">
                  If you cancel, you will retain access until the end of your billing period.
                </p>
                <button
                  onClick={handleCancelSubscription}
                  className="px-6 py-3 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-all"
                >
                  Cancel Subscription
                </button>
              </div>
            )}
          </div>
        )}

        {/* Plans Tab */}
        {activeTab === 'plans' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                name: 'FREE',
                price: 0,
                features: ['1 User', '1 Phone Number', '100 Call Minutes', '50 AI Calls'],
              },
              {
                name: 'STARTER',
                price: 29,
                features: ['5 Users', '2 Phone Numbers', '1,000 Call Minutes', '500 AI Calls'],
                popular: false,
              },
              {
                name: 'PROFESSIONAL',
                price: 99,
                features: ['20 Users', '10 Phone Numbers', '5,000 Call Minutes', '2,000 AI Calls'],
                popular: true,
              },
              {
                name: 'ENTERPRISE',
                price: 299,
                features: ['Unlimited Users', 'Unlimited Numbers', 'Unlimited Minutes', 'Unlimited AI Calls'],
              },
            ].map((plan) => {
              const PlanIcon = getPlanIcon(plan.name);
              const isCurrentPlan = subscription?.plan === plan.name;

              return (
                <div
                  key={plan.name}
                  className={`bg-dark-card/60 backdrop-blur-sm border rounded-xl p-6 relative ${
                    plan.popular ? 'border-primary-500 shadow-glow' : 'border-gray-700'
                  } ${isCurrentPlan ? 'ring-2 ring-green-500' : ''}`}
                >
                  {plan.popular && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-gradient-primary rounded-full text-xs font-semibold">
                      Most Popular
                    </div>
                  )}
                  {isCurrentPlan && (
                    <div className="absolute -top-3 right-4 px-4 py-1 bg-green-500/20 text-green-400 rounded-full text-xs font-semibold">
                      Current Plan
                    </div>
                  )}

                  <div className="w-12 h-12 bg-primary-500/20 rounded-lg flex items-center justify-center mb-4">
                    <PlanIcon className="w-6 h-6 text-primary-400" />
                  </div>

                  <h3 className="text-xl font-display font-bold mb-2">{plan.name}</h3>
                  <div className="mb-6">
                    <span className="text-3xl font-bold">${plan.price}</span>
                    <span className="text-gray-400">/month</span>
                  </div>

                  <ul className="space-y-3 mb-6">
                    {plan.features.map((feature, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm">
                        <CheckCircle className="w-4 h-4 text-green-400" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => !isCurrentPlan && handleUpgrade(plan.name)}
                    disabled={isCurrentPlan}
                    className={`w-full py-3 rounded-lg font-semibold transition-all ${
                      isCurrentPlan
                        ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                        : plan.popular
                        ? 'bg-gradient-primary text-white hover:opacity-90'
                        : 'bg-dark-elevated text-white hover:bg-gray-700'
                    }`}
                  >
                    {isCurrentPlan ? 'Current Plan' : 'Select Plan'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Invoices Tab */}
        {activeTab === 'invoices' && (
          <div className="bg-dark-card/60 backdrop-blur-sm border border-gray-700 rounded-xl overflow-hidden">
            <table className="w-full">
              <thead className="bg-dark-elevated border-b border-gray-700">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Invoice</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-700">
                {invoices.length > 0 ? (
                  invoices.map((invoice) => (
                    <tr key={invoice.id} className="hover:bg-dark-elevated/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-gray-700 rounded-lg flex items-center justify-center">
                            <FileText className="w-5 h-5 text-gray-400" />
                          </div>
                          <span className="font-medium text-white">{invoice.invoiceNumber || `INV-${invoice.id.slice(0, 8)}`}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-400">
                        {new Date(invoice.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 font-medium">
                        ${parseFloat(invoice.amount || 0).toFixed(2)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          invoice.status === 'SUCCEEDED' ? 'bg-green-500/20 text-green-400' :
                          invoice.status === 'PENDING' ? 'bg-yellow-500/20 text-yellow-400' :
                          'bg-red-500/20 text-red-400'
                        }`}>
                          {invoice.status === 'SUCCEEDED' ? 'PAID' : invoice.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end">
                          <button className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white transition-all">
                            <Download className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                      <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      No invoices yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
