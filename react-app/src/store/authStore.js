import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { account } from '../lib/accounts.js'

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      loading: false,
      error: '',
      login: (user) => set({ user, error: '' }),
      logout: () => set({ user: null, error: '' }),
      clearError: () => set({ error: '' }),
      signIn: async (form, register) => {
        if (get().loading) return false
        set({ loading: true, error: '' })
        try {
          const user = await account(form, register)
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
