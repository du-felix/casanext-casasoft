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

// If the server returned HTML (e.g. Vercel 404 page, or a misrouted request),
// turn it into a real error so TanStack Query falls through to its error state
// instead of letting a string land in components that expect JSON / arrays.
api.interceptors.response.use((response) => {
  const ct = String(response.headers?.['content-type'] || '')
  if (ct && !ct.includes('application/json') && !ct.includes('text/csv')) {
    const url = response.config?.url || '(unknown)'
    throw new Error(
      `Non-JSON response from ${url}. The API host may be misconfigured — ` +
        `set VITE_API_BASE_URL or add a /api/* rewrite in vercel.json.`,
    )
  }
  return response
})

// Bootstrap CSRF on app start
export async function bootstrapCsrf() {
  await api.get('/auth/csrf')
}
