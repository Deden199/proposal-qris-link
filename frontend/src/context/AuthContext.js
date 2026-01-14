import React, { createContext, useContext, useState, useEffect } from 'react';
import { authApi } from '../api/auth';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [tenant, setTenant] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    // Check for existing session
    const storedTenant = localStorage.getItem('tenant');
    const token = localStorage.getItem('token');
    
    if (storedTenant && token) {
      setTenant(JSON.parse(storedTenant));
    }
    setLoading(false);
  }, []);
  
  const login = async (email, password) => {
    const result = await authApi.login({ email, password });
    if (result.success) {
      setTenant(result.data.tenant);
    }
    return result;
  };
  
  const register = async (data) => {
    return await authApi.register(data);
  };
  
  const logout = () => {
    setTenant(null);
    authApi.logout();
  };
  
  const refreshProfile = async () => {
    const result = await authApi.getProfile();
    if (result.success) {
      setTenant(result.data);
      localStorage.setItem('tenant', JSON.stringify(result.data));
    }
    return result;
  };
  
  return (
    <AuthContext.Provider value={{ tenant, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
