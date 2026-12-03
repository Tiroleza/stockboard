import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type UserRole = 'OWNER' | 'ASSISTANT';

interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  role: UserRole;
  tenantId: string;
  // Supplied by the API once subscription billing is connected.
  plan?: 'FREE' | 'VIP';
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  setAuth: (user: AuthUser, accessToken: string) => void;
  setAccessToken: (accessToken: string) => void;
  setUserName: (name: string) => void;
  clearAuth: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      setAuth: (user, accessToken) => set({ user, accessToken }),
      setAccessToken: (accessToken) => set({ accessToken }),
      setUserName: (name) =>
        set((state) => ({
          user: state.user ? { ...state.user, name } : state.user,
        })),
      clearAuth: () => set({ user: null, accessToken: null }),
    }),
    { name: 'auth-storage' },
  ),
);
