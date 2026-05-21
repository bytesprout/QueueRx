import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthUser {
  userId: string
  role: string
  tenantId: string
  hospitalId: string
  branchId?: string
  username?: string
}

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  user: AuthUser | null
  login: (tokens: { accessToken: string; refreshToken: string }, user: AuthUser) => void
  logout: () => void
  setAccessToken: (token: string) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      login: (tokens, user) =>
        set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          user,
        }),
      logout: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
        }),
      setAccessToken: (token) => set({ accessToken: token }),
    }),
    {
      name: 'queuerx-auth',
    }
  )
)
