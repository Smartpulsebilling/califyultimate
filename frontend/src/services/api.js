/**
 * CalifyUltimate - API Service
 * Centralized axios instance for all API calls
 */

import axios from 'axios';

// Get API URL from environment
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 seconds
});

// Request interceptor - Add auth token to all requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors globally
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // If 401 and not already retried, try to refresh token
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const response = await axios.post(`${API_URL}/auth/refresh`, {
            refreshToken,
          });

          if (response.data.success) {
            const { token } = response.data.data;
            localStorage.setItem('token', token);
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          }
        }
      } catch (refreshError) {
        // Refresh failed, logout user
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// ============================================
// AUTH ENDPOINTS
// ============================================

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  refresh: (refreshToken) => api.post('/auth/refresh', { refreshToken }),
};

// ============================================
// ORGANIZATION ENDPOINTS
// ============================================

export const orgAPI = {
  getDashboard: () => api.get('/organizations/dashboard'),
  getSettings: () => api.get('/organizations/settings'),
  updateSettings: (data) => api.put('/organizations/settings', data),
  getUsers: () => api.get('/organizations/users'),
  addUser: (data) => api.post('/organizations/users', data),
  removeUser: (userId) => api.delete(`/organizations/users/${userId}`),
};

// ============================================
// SESSIONS (CALLS) ENDPOINTS
// ============================================

export const sessionsAPI = {
  startManualCall: (data) => api.post('/sessions/manual', data),
  startAICall: (data) => api.post('/sessions/ai', data),
  getSessions: (params) => api.get('/sessions', { params }),
  getSession: (id) => api.get(`/sessions/${id}`),
  updateSession: (id, data) => api.put(`/sessions/${id}`, data),
  endSession: (id, data) => api.post(`/sessions/${id}/end`, data),
  deleteSession: (id) => api.delete(`/sessions/${id}`),
  getAnalytics: (params) => api.get('/sessions/analytics/summary', { params }),
};

// ============================================
// PHONE NUMBERS ENDPOINTS
// ============================================

export const numbersAPI = {
  // Existing endpoints
  getNumbers: () => api.get('/numbers'),
  searchNumbers: (params) => api.get('/numbers/search', { params }),
  purchaseNumber: (data) => api.post('/numbers/purchase', data),
  assignNumber: (id, userId) => api.post(`/numbers/${id}/assign`, { userId }),
  releaseNumber: (id) => api.delete(`/numbers/${id}`),
  getNumber: (id) => api.get(`/numbers/${id}`),

  // Marketplace endpoints
  getMarketplace: (params) => api.get('/numbers/marketplace', { params }),
  purchaseWithSubscription: (data) => api.post('/numbers/purchase-with-subscription', data),
  cancelSubscription: (id, data) => api.post(`/numbers/${id}/cancel-subscription`, data),
  getMySubscriptions: () => api.get('/numbers/my-subscriptions'),
};

// ============================================
// CAMPAIGNS ENDPOINTS
// ============================================

export const campaignsAPI = {
  getCampaigns: (params) => api.get('/campaigns', { params }),
  getCampaign: (id) => api.get(`/campaigns/${id}`),
  createCampaign: (data) => api.post('/campaigns', data),
  updateCampaign: (id, data) => api.put(`/campaigns/${id}`, data),
  addLeads: (id, leadIds) => api.post(`/campaigns/${id}/leads`, { leadIds }),
  startCampaign: (id) => api.post(`/campaigns/${id}/start`),
  pauseCampaign: (id) => api.post(`/campaigns/${id}/pause`),
  getAnalytics: (id) => api.get(`/campaigns/${id}/analytics`),
  deleteCampaign: (id) => api.delete(`/campaigns/${id}`),
};

// ============================================
// BILLING ENDPOINTS
// ============================================

export const billingAPI = {
  getPlans: () => api.get('/billing/plans'),
  subscribe: (data) => api.post('/billing/subscribe', data),
  addPaymentMethod: (data) => api.post('/billing/payment-method', data),
  getInvoices: (params) => api.get('/billing/invoices', { params }),
  cancelSubscription: () => api.post('/billing/cancel'),
};

// ============================================
// USERS ENDPOINTS
// ============================================

export const usersAPI = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (data) => api.put('/users/profile', data),
  changePassword: (data) => api.post('/users/change-password', data),
  getPermissions: () => api.get('/users/permissions'),
};

// ============================================
// VOICE/TWILIO ENDPOINTS
// ============================================

export const voiceAPI = {
  getToken: () => api.get('/voice/token'),
  connect: (data) => api.post('/voice/connect', data),
};

// ============================================
// CONTACTS ENDPOINTS
// ============================================

export const contactsAPI = {
  getAll: (params) => api.get('/contacts', { params }),
  getById: (id) => api.get(`/contacts/${id}`),
  create: (data) => api.post('/contacts', data),
  update: (id, data) => api.put(`/contacts/${id}`, data),
  delete: (id) => api.delete(`/contacts/${id}`),
  search: (query) => api.get('/contacts/search', { params: { q: query } }),
  toggleFavorite: (id) => api.post(`/contacts/${id}/favorite`),
};

// ============================================
// CONVERSATIONS ENDPOINTS
// ============================================

export const conversationsAPI = {
  getAll: (params) => api.get('/conversations', { params }),
  getById: (id) => api.get(`/conversations/${id}`),
  create: (contactId) => api.post('/conversations', { contactId }),
  markAsRead: (id) => api.put(`/conversations/${id}/read`),
  archive: (id) => api.delete(`/conversations/${id}`),
  search: (query) => api.get('/conversations/search', { params: { q: query } }),
};

// ============================================
// MESSAGES ENDPOINTS
// ============================================

export const messagesAPI = {
  send: (data) => api.post('/messages/send', data),
  getByConversation: (conversationId, params) =>
    api.get('/messages', { params: { conversationId, ...params } }),
  getById: (id) => api.get(`/messages/${id}`),
  markAsRead: (id) => api.patch(`/messages/${id}/read`),
  delete: (id) => api.delete(`/messages/${id}`),
  getNew: (params) => api.get('/messages/new', { params }),
};

// ============================================
// SUPERADMIN ENDPOINTS
// ============================================

export const superadminAPI = {
  getDashboard: () => api.get('/superadmin/dashboard'),
  getOrganizations: (params) => api.get('/superadmin/organizations', { params }),
  getOrganization: (id) => api.get(`/superadmin/organizations/${id}`),
  suspendOrganization: (id, reason) =>
    api.post(`/superadmin/organizations/${id}/suspend`, { reason }),
  reactivateOrganization: (id) =>
    api.post(`/superadmin/organizations/${id}/reactivate`),
  getAnalytics: (params) => api.get('/superadmin/analytics', { params }),
  getRevenue: (params) => api.get('/superadmin/revenue', { params }),
  getHealth: () => api.get('/superadmin/health'),
};

// Export default axios instance for custom requests
export default api;
