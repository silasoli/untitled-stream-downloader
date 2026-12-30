import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const TONES = {
  good: 'border-primary/40 bg-primary/15 text-emerald-300',
  bad: 'border-destructive/40 bg-destructive/15 text-red-300',
  warning: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  neutral: 'border-border bg-secondary/50 text-foreground',
  muted: 'border-border text-muted-foreground',
}

export type PillTone = keyof typeof TONES

interface PillProps {
  tone: PillTone
  icon?: LucideIcon
  isSpinning?: boolean
  children: ReactNode
}

export function Pill({ tone, icon: Icon, isSpinning, children }: PillProps) {
  return (
    <span
      className={cn(
        'flex h-5.5 shrink-0 items-center gap-1 rounded-full border px-2 text-xs font-medium whitespace-nowrap',
        TONES[tone],
      )}
    >
      {Icon && <Icon aria-hidden="true" className={cn('size-3.5', isSpinning && 'animate-spin')} />}
      {children}
    </span>
  )
}
