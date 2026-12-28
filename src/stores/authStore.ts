import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../lib/api';
import { UserRole } from '../types';

interface User {
  _id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  employeeId?: string;
  phone?: string;
  avatarUrl?: string;
  /** Exactly what this account may do: the actions ticked for it on the accounts page. */
  permissions?: string[];
  /** Whole modules given the old way, before access was ticked action by action. */
  moduleGrants?: string[];
  /** Whoever prepares something cannot approve it. */
  twoPersonRule?: boolean;
}

interface AuthState {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  fetchMe: () => Promise<void>;
  setUser: (user: User) => void;
}

/** Permission check used by UI action gating (`can('guard-payroll.calculate')`). */
export function can(permissions: string[] | undefined, ...required: string[]): boolean {
  if (!permissions?.length) return false;
  return required.some((p) => permissions.includes(p));
}

/** For buttons: `const may = useCan(); may('contract.create')`. */
export function useCan() {
  const permissions = useAuthStore((s) => s.user?.permissions);
  return (...required: string[]) => can(permissions, ...required);
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isAuthenticated: false,

      login: async (email: string, password: string) => {
        const res = await api.post('/auth/login', { email, password });
        const { token, user } = res.data.data;
        set({ token, user, isAuthenticated: true });
      },

      logout: () => {
        set({ token: null, user: null, isAuthenticated: false });
      },

      fetchMe: async () => {
        try {
          const res = await api.get('/auth/me');
          // Runs again and again to pick up changed access, so an unchanged
          // answer must not make every open page redraw.
          if (JSON.stringify(res.data.data) !== JSON.stringify(get().user)) set({ user: res.data.data, isAuthenticated: true });
        } catch (error: any) {
          // Signed out only when the server says so, not when it cannot be reached.
          if ([401, 403].includes(error?.response?.status)) set({ token: null, user: null, isAuthenticated: false });
        }
      },

      setUser: (user) => set({ user }),
    }),
    { name: 'vitalpayroll-auth' }
  )
);
