import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { signInRequest, endSession, offline } from '../services/api.js'
import { account } from '../lib/accounts.js'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      loading: false,
      error: '',
      login: (user) => set({ user, error: '' }),
      logout: () => {
        const user = get().user
        set({ user: null, error: '' })
        if (user?.remote) void endSession(user.token).catch(() => {})
      },
      clearError: () => set({ error: '' }),
      signIn: async (form, register) => {
        if (get().loading) return false
        set({ loading: true, error: '' })
        try {
          const user = await (offline ? account : signInRequest)(form, register)
          set({ user })
          return true
        } catch (error) {
          set({
            error:
              error instanceof DOMException
                ? 'Разрешите хранение данных в браузере.'
                : error.message,
          })
          return false
        } finally {
          set({ loading: false })
        }
      },
    }),
    { name: 'teamsync-auth', partialize: ({ user }) => ({ user }) },
  ),
)
