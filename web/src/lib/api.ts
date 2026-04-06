import axios from 'axios';
import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/hooks/useToast';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1',
  withCredentials: true, // sends HTTP-only cookie with refresh token
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const baseURL =
          original.baseURL ?? import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';
        const { data } = await axios.post(
          `${baseURL}/auth/refresh`,
          {},
          { withCredentials: true },
        );
        const currentUser = useAuthStore.getState().user;
        if (currentUser) {
          useAuthStore.getState().setAuth(currentUser, data.data.accessToken);
          original.headers.Authorization = `Bearer ${data.data.accessToken}`;
          return api(original);
        }
      } catch {
        useAuthStore.getState().clearAuth();
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

// Non-401 error interceptor — surface API errors as toast notifications
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Skip toasting: 401s are handled by the auth interceptor above,
    // and cancelled requests (AbortError / axios cancel) are not user-facing
    if (error.response?.status !== 401 && !axios.isCancel(error)) {
      const message =
        error.response?.data?.error?.message ?? error.message ?? 'Erro desconhecido';
      useToastStore.getState().addToast({
        title: 'Erro',
        description: message,
        variant: 'destructive',
      });
    }
    return Promise.reject(error);
  },
);
