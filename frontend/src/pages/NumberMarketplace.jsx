/**
 * CalifyUltimate - Number Marketplace
 * Browse, purchase, and manage phone numbers with monthly subscriptions
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { numbersAPI, billingAPI } from '../services/api';
import {
  Phone,
  Search,
  Filter,
  ShoppingCart,
  CreditCard,
  Check,
  X,
  MapPin,
  Globe,
  Loader2,
  PhoneCall,
  MessageSquare,
  AlertCircle,
  ChevronLeft,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';

// Number type pricing display
const NUMBER_TYPES = [
  { id: 'local', label: 'Local', price: 2.00, description: 'Standard local numbers' },
  { id: 'toll-free', label: 'Toll-Free', price: 5.00, description: '800, 888, 877 numbers' },
  { id: 'mobile', label: 'Mobile', price: 3.00, description: 'Mobile/cell numbers' },
];

export default function NumberMarketplace() {
  const { user, organization } = useAuth();
  const navigate = useNavigate();

  // Check if user can purchase numbers (ORG_ADMIN or SUPERADMIN only)
  const canPurchase = user?.role === 'ORG_ADMIN' || user?.role === 'SUPERADMIN';

  // State
  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'my-numbers'
  const [numbers, setNumbers] = useState([]);
  const [mySubscriptions, setMySubscriptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState(null);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);

  // Search filters
  const [filters, setFilters] = useState({
    country: 'US',
    areaCode: '',
    type: 'local',
    contains: '',
  });

  useEffect(() => {
    if (activeTab === 'browse') {
      searchNumbers();
    } else {
      loadMySubscriptions();
    }
  }, [activeTab]);

  const searchNumbers = async () => {
    setLoading(true);
    try {
      const response = await numbersAPI.getMarketplace({
        country: filters.country,
        areaCode: filters.areaCode || undefined,
        type: filters.type,
        contains: filters.contains || undefined,
        limit: 20,
      });
      if (response.data.success) {
        setNumbers(response.data?.data?.numbers ?? []);
      }
    } catch (error) {
      console.error('Search error:', error);
      toast.error('Failed to search numbers');
      setNumbers([]);
    } finally {
      setLoading(false);
    }
  };

  const loadMySubscriptions = async () => {
    setLoading(true);
    try {
      const response = await numbersAPI.getMySubscriptions();
      if (response.data.success) {
        setMySubscriptions(response.data?.data?.subscriptions ?? []);
      }
    } catch (error) {
      console.error('Load subscriptions error:', error);
      toast.error('Failed to load subscriptions');
      setMySubscriptions([]);
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async () => {
    if (!selectedNumber) return;

    setPurchasing(true);
    try {
      const response = await numbersAPI.purchaseWithSubscription({
        phoneNumber: selectedNumber.phoneNumber,
        type: selectedNumber.type,
      });

      if (response.data.success) {
        toast.success('Phone number purchased successfully!');
        setShowPurchaseModal(false);
        setSelectedNumber(null);
        // Switch to My Numbers tab
        setActiveTab('my-numbers');
        loadMySubscriptions();
      }
    } catch (error) {
      console.error('Purchase error:', error);
      toast.error(error.response?.data?.error || 'Failed to purchase number');
    } finally {
      setPurchasing(false);
    }
  };

  const handleCancelSubscription = async (subscriptionId, numberId) => {
    if (!confirm('Are you sure you want to cancel this subscription? The number will be released.')) {
      return;
    }

    try {
      const response = await numbersAPI.cancelSubscription(numberId, {
        releaseImmediately: true,
      });

      if (response.data.success) {
        toast.success('Subscription cancelled');
        loadMySubscriptions();
      }
    } catch (error) {
      console.error('Cancel error:', error);
      toast.error('Failed to cancel subscription');
    }
  };

  const formatPhoneNumber = (number) => {
    if (!number) return '';
    // Remove spaces before formatting
    const cleaned = number.replace(/\s/g, '');
    // Format US numbers
    if (cleaned.startsWith('+1') && cleaned.length === 12) {
      return `${cleaned.slice(0, 2)} (${cleaned.slice(2, 5)}) ${cleaned.slice(5, 8)}-${cleaned.slice(8)}`;
    }
    return number;
  };

  return (
    <div className="min-h-screen bg-dark-primary text-white">
      {/* Header */}
      <div className="bg-dark-card border-b border-gray-800">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigate('/dashboard')}
                className="p-2 hover:bg-dark-elevated rounded-lg transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-xl font-display font-bold">Phone Number Marketplace</h1>
                  <p className="text-sm text-gray-400">Browse and purchase phone numbers</p>
                </div>
              </div>
            </div>

            {/* Tab Switcher */}
            <div className="flex items-center bg-dark-elevated rounded-lg p-1">
              <button
                onClick={() => setActiveTab('browse')}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  activeTab === 'browse'
                    ? 'bg-primary-500 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                Browse Numbers
              </button>
              <button
                onClick={() => setActiveTab('my-numbers')}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  activeTab === 'my-numbers'
                    ? 'bg-primary-500 text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                My Numbers ({mySubscriptions.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        {/* Permission Warning for non-admins */}
        {!canPurchase && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 mb-6 flex items-center space-x-3">
            <AlertCircle className="w-5 h-5 text-yellow-400 flex-shrink-0" />
            <p className="text-yellow-400 text-sm">
              Only organization administrators can purchase phone numbers. Contact your admin if you need a new number.
            </p>
          </div>
        )}

        {activeTab === 'browse' ? (
          <>
            {/* Search Filters */}
            <div className="bg-dark-card border border-gray-800 rounded-xl p-6 mb-6">
              <div className="flex items-center space-x-2 mb-4">
                <Filter className="w-5 h-5 text-primary-400" />
                <h2 className="font-display font-semibold">Search Filters</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* Country */}
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Country</label>
                  <select
                    value={filters.country}
                    onChange={(e) => setFilters({ ...filters, country: e.target.value })}
                    className="w-full bg-dark-elevated border border-gray-700 rounded-lg px-3 py-2 focus:border-primary-500 focus:outline-none"
                  >
                    <option value="US">United States</option>
                    <option value="CA">Canada</option>
                    <option value="GB">United Kingdom</option>
                  </select>
                </div>

                {/* Area Code */}
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Area Code</label>
                  <input
                    type="text"
                    placeholder="e.g., 212"
                    value={filters.areaCode}
                    onChange={(e) => setFilters({ ...filters, areaCode: e.target.value })}
                    className="w-full bg-dark-elevated border border-gray-700 rounded-lg px-3 py-2 focus:border-primary-500 focus:outline-none"
                    maxLength={3}
                  />
                </div>

                {/* Number Type */}
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Number Type</label>
                  <select
                    value={filters.type}
                    onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                    className="w-full bg-dark-elevated border border-gray-700 rounded-lg px-3 py-2 focus:border-primary-500 focus:outline-none"
                  >
                    {NUMBER_TYPES.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.label} - ${type.price.toFixed(2)}/mo
                      </option>
                    ))}
                  </select>
                </div>

                {/* Contains */}
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Contains</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search pattern..."
                      value={filters.contains}
                      onChange={(e) => setFilters({ ...filters, contains: e.target.value })}
                      className="w-full bg-dark-elevated border border-gray-700 rounded-lg px-3 py-2 focus:border-primary-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  onClick={searchNumbers}
                  disabled={loading}
                  className="flex items-center space-x-2 px-6 py-2 bg-primary-500 hover:bg-primary-600 rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Search className="w-5 h-5" />
                  )}
                  <span>Search</span>
                </button>
              </div>
            </div>

            {/* Pricing Info */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {NUMBER_TYPES.map((type) => (
                <div
                  key={type.id}
                  className={`bg-dark-card border rounded-xl p-4 cursor-pointer transition-all ${
                    filters.type === type.id
                      ? 'border-primary-500 shadow-glow'
                      : 'border-gray-800 hover:border-gray-700'
                  }`}
                  onClick={() => setFilters({ ...filters, type: type.id })}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-display font-semibold">{type.label}</span>
                    <span className="text-xl font-bold text-primary-400">
                      ${type.price.toFixed(2)}
                      <span className="text-sm text-gray-400">/mo</span>
                    </span>
                  </div>
                  <p className="text-sm text-gray-400">{type.description}</p>
                </div>
              ))}
            </div>

            {/* Results */}
            <div className="bg-dark-card border border-gray-800 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-gray-800">
                <h2 className="font-display font-semibold">
                  Available Numbers {numbers.length > 0 && `(${numbers.length})`}
                </h2>
              </div>

              {loading ? (
                <div className="p-12 text-center">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-primary-400" />
                  <p className="text-gray-400">Searching available numbers...</p>
                </div>
              ) : numbers.length === 0 ? (
                <div className="p-12 text-center">
                  <Phone className="w-12 h-12 mx-auto mb-4 text-gray-600" />
                  <p className="text-gray-400">No numbers found. Try adjusting your search filters.</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-800">
                  {numbers.map((number, index) => (
                    <div
                      key={index}
                      className="p-4 hover:bg-dark-elevated transition-colors flex items-center justify-between"
                    >
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-dark-elevated rounded-lg flex items-center justify-center">
                          <Phone className="w-6 h-6 text-primary-400" />
                        </div>
                        <div>
                          <p className="font-mono text-lg font-semibold">
                            {formatPhoneNumber(number.phoneNumber)}
                          </p>
                          <div className="flex items-center space-x-3 text-sm text-gray-400">
                            {number.locality && (
                              <span className="flex items-center space-x-1">
                                <MapPin className="w-3 h-3" />
                                <span>{number.locality}, {number.region}</span>
                              </span>
                            )}
                            {number.capabilities?.voice && (
                              <span className="flex items-center space-x-1 text-green-400">
                                <PhoneCall className="w-3 h-3" />
                                <span>Voice</span>
                              </span>
                            )}
                            {number.capabilities?.sms && (
                              <span className="flex items-center space-x-1 text-blue-400">
                                <MessageSquare className="w-3 h-3" />
                                <span>SMS</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <p className="text-xl font-bold text-primary-400">
                            ${(number.pricing?.monthly || 0).toFixed(2)}
                          </p>
                          <p className="text-xs text-gray-400">per month</p>
                        </div>
                        {canPurchase ? (
                          <button
                            onClick={() => {
                              setSelectedNumber(number);
                              setShowPurchaseModal(true);
                            }}
                            className="flex items-center space-x-2 px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-medium transition-colors"
                          >
                            <ShoppingCart className="w-4 h-4" />
                            <span>Buy</span>
                          </button>
                        ) : (
                          <span className="text-xs text-gray-500 max-w-24 text-center">
                            Admin required
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          /* My Numbers Tab */
          <div className="bg-dark-card border border-gray-800 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-gray-800 flex items-center justify-between">
              <h2 className="font-display font-semibold">
                My Phone Number Subscriptions
              </h2>
              <button
                onClick={loadMySubscriptions}
                className="p-2 hover:bg-dark-elevated rounded-lg transition-colors"
              >
                <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {loading ? (
              <div className="p-12 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-primary-400" />
                <p className="text-gray-400">Loading subscriptions...</p>
              </div>
            ) : mySubscriptions.length === 0 ? (
              <div className="p-12 text-center">
                <Phone className="w-12 h-12 mx-auto mb-4 text-gray-600" />
                <p className="text-gray-400 mb-4">You don't have any phone numbers yet.</p>
                <button
                  onClick={() => setActiveTab('browse')}
                  className="px-4 py-2 bg-primary-500 hover:bg-primary-600 rounded-lg font-medium transition-colors"
                >
                  Browse Numbers
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-800">
                {mySubscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 hover:bg-dark-elevated transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                          sub.status === 'ACTIVE' ? 'bg-green-500/20' :
                          sub.status === 'PAST_DUE' ? 'bg-yellow-500/20' :
                          'bg-red-500/20'
                        }`}>
                          <Phone className={`w-6 h-6 ${
                            sub.status === 'ACTIVE' ? 'text-green-400' :
                            sub.status === 'PAST_DUE' ? 'text-yellow-400' :
                            'text-red-400'
                          }`} />
                        </div>
                        <div>
                          <p className="font-mono text-lg font-semibold">
                            {formatPhoneNumber(sub.phoneNumber?.phoneNumber)}
                          </p>
                          <div className="flex items-center space-x-3 text-sm">
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                              sub.status === 'ACTIVE' ? 'bg-green-500/20 text-green-400' :
                              sub.status === 'PAST_DUE' ? 'bg-yellow-500/20 text-yellow-400' :
                              'bg-red-500/20 text-red-400'
                            }`}>
                              {sub.status}
                            </span>
                            <span className="text-gray-400">
                              {sub.phoneNumber?.type}
                            </span>
                            {sub.currentPeriodEnd && (
                              <span className="text-gray-400">
                                Renews: {new Date(sub.currentPeriodEnd).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center space-x-4">
                        <div className="text-right">
                          <p className="text-xl font-bold">
                            ${parseFloat(sub.monthlyAmount).toFixed(2)}
                          </p>
                          <p className="text-xs text-gray-400">per month</p>
                        </div>
                        {sub.status !== 'CANCELLED' && (
                          <button
                            onClick={() => handleCancelSubscription(sub.id, sub.phoneNumberId)}
                            className="p-2 text-red-400 hover:bg-red-500/20 rounded-lg transition-colors"
                            title="Cancel Subscription"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {sub.status === 'PAST_DUE' && (
                      <div className="mt-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg flex items-center space-x-2">
                        <AlertCircle className="w-5 h-5 text-yellow-400" />
                        <span className="text-sm text-yellow-400">
                          Payment failed. Please update your payment method to avoid suspension.
                        </span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Summary */}
            {mySubscriptions.length > 0 && (
              <div className="p-4 bg-dark-elevated border-t border-gray-800">
                <div className="flex items-center justify-between">
                  <span className="text-gray-400">Monthly Total:</span>
                  <span className="text-2xl font-bold text-primary-400">
                    ${mySubscriptions
                      .filter(s => s.status !== 'CANCELLED')
                      .reduce((sum, s) => sum + parseFloat(s.monthlyAmount), 0)
                      .toFixed(2)}
                    <span className="text-sm text-gray-400">/mo</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Purchase Modal */}
      {showPurchaseModal && selectedNumber && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-card border border-gray-800 rounded-xl max-w-md w-full">
            <div className="p-6 border-b border-gray-800">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-display font-bold">Confirm Purchase</h2>
                <button
                  onClick={() => setShowPurchaseModal(false)}
                  className="p-2 hover:bg-dark-elevated rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6">
              {/* Number Info */}
              <div className="bg-dark-elevated rounded-lg p-4 mb-6">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
                    <Phone className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="font-mono text-xl font-bold">
                      {formatPhoneNumber(selectedNumber.phoneNumber)}
                    </p>
                    <p className="text-sm text-gray-400">
                      {selectedNumber.locality}, {selectedNumber.region}
                    </p>
                  </div>
                </div>
              </div>

              {/* Pricing Breakdown */}
              <div className="space-y-3 mb-6">
                <div className="flex justify-between">
                  <span className="text-gray-400">Number Type</span>
                  <span>{selectedNumber.type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Monthly Price</span>
                  <span className="font-bold text-primary-400">
                    ${(selectedNumber.pricing?.monthly || 0).toFixed(2)}/mo
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Billing</span>
                  <span>Auto-renews monthly</span>
                </div>
              </div>

              {/* Features */}
              <div className="bg-dark-elevated rounded-lg p-4 mb-6">
                <p className="text-sm font-medium mb-2">Includes:</p>
                <div className="space-y-2 text-sm">
                  {selectedNumber.capabilities?.voice && (
                    <div className="flex items-center space-x-2 text-green-400">
                      <Check className="w-4 h-4" />
                      <span>Voice Calls</span>
                    </div>
                  )}
                  {selectedNumber.capabilities?.sms && (
                    <div className="flex items-center space-x-2 text-green-400">
                      <Check className="w-4 h-4" />
                      <span>SMS Messaging</span>
                    </div>
                  )}
                  {selectedNumber.capabilities?.mms && (
                    <div className="flex items-center space-x-2 text-green-400">
                      <Check className="w-4 h-4" />
                      <span>MMS (Picture Messages)</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="flex space-x-3">
                <button
                  onClick={() => setShowPurchaseModal(false)}
                  className="flex-1 px-4 py-3 bg-dark-elevated hover:bg-gray-700 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handlePurchase}
                  disabled={purchasing}
                  className="flex-1 flex items-center justify-center space-x-2 px-4 py-3 bg-green-600 hover:bg-green-700 rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  {purchasing ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <CreditCard className="w-5 h-5" />
                  )}
                  <span>{purchasing ? 'Processing...' : 'Purchase Now'}</span>
                </button>
              </div>

              <p className="text-xs text-gray-500 text-center mt-4">
                You'll be charged ${(selectedNumber.pricing?.monthly || 0).toFixed(2)} immediately
                and on the same day each month.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
