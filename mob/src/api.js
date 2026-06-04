import AsyncStorage from '@react-native-async-storage/async-storage';

// 10.0.2.2 is the alias for localhost on Android emulators.
export const BASE_URL = 'http://127.0.0.1:8080';

export const apiFetch = async (endpoint, options = {}) => {
  const token = await AsyncStorage.getItem('userToken');

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Handle FormData separately (e.g. for login which expects x-www-form-urlencoded)
  let body = options.body;
  if (body && headers['Content-Type'] === 'application/x-www-form-urlencoded') {
    body = new URLSearchParams(body).toString();
  } else if (body && typeof body === 'object' && headers['Content-Type'] === 'application/json') {
    body = JSON.stringify(body);
  }

  const config = {
    ...options,
    headers,
    body,
  };

  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, config);
    const contentType = response.headers.get("content-type");
    let data;
    if (contentType && contentType.indexOf("application/json") !== -1) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      throw new Error(data.detail || data.message || 'API request failed');
    }

    return data;
  } catch (error) {
    throw error;
  }
};
