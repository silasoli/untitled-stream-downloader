import { ChevronDown, FileQuestionMark, Moon, Sun } from 'lucide-react'
import logo from '@/assets/logo.svg'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useTheme } from '../useTheme'
import { STEPS_ID } from './list-steps'
import { Pill } from './pill'

interface PageHeaderProps {
  isRunning: boolean
  isOffline: boolean
  areStepsOpen: boolean
  onToggleSteps: () => void
}

export function PageHeader({ isRunning, isOffline, areStepsOpen, onToggleSteps }: PageHeaderProps) {
  return (
    <header className="bg-card shadow-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <img src={logo} alt="" className="size-6 dark:brightness-150" />
        <h1 className="text-lg font-semibold">Untitled stream download</h1>
        <Pill tone="muted">{window.location.host}</Pill>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto sm:gap-3">
          <Button
            type="button"
            variant="outline"
            aria-expanded={areStepsOpen}
            aria-controls={STEPS_ID}
            onClick={onToggleSteps}
          >
            <FileQuestionMark aria-hidden="true" className="max-sm:hidden" />
            Como conseguir a lista
            <ChevronDown aria-hidden="true" className={cn(areStepsOpen && 'rotate-180')} />
          </Button>
          <ThemeButton />
          <AppState isRunning={isRunning} isOffline={isOffline} />
        </div>
      </div>
    </header>
  )
}

function ThemeButton() {
  const { isDark, toggleTheme } = useTheme()
  const Icon = isDark ? Sun : Moon
  const label = isDark ? 'Usar o tema claro' : 'Usar o tema escuro'

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}

function AppState({ isRunning, isOffline }: Pick<PageHeaderProps, 'isRunning' | 'isOffline'>) {
  if (isOffline) return <Pill tone="warning">Sem conexão</Pill>
  return <Pill tone="good">{isRunning ? 'Baixando' : 'Pronto'}</Pill>
}
