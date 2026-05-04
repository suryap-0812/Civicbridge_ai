import axios from 'axios';

import { Platform } from 'react-native';

/**
 * Base URL for the CivicBridge AI API.
 * - Web browser: localhost
 * - Android emulator: 10.0.2.2 maps to host machine localhost
 * - iOS sim: localhost
 */
const BASE_URL = Platform.OS === 'android' 
  ? 'http://10.0.2.2:8000/api' 
  : 'http://localhost:8000/api';

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 30000, // 30 s — Whisper transcription can take a moment
});

// ---------------------------------------------------------------------------
// Auth token management
// ---------------------------------------------------------------------------

let _authToken = null;

/**
 * Call after login/register to attach the JWT to all subsequent requests.
 */
export function setAuthToken(token) {
  _authToken = token;
}

/**
 * Call on logout to clear the stored token.
 */
export function clearAuthToken() {
  _authToken = null;
}

// Request interceptor — injects Bearer token when available
apiClient.interceptors.request.use((config) => {
  if (_authToken) {
    config.headers = config.headers || {};
    config.headers['Authorization'] = `Bearer ${_authToken}`;
  }
  return config;
});

// Response interceptor — log errors in dev
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (__DEV__) {
      console.warn(
        '[API Error]',
        error?.config?.url,
        error?.response?.status,
        error?.response?.data?.detail || error.message
      );
    }
    return Promise.reject(error);
  }
);

export default apiClient;
