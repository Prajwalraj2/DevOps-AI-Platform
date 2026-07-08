'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { authService, type LoginInput, type RegisterInput } from '@/services/auth.service';
import { workspaceService } from '@/services/workspace.service';
import { useAuthStore } from '@/stores/auth-store';
import { toast } from 'sonner';

export function useAuth() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setAuth, setWorkspace, logout: clearAuth, isAuthenticated } = useAuthStore();

  const loginMutation = useMutation({
    mutationFn: async (data: LoginInput) => {
      // First, login to get tokens
      const loginResponse = await authService.login(data);
      
      // Store tokens temporarily to make the next request work
      if (typeof window !== 'undefined') {
        localStorage.setItem('accessToken', loginResponse.tokens.accessToken);
        localStorage.setItem('refreshToken', loginResponse.tokens.refreshToken);
      }
      
      // Then, fetch workspaces
      const workspacesResponse = await workspaceService.list();
      const workspace = workspacesResponse.data[0] || null;
      
      return { ...loginResponse, workspace };
    },
    onSuccess: (data) => {
      setAuth(data.user, data.organization, data.tokens, data.workspace);
      toast.success('Login successful');
      router.push('/');
    },
    onError: (error: Error) => {
      // Clear any tokens that might have been set
      if (typeof window !== 'undefined') {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      }
      toast.error(error.message || 'Login failed');
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: RegisterInput) => {
      const registerResponse = await authService.register(data);
      
      // Store tokens temporarily
      if (typeof window !== 'undefined') {
        localStorage.setItem('accessToken', registerResponse.tokens.accessToken);
        localStorage.setItem('refreshToken', registerResponse.tokens.refreshToken);
      }
      
      // Fetch workspaces
      const workspacesResponse = await workspaceService.list();
      const workspace = workspacesResponse.data[0] || null;
      
      return { ...registerResponse, workspace };
    },
    onSuccess: (data) => {
      setAuth(data.user, data.organization, data.tokens, data.workspace);
      toast.success('Account created successfully');
      router.push('/');
    },
    onError: (error: Error) => {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      }
      toast.error(error.message || 'Registration failed');
    },
  });

  const logoutMutation = useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      clearAuth();
      queryClient.clear();
      toast.success('Logged out successfully');
      router.push('/login');
    },
    onError: () => {
      clearAuth();
      queryClient.clear();
      router.push('/login');
    },
  });

  const { data: currentUser, isLoading: isLoadingUser } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => authService.getCurrentUser(),
    enabled: isAuthenticated,
    retry: false,
  });

  return {
    login: loginMutation.mutate,
    register: registerMutation.mutate,
    logout: logoutMutation.mutate,
    isLoggingIn: loginMutation.isPending,
    isRegistering: registerMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
    currentUser,
    isLoadingUser,
  };
}
