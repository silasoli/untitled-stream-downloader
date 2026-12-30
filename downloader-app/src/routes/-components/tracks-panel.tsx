import type { ReactNode } from 'react'

interface TracksPanelProps {
  /** What comes at the right of the title. */
  actions?: ReactNode
  footer: ReactNode
  children: ReactNode
}

export function TracksPanel({ actions, footer, children }: TracksPanelProps) {
  return (
    <div className="min-w-0 self-start rounded-xl border bg-card text-sm shadow-card fit:flex fit:max-h-full fit:flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-3">
        <h2 className="mr-auto text-base font-semibold">Faixas do Projeto</h2>
        {actions}
      </div>
      {children}
      <div className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-2 border-t px-4 py-3 text-muted-foreground">
        {footer}
      </div>
    </div>
  )
}
