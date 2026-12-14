import axios from 'axios';

const DEFAULT_ORIGIN =
  typeof window !== 'undefined' && window.location.hostname.endsWith('onrender.com')
    ? 'https://karandeep-hotel-server.onrender.com'
    : 'http://localhost:5000';

export const BACKEND_ORIGIN = process.env.REACT_APP_BACKEND_ORIGIN || DEFAULT_ORIGIN;
const API_BASE_URL = process.env.REACT_APP_API_URL || `${BACKEND_ORIGIN}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('karandeep_admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401 && window.location.pathname.startsWith('/admin')) {
      localStorage.removeItem('karandeep_admin_token');
    }
    return Promise.reject(error);
  }
);

export function resolveImageUrl(imageUrl) {
  if (!imageUrl) return '';
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://') || imageUrl.startsWith('data:')) {
    return imageUrl;
  }
  if (imageUrl.startsWith('/uploads/') || imageUrl.startsWith('/images/uploads/')) {
    return `${BACKEND_ORIGIN}${imageUrl}`;
  }
  return imageUrl;
}

export default api;
