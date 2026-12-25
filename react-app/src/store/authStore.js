import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { loginRequest } from '../services/api'
export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      error: '',
      loading: false,
      signIn: async (login, password) => {
        set({ loading: true, error: '' })
        try {
          const { user } = await loginRequest(login.trim(), password)
          set({ user, loading: false })
          return true
        } catch (e) {
          set({ error: e.message, loading: false })
          return false
        }
      },
      logout: () => set({ user: null, error: '' }),
    }),
    { name: 'auth', partialize: ({ user }) => ({ user }) },
  ),
)
