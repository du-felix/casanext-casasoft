import axios, { type AxiosInstance } from 'axios'

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(^|;\\s*)' + name + '=([^;]+)'))
  return match ? decodeURIComponent(match[2]) : null
}

export const api: AxiosInstance = axios.create({
  baseURL: '/api',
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
