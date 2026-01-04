/**
 * CalifyUltimate - Authentication Context
 * Manages user authentication state
 */

import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Load user on mount
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      loadUser();
    } else {
      setLoading(false);
    }
  }, []);

  // Load current user
  const loadUser = async () => {
    try {
      const response = await authAPI.me();
      if (response.data.success) {
        setUser(response.data.data.user);
        setOrganization(response.data.data.organization);
        setSubscription(response.data.data.organization?.subscription);
        setIsAuthenticated(true);
      }
    } catch (error) {
      console.error('Load user error:', error);
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  };

  // Register
  const register = async (formData) => {
    try {
      const response = await authAPI.register(formData);
      if (response.data.success) {
        const { token, refreshToken, user, organization, subscription } = response.data.data;

        // Save tokens
        localStorage.setItem('token', token);
        localStorage.setItem('refreshToken', refreshToken);

        // Update state
        setUser(user);
        setOrganization(organization);
        setSubscription(subscription);
        setIsAuthenticated(true);

        return { success: true };
      }
      // Handle case where success is false but no error thrown
      return {
        success: false,
        error: response.data?.error || response.data?.message || 'Registration failed',
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || error.response?.data?.message || 'Registration failed',
      };
    }
  };

  // Login
  const login = async (email, password) => {
    try {
      const response = await authAPI.login(email, password);
      if (response.data.success) {
        const { token, refreshToken, user, organization, subscription } = response.data.data;

        // Save tokens
        localStorage.setItem('token', token);
        localStorage.setItem('refreshToken', refreshToken);

        // Update state
        setUser(user);
        setOrganization(organization);
        setSubscription(subscription);
        setIsAuthenticated(true);

        return { success: true };
      }
      // Handle case where success is false but no error thrown
      return {
        success: false,
        error: response.data?.error || response.data?.message || 'Login failed',
      };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.error || error.response?.data?.message || 'Login failed',
      };
    }
  };

  // Logout
  const logout = async () => {
    try {
      await authAPI.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      // Clear state
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      setUser(null);
      setOrganization(null);
      setSubscription(null);
      setIsAuthenticated(false);
    }
  };

  const value = {
    user,
    organization,
    subscription,
    loading,
    isAuthenticated,
    register,
    login,
    logout,
    loadUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

export default AuthContext;
