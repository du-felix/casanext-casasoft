import { useEffect, useState } from 'react'

const KEY = 'casanext-sidebar-collapsed'

export function useSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    return localStorage.getItem(KEY) === 'true'
  })

  useEffect(() => {
    localStorage.setItem(KEY, String(collapsed))
  }, [collapsed])

  return [collapsed, setCollapsed] as const
}
