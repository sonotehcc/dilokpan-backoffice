"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// User type ที่รองรับทั้ง Admin และ Partner
export type UserType = 'ADMIN' | 'PARTNER';

export interface User {
  id: number;
  name: string;
  username: string;
  role: string;
  userType: UserType;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string, userType?: UserType) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  loading: boolean;
  isAdmin: () => boolean;
  isPartner: () => boolean;
  // Backward compatibility
  admin: User | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Token key based on user type
const getTokenKey = (userType: UserType): string => {
  return userType === 'ADMIN' ? 'admin_token' : 'partner_token';
};

// Auto-detect token from localStorage
const detectExistingToken = (): { token: string; userType: UserType } | null => {
  const adminToken = localStorage.getItem('admin_token');
  if (adminToken) {
    return { token: adminToken, userType: 'ADMIN' };
  }

  const partnerToken = localStorage.getItem('partner_token');
  if (partnerToken) {
    return { token: partnerToken, userType: 'PARTNER' };
  }

  return null;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing token on mount
    const existingAuth = detectExistingToken();

    if (existingAuth) {
      try {
        const payload = JSON.parse(atob(existingAuth.token.split('.')[1]));
        if (payload.exp * 1000 > Date.now()) {
          setUser({
            id: payload.id,
            name: payload.name,
            username: payload.username,
            role: payload.role,
            userType: payload.userType || existingAuth.userType, // Fallback to detected type
          });
        } else {
          // Token expired
          localStorage.removeItem(getTokenKey(existingAuth.userType));
        }
      } catch (error) {
        console.error('Error parsing token:', error);
        localStorage.removeItem(getTokenKey(existingAuth.userType));
      }
    }
    setLoading(false);
  }, []);

  const login = async (
    username: string,
    password: string,
    userType: UserType = 'ADMIN'
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      // Determine API endpoint based on user type
      const endpoint = userType === 'ADMIN' ? '/api/auth/login' : '/api/partner/login';

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        const tokenKey = getTokenKey(userType);

        localStorage.setItem(tokenKey, data.token);

        // Set user data
        const userData = userType === 'ADMIN' ? data.admin : data.partner;
        setUser({
          id: userData.id,
          name: userData.name || userData.companyName, // Partner uses companyName
          username: userData.username || userData.phone, // Partner uses phone
          role: userData.role || 'PARTNER',
          userType,
        });

        return { success: true };
      }
      return { success: false, message: data.message };
    } catch (error) {
      console.error('Login error:', error);
      return { success: false };
    }
  };

  const logout = () => {
    // Remove both tokens (just in case)
    localStorage.removeItem('admin_token');
    localStorage.removeItem('partner_token');
    setUser(null);
  };

  const isAdmin = (): boolean => {
    return user?.userType === 'ADMIN';
  };

  const isPartner = (): boolean => {
    return user?.userType === 'PARTNER';
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      logout,
      loading,
      isAdmin,
      isPartner,
      admin: user, // Backward compatibility
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}