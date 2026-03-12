import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'MANAGER' | 'ADMIN';
}

// Role permissions mapping
export const ROLE_PERMISSIONS: Record<string, string[]> = {
  ADMIN: [
    'companies:create', 'companies:read', 'companies:update', 'companies:delete',
    'users:create', 'users:read', 'users:update', 'users:delete',
    'sales:create', 'sales:read', 'sales:update', 'sales:delete',
    'products:create', 'products:read', 'products:update', 'products:delete',
    'expenses:create', 'expenses:read', 'expenses:update', 'expenses:delete',
    'analytics:read', 'predictions:read', 'predictions:generate', 'reports:create', 'reports:read',
    'risks:read', 'recommendations:read', 'alerts:read', 'alerts:manage'
  ],
  MANAGER: [
    'companies:read',
    'sales:create', 'sales:read', 'sales:update',
    'products:create', 'products:read', 'products:update',
    'expenses:create', 'expenses:read', 'expenses:update',
    'analytics:read', 'predictions:read', 'predictions:generate',
    'risks:read', 'recommendations:read', 'alerts:read', 'alerts:manage'
  ],
  USER: [
    'sales:create', 'sales:read',
    'products:read',
    'expenses:create', 'expenses:read',
    'dashboard:read', 'alerts:read'
  ]
};

interface Company {
  id: string;
  name: string;
  industry: string;
  size: string;
  currency: string;
  country: string;
  businessHealthScore?: number;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isHydrated: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
  setHydrated: (hydrated: boolean) => void;
  isAuthenticated: () => boolean;
  hasRole: (role: 'USER' | 'MANAGER' | 'ADMIN') => boolean;
  hasPermission: (permission: string) => boolean;
  isAdmin: () => boolean;
  isManager: () => boolean;
}

export const selectIsAuthenticated = (state: AuthState) => state.isAuthenticated;

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isHydrated: false,
      setAuth: (user, token) => set({ user, token }),
      logout: () => set({ user: null, token: null }),
      setHydrated: (hydrated) => set({ isHydrated: hydrated }),
      isAuthenticated: () => {
        const state = get();
        return !!(state.user && state.token);
      },
      hasRole: (role) => {
        const state = get();
        return state.user?.role === role;
      },
      hasPermission: (permission) => {
        const state = get();
        if (!state.user) return false;
        const permissions = ROLE_PERMISSIONS[state.user.role] || [];
        return permissions.includes(permission);
      },
      isAdmin: () => {
        const state = get();
        return state.user?.role === 'ADMIN';
      },
      isManager: () => {
        const state = get();
        return state.user?.role === 'ADMIN' || state.user?.role === 'MANAGER';
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ 
        user: state.user, 
        token: state.token 
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

interface CompanyState {
  companies: Company[];
  currentCompany: Company | null;
  isHydrated: boolean;
  setCompanies: (companies: Company[]) => void;
  setCurrentCompany: (company: Company | null) => void;
  addCompany: (company: Company) => void;
  updateCompany: (id: string, data: Partial<Company>) => void;
  setHydrated: (hydrated: boolean) => void;
}

export const useCompanyStore = create<CompanyState>()(
  persist(
    (set) => ({
      companies: [],
      currentCompany: null,
      isHydrated: false,
      setCompanies: (companies) => set({ companies }),
      setCurrentCompany: (company) => set({ currentCompany: company }),
      addCompany: (company) =>
        set((state) => ({ companies: [...state.companies, company] })),
      updateCompany: (id, data) =>
        set((state) => ({
          companies: state.companies.map((c) =>
            c.id === id ? { ...c, ...data } : c
          ),
          currentCompany:
            state.currentCompany?.id === id
              ? { ...state.currentCompany, ...data }
              : state.currentCompany,
        })),
      setHydrated: (hydrated) => set({ isHydrated: hydrated }),
    }),
    {
      name: 'company-storage',
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    }
  )
);

interface DashboardState {
  summary: any | null;
  charts: any[];
  alerts: any[];
  isLoading: boolean;
  setSummary: (summary: any) => void;
  setCharts: (charts: any[]) => void;
  setAlerts: (alerts: any[]) => void;
  setLoading: (loading: boolean) => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  summary: null,
  charts: [],
  alerts: [],
  isLoading: false,
  setSummary: (summary) => set({ summary }),
  setCharts: (charts) => set({ charts }),
  setAlerts: (alerts) => set({ alerts }),
  setLoading: (loading) => set({ isLoading: loading }),
}));

