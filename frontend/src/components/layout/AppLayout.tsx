import type { ReactNode } from 'react'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { CommandPalette } from '@/components/CommandPalette'
import { QuickCreate } from '@/components/QuickCreate'

export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-[var(--canvas)] text-[var(--ink)]">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto bg-[var(--canvas)]">
          <div className="mx-auto w-full max-w-[1600px] p-6 lg:p-8">{children}</div>
        </main>
      </div>
      <CommandPalette />
      <QuickCreate />
    </div>
  )
}
