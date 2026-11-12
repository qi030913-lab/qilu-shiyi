import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { TOKEN_KEY } from '@/api/http'
import * as authApi from '@/api/auth'
import type { User } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem(TOKEN_KEY) ?? '')
  const user = ref<User | null>(null)

  const isLoggedIn = computed(() => Boolean(token.value))
  const role = computed(() => user.value?.role)

  function setSession(result: { token: string; user: User }) {
    token.value = result.token
    user.value = result.user
    localStorage.setItem(TOKEN_KEY, result.token)
  }

  async function login(username: string, password: string) {
    setSession(await authApi.login(username, password))
  }

  async function register(payload: { username: string; password: string; role?: string }) {
    setSession(await authApi.register(payload))
  }

  async function fetchMe() {
    if (!token.value) return
    user.value = await authApi.fetchMe()
  }

  function logout() {
    token.value = ''
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
  }

  return { token, user, isLoggedIn, role, login, register, fetchMe, logout }
})
