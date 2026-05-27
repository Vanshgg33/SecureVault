import { createContext, useContext, useState, useCallback } from 'react';
import { deriveKey } from '../crypto/noteEncryption';
import { apiClient } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [cryptoKey, setCryptoKey] = useState(null);

  const login = useCallback(async (username, password) => {
    const response = await apiClient.post('/auth/login', { username, password });
    const key = await deriveKey(password, username);
    setUser({ username: response.data.username });
    setCryptoKey(key);
    return response.data;
  }, []);

  const register = useCallback(async (username, password) => {
    const response = await apiClient.post('/auth/register', { username, password });
    return response.data;
  }, []);

  const logout = useCallback(async () => {
    await apiClient.post('/auth/logout').catch(() => {});
    setUser(null);
    setCryptoKey(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, cryptoKey, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
