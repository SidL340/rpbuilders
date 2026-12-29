import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('rp_user')); }
    catch { return null; }
  });
  const [loading, setLoading] = useState(false);

  const login = async (username, password) => {
    setLoading(true);
    try {
      const cleanUser = String(username || '').trim();
      const cleanPass = String(password || '').trim();
      const { data } = await authAPI.login({ username: cleanUser, password: cleanPass });
      if (data.success && data.requires_2fa && data.data?.temp_token) {
        return { success: true, requires_2fa: true, temp_token: data.data.temp_token, message: data.message };
      }
      if (data.success && data.data?.token) {
        localStorage.setItem('rp_token', data.data.token);
        localStorage.setItem('rp_user', JSON.stringify(data.data.user));
        setUser(data.data.user);
        return { success: true, user: data.data.user };
      }
      return { success: false, message: data.message || 'Login failed' };
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Invalid username or password';
      return { success: false, message: msg };
    } finally {
      setLoading(false);
    }
  };

  const verify2fa = async (tempToken, code) => {
    setLoading(true);
    try {
      const { data } = await authAPI.verify2faLogin({ temp_token: tempToken, code: String(code || '').trim() });
      if (data.success && data.data?.token) {
        localStorage.setItem('rp_token', data.data.token);
        localStorage.setItem('rp_user', JSON.stringify(data.data.user));
        setUser(data.data.user);
        return {
          success: true,
          user: data.data.user,
          used_recovery_code: data.data.used_recovery_code,
          recovery_codes_remaining: data.data.recovery_codes_remaining,
        };
      }
      return { success: false, message: data.message || 'Verification failed' };
    } catch (err) {
      return { success: false, message: err?.response?.data?.message || 'Invalid verification code' };
    } finally {
      setLoading(false);
    }
  };

  const updateUser = (patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem('rp_user', JSON.stringify(next));
      return next;
    });
  };

  const logout = async () => {
    await authAPI.logout().catch(() => {});
    localStorage.removeItem('rp_token');
    localStorage.removeItem('rp_user');
    setUser(null);
  };

  const hasRole = (...roles) => {
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    return roles.includes(user.role);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, verify2fa, updateUser, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
