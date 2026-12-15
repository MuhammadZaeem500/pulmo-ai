'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { onIdTokenChanged, type User } from '@/lib/firebase';
import { getFirebaseAuth } from '@/lib/firebase';
import { authService, AuthUser } from '@/services/auth.service';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      // Try to recover session from storage even without Firebase
      queueMicrotask(() => {
        const session = authService.recoverAuthSession();
        if (session) {
          setUser((session.user as unknown as User) ?? null);
        }
        setLoading(false);
      });
      return;
    }

    // First, try to recover session from storage to prevent logout on refresh
    queueMicrotask(() => {
      const session = authService.recoverAuthSession();
      if (session) {
        setUser((session.user as unknown as User) ?? null);
      }
    });

    const unsubscribe = onIdTokenChanged(auth, (firebaseUser) => { void (async () => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const existingToken =
            localStorage.getItem('accessToken') || localStorage.getItem('token');

          // The backend issues a 7-day JWT. Only use the 1-hour Firebase token
          // as a fallback when no backend session exists; otherwise this
          // listener would silently downgrade the session and log users out
          // mid-session.
          if (!existingToken) {
            const token = await firebaseUser.getIdToken();
            localStorage.setItem('accessToken', token);
            localStorage.setItem('token', token);
            document.cookie = `accessToken=${encodeURIComponent(token)}; path=/; SameSite=Lax; max-age=604800`;
            document.cookie = `token=${encodeURIComponent(token)}; path=/; SameSite=Lax; max-age=604800`;
          }

          // If user object not yet in localStorage, create basic profile
          if (!localStorage.getItem('user')) {
            const roleCookie = document.cookie
              .split('; ')
              .find((row) => row.startsWith('userRole='))
              ?.split('=')[1];
            const decodedRole = (roleCookie ? decodeURIComponent(roleCookie) : 'PATIENT').toUpperCase();
            const normalizedRole: AuthUser['role'] =
              decodedRole === 'ADMIN' || decodedRole === 'DOCTOR' || decodedRole === 'PATIENT' || decodedRole === 'USER'
                ? decodedRole
                : 'PATIENT';
            const profile: AuthUser = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              fullName: firebaseUser.displayName,
              role: normalizedRole,
            };
            localStorage.setItem('user', JSON.stringify(profile));
          }
        } catch (err) {
          console.error('Error auto-refreshing Firebase ID token:', err);
        }
      }
      setLoading(false);
    })(); });

    return () => {
      unsubscribe();
    };
  }, []);

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
