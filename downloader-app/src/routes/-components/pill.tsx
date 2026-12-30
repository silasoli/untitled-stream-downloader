import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const TONES = {
  good: 'bg-success/12 text-success-text',
  bad: 'bg-destructive/10 text-destructive',
  warning: 'bg-warning/15 text-warning-text',
  neutral: 'bg-primary/10 text-primary-text dark:bg-primary/30',
  muted: 'bg-muted text-muted-foreground',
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
        'flex h-5.5 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap',
        TONES[tone],
      )}
    >
      {Icon && <Icon aria-hidden="true" className={cn('size-3.5', isSpinning && 'animate-spin')} />}
      {children}
    </span>
  )
}
