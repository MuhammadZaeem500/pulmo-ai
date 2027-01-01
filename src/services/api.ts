import axios, { AxiosRequestConfig } from 'axios';
import { getFirebaseAuth } from '@/lib/firebase';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:3000'
).replace(/\/+$/, '');

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export async function resolveBearerToken(forceRefresh = false): Promise<string | null> {
  if (typeof window === 'undefined') return null;

  const storedToken =
    localStorage.getItem('accessToken') || localStorage.getItem('token');

  // Prefer the backend-issued JWT (7-day lifetime). A Firebase ID token lives
  // for only one hour, and using it as the session token was logging users out
  // mid-session. Only fall back to Firebase when no backend token exists or a
  // forced refresh was requested.
  if (storedToken && !forceRefresh) {
    return storedToken;
  }

  try {
    const auth = getFirebaseAuth();
    if (auth) {
      // Wait for Firebase to finish restoring authenticated user from storage
      if ('authStateReady' in auth && typeof auth.authStateReady === 'function') {
        await auth.authStateReady();
      }
      const currentUser = auth.currentUser;
      if (currentUser) {
        const firebaseToken = await currentUser.getIdToken(forceRefresh);
        if (firebaseToken) {
          // Never clobber an existing backend JWT with the short-lived
          // Firebase token; it is only a fallback.
          if (!storedToken) {
            localStorage.setItem('accessToken', firebaseToken);
            localStorage.setItem('token', firebaseToken);
          }
          return firebaseToken;
        }
      }
    }
  } catch {
    // Fall back to stored token if Firebase is not active
  }

  return storedToken;
}

api.interceptors.request.use(
  async (config) => {
    const token = await resolveBearerToken(false);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (typeof window !== 'undefined' && error.response?.status === 401) {
      const requestUrl = originalRequest?.url ?? '';
      const isAuthRequest =
        requestUrl.includes('/auth/sign-in') ||
        requestUrl.includes('/auth/sign-up') ||
        requestUrl.includes('/auth/social-sync');

      if (originalRequest && !originalRequest._retry && !isAuthRequest) {
        originalRequest._retry = true;
        try {
          const auth = getFirebaseAuth();
          if (auth?.currentUser) {
            const refreshedToken = await auth.currentUser.getIdToken(true);
            if (refreshedToken) {
              localStorage.setItem('accessToken', refreshedToken);
              localStorage.setItem('token', refreshedToken);
              originalRequest.headers = {
                ...originalRequest.headers,
                Authorization: `Bearer ${refreshedToken}`,
              };
              return api(originalRequest);
            }
          }
        } catch (err) {
          console.error('Token refresh failed:', err);
          // Token refresh failed; clear auth state below
        }
      }

      // A failed sign-in/sign-up should surface the error but must not wipe an
      // existing session.
      if (!isAuthRequest) {
        localStorage.removeItem('token');
        localStorage.removeItem('accessToken');
        localStorage.removeItem('user');
        localStorage.removeItem('firebaseUid');
        localStorage.removeItem('userId');
        document.cookie = 'accessToken=; path=/; max-age=0';
        document.cookie = 'token=; path=/; max-age=0';
        document.cookie = 'userRole=; path=/; max-age=0';
      }
    }

    return Promise.reject(error);
  },
);

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  retryOn401 = true,
): Promise<T> {
  const token = await resolveBearerToken(false);

  if (!token) {
    throw new Error('Not authenticated');
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (response.status === 401 && retryOn401) {
    const refreshedToken = await resolveBearerToken(true);
    if (refreshedToken && refreshedToken !== token) {
      const retryHeaders = new Headers(init.headers);
      retryHeaders.set('Authorization', `Bearer ${refreshedToken}`);
      if (init.body && !retryHeaders.has('Content-Type')) {
        retryHeaders.set('Content-Type', 'application/json');
      }
      const retryResponse = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        headers: retryHeaders,
      });
      if (!retryResponse.ok) {
        const errorBody = await retryResponse.json().catch(() => ({}));
        throw new Error(
          errorBody.message || `Request failed with status ${retryResponse.status}`,
        );
      }
      return retryResponse.json() as Promise<T>;
    }
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.message || `Request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export default api;
