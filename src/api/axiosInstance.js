import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://billbook.visiontechnolabs.com/';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

let onPlanExpiredHandler = null;

export const setPlanExpiredHandler = (handler) => {
  onPlanExpiredHandler = typeof handler === 'function' ? handler : null;
};

// Request interceptor to attach JWT token
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('billbook_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to catch 401 & 403 plan_expired
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const errPayload = error.response?.data;

    if (status === 401) {
      localStorage.removeItem('billbook_token');
      localStorage.removeItem('billbook_user');
      // If not already on login page, redirect
      if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
        window.location.href = '/login';
      }
    } else if (status === 403 && errPayload?.data?.plan_expired) {
      if (onPlanExpiredHandler) {
        onPlanExpiredHandler(errPayload.data.subscription || null, errPayload.message);
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
