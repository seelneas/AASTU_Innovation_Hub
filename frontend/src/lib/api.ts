import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000, // 15 second timeout
});

// Flag to prevent multiple simultaneous refresh attempts
let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(token!);
    }
  });
  failedQueue = [];
};

// Request interceptor: attach access token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('aastu_access_token') || sessionStorage.getItem('aastu_access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle 401 with token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If 401 and not already retrying
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Don't retry refresh-token or login requests
      if (originalRequest.url?.includes('/auth/refresh-token') || 
          originalRequest.url?.includes('/auth/login')) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // Queue this request until refresh completes
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const inLocalStorage = !!localStorage.getItem('aastu_refresh_token');
        const refreshToken = localStorage.getItem('aastu_refresh_token') || sessionStorage.getItem('aastu_refresh_token');
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        const response = await axios.post(
          `${api.defaults.baseURL}/auth/refresh-token`,
          { refresh_token: refreshToken }
        );

        const { access_token } = response.data.data;
        const tokenStorage = inLocalStorage ? localStorage : sessionStorage;
        tokenStorage.setItem('aastu_access_token', access_token);

        processQueue(null, access_token);

        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        
        // Clear auth state and redirect to login
        localStorage.removeItem('aastu_access_token');
        localStorage.removeItem('aastu_refresh_token');
        localStorage.removeItem('aastu_user');
        sessionStorage.removeItem('aastu_access_token');
        sessionStorage.removeItem('aastu_refresh_token');
        sessionStorage.removeItem('aastu_user');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;

// Strips /api/v1 (or /api) suffix to get the backend root for static file URLs
const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';
export const backendRoot = apiUrl.replace(/\/api\/v\d+$/, '').replace(/\/api$/, '');

/** Builds an absolute URL for a static upload path like /uploads/resources/file.pdf */
export function getFileUrl(path: string): string {
  return `${backendRoot}${path}`;
}
