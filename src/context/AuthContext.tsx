import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { UserProfile } from '../types';
import { api } from '../services/api';

export const AUTHOR_EMAIL = 'tonnystark943@gmail.com';

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isAuthor: boolean;
  isImpersonating: boolean;
  isLoading: boolean;
  login: (data: { email: string; password: string; totpCode?: string; recoveryCode?: string }) => Promise<{ requires2FA?: boolean; tempToken?: string; user?: UserProfile }>;
  register: (data: { name: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (updated: Partial<UserProfile>) => void;
  impersonateUser: (targetUserId: string) => Promise<void>;
  exitImpersonation: () => Promise<void>;
  needsOnboarding: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('studypilot_token'));
  const [authorOriginalToken, setAuthorOriginalToken] = useState<string | null>(() => localStorage.getItem('mento_author_orig_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    const storedToken = localStorage.getItem('studypilot_token');
    if (!storedToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const res = await api.get<{ user: UserProfile }>('/auth/me');
      setUser(res.user);
    } catch (err) {
      console.warn('Auth token verification failed:', err);
      localStorage.removeItem('studypilot_token');
      localStorage.removeItem('mento_author_orig_token');
      setAuthorOriginalToken(null);
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (credentials: { email: string; password: string; totpCode?: string; recoveryCode?: string }) => {
    const res = await api.post<{ token?: string; user?: UserProfile; requires2FA?: boolean; message?: string }>('/auth/login', credentials);
    if (res.requires2FA) {
      return { requires2FA: true };
    }
    if (res.token && res.user) {
      localStorage.setItem('studypilot_token', res.token);
      localStorage.removeItem('mento_author_orig_token');
      setAuthorOriginalToken(null);
      setToken(res.token);
      setUser(res.user);
      return { user: res.user };
    }
    throw new Error(res.message || 'Login failed');
  };

  const register = async (data: { name: string; email: string; password: string }) => {
    const res = await api.post<{ token: string; user: UserProfile }>('/auth/register', data);
    localStorage.setItem('studypilot_token', res.token);
    localStorage.removeItem('mento_author_orig_token');
    setAuthorOriginalToken(null);
    setToken(res.token);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      if (token) {
        await api.post('/auth/logout');
      }
    } catch (e) {
      console.warn('Logout error ignored:', e);
    } finally {
      localStorage.removeItem('studypilot_token');
      localStorage.removeItem('mento_author_orig_token');
      setAuthorOriginalToken(null);
      setToken(null);
      setUser(null);
    }
  };

  const updateUser = (updated: Partial<UserProfile>) => {
    if (user) {
      setUser({ ...user, ...updated });
    }
  };

  const impersonateUser = async (targetUserId: string) => {
    // Save current author token if not already saved
    const currentToken = localStorage.getItem('studypilot_token');
    if (currentToken && !authorOriginalToken) {
      localStorage.setItem('mento_author_orig_token', currentToken);
      setAuthorOriginalToken(currentToken);
    }

    const res = await api.post<{ success: boolean; token: string; user: UserProfile }>(`/admin/impersonate/${targetUserId}`);
    if (res.token && res.user) {
      localStorage.setItem('studypilot_token', res.token);
      setToken(res.token);
      setUser(res.user);
    }
  };

  const exitImpersonation = async () => {
    const origToken = localStorage.getItem('mento_author_orig_token');
    if (origToken) {
      localStorage.setItem('studypilot_token', origToken);
      localStorage.removeItem('mento_author_orig_token');
      setAuthorOriginalToken(null);
      setToken(origToken);
      await refreshUser();
    }
  };

  const isAuthor = Boolean(user && user.email && user.email.toLowerCase() === AUTHOR_EMAIL.toLowerCase());
  const isImpersonating = Boolean(authorOriginalToken);
  const needsOnboarding = Boolean(user && !user.academicLevel && !isAuthor);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isAuthor,
        isImpersonating,
        isLoading,
        login,
        register,
        logout,
        refreshUser,
        updateUser,
        impersonateUser,
        exitImpersonation,
        needsOnboarding,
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
