import AsyncStorage from '@react-native-async-storage/async-storage';

// 10.0.2.2 is the alias for localhost on Android emulators.
export const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://127.0.0.1:8080';

console.log(BASE_URL)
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

export const getUserMe = async () => {
  return await apiFetch('/users/me', { method: 'GET' });
};

export const buyTokens = async (amount) => {
  return await apiFetch('/users/buy_tokens', {
    method: 'POST',
    body: { amount },
  });
};

export const getAccessHistory = async () => {
  return await apiFetch('/access/history', { method: 'GET' });
};

export const getReservationHistory = async () => {
  return await apiFetch('/reservations/history', { method: 'GET' });
};

export const getOwnReservations = async () => {
  return await apiFetch('/reservations/', { method: 'GET' });
};

export const getAvailableSpots = async (start_time, end_time) => {
  return await apiFetch(`/parking/available-spots?start_time=${encodeURIComponent(start_time)}&end_time=${encodeURIComponent(end_time)}`, { method: 'GET' });
};

export const editReservation = async (id, payload) => {
  return await apiFetch(`/reservations/${id}`, {
    method: 'PUT',
    body: payload,
  });
};

export const cancelReservation = async (id) => {
  return await apiFetch(`/reservations/${id}/cancel`, { method: 'PUT' });
};
