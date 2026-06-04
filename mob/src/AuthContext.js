import React, { createContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from './api';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [userToken, setUserToken] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const login = async (username, password) => {
    try {
      // FastAPI OAuth2 requires x-www-form-urlencoded
      const response = await apiFetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: { username, password },
      });
      
      const token = response.access_token;
      setUserToken(token);
      await AsyncStorage.setItem('userToken', token);
      
      // Fetch user profile
      await fetchUserProfile();
    } catch (e) {
      throw e;
    }
  };

  const register = async (name, email, phone_nr, password) => {
    try {
      await apiFetch('/register', {
        method: 'POST',
        body: { name, email, phone_nr, password },
      });
    } catch (e) {
      throw e;
    }
  };

  const logout = async () => {
    try {
      setUserToken(null);
      setUserInfo(null);
      await AsyncStorage.removeItem('userToken');
      // Optional: Call /logout endpoint if server handles token blacklisting
      // await apiFetch('/logout', { method: 'POST' });
    } catch (e) {
      console.log(e);
    }
  };

  const fetchUserProfile = async () => {
    try {
      const user = await apiFetch('/users/me', { method: 'GET' });
      setUserInfo(user);
    } catch (e) {
      console.log('Error fetching user info', e);
      // Token might be invalid
      logout();
    }
  };

  const checkToken = async () => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      if (token) {
        setUserToken(token);
        await fetchUserProfile();
      }
    } catch (e) {
      console.log(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    checkToken();
  }, []);

  return (
    <AuthContext.Provider value={{ login, register, logout, fetchUserProfile, userToken, userInfo, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};
