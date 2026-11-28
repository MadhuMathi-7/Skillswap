import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiRequest } from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('skillswap_token') || null);
  const [user, setUser] = useState(null);
  const [balance, setBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  // Load user data on startup if token is available
  useEffect(() => {
    const initAuth = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const res = await apiRequest('/auth/me');
        setUser(res.user);
        setBalance(res.balance ?? 0);
      } catch (err) {
        console.error('Failed to load authenticated user:', err);
        // Token invalid or expired
        localStorage.removeItem('skillswap_token');
        setToken(null);
        setUser(null);
        setBalance(0);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, [token]);

  const login = async (email, password) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    localStorage.setItem('skillswap_token', res.token);
    setToken(res.token);
    setUser(res.user);
    // Fetch fresh balance
    try {
      const meRes = await apiRequest('/auth/me', {
        headers: { Authorization: `Bearer ${res.token}` },
      });
      setBalance(meRes.balance ?? 0);
    } catch {
      setBalance(0);
    }
    return res;
  };

  const register = async (name, email, password, bio) => {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name, email, password, bio },
    });
    localStorage.setItem('skillswap_token', res.token);
    setToken(res.token);
    setUser(res.user);
    // New users start with 2 hours from signup ledger entry
    try {
      const meRes = await apiRequest('/auth/me', {
        headers: { Authorization: `Bearer ${res.token}` },
      });
      setBalance(meRes.balance ?? 2);
    } catch {
      setBalance(2);
    }
    return res;
  };

  const logout = () => {
    localStorage.removeItem('skillswap_token');
    setToken(null);
    setUser(null);
    setBalance(0);
  };

  const refreshMe = async () => {
    if (!token) return;
    try {
      const res = await apiRequest('/auth/me');
      setUser(res.user);
      setBalance(res.balance ?? 0);
    } catch (err) {
      console.error('Failed to refresh user:', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        balance,
        loading,
        login,
        register,
        logout,
        refreshMe,
        isAuthenticated: !!token && !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
