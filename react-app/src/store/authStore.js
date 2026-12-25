import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      error: '',
      loading: false,
      login: (user) => set({ user, error: '' }),
      signIn: async (login, password) => {
        if (login.trim() !== 'demo' || password !== 'demo123') {
          set({ error: 'Неверный логин или пароль' })
          return false
        }
        set({ user: { name: 'Демо Пользователь' }, error: '' })
        return true
      },
      logout: () => set({ user: null, error: '' }),
    }),
    { name: 'auth', partialize: ({ user }) => ({ user }) },
  ),
)
