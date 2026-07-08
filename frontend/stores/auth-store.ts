import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User, Organization, Workspace } from '@/types/api';

interface AuthState {
  user: User | null;
  organization: Organization | null;
  workspace: Workspace | null;
  isAuthenticated: boolean;
  _hasHydrated: boolean;
  
  // Actions
  setAuth: (
    user: User, 
    organization: Organization, 
    tokens: { accessToken: string; refreshToken: string },
    workspace?: Workspace | null
  ) => void;
  setWorkspace: (workspace: Workspace) => void;
  logout: () => void;
  setHasHydrated: (state: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      organization: null,
      workspace: null,
      isAuthenticated: false,
      _hasHydrated: false,

      setAuth: (user, organization, tokens, workspace = null) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', tokens.accessToken);
          localStorage.setItem('refreshToken', tokens.refreshToken);
          if (workspace?.id) {
            localStorage.setItem('workspaceId', workspace.id);
          }
        }
        set({
          user,
          organization,
          workspace,
          isAuthenticated: true,
        });
      },

      setWorkspace: (workspace) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('workspaceId', workspace.id);
        }
        set({ workspace });
      },

      logout: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('workspaceId');
        }
        set({
          user: null,
          organization: null,
          workspace: null,
          isAuthenticated: false,
        });
      },

      setHasHydrated: (state) => {
        set({ _hasHydrated: state });
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        organization: state.organization,
        workspace: state.workspace,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

// Hook to check if store has hydrated
export const useAuthHydrated = () => useAuthStore((state) => state._hasHydrated);
