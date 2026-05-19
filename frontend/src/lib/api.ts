import axios, { type AxiosInstance } from 'axios'

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]+)'))
  return match ? decodeURIComponent(match[2]) : null
}

// `/api` in dev (Vite proxies to Django on :8000).
// In production, set VITE_API_BASE_URL on Vercel to e.g. https://api.casanext.app
export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api'

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const csrf = getCookie('csrftoken')
  if (csrf) {
    config.headers.set('X-CSRFToken', csrf)
  }
  return config
})

// Bootstrap CSRF on app start
export async function bootstrapCsrf() {
  await api.get('/auth/csrf')
}
