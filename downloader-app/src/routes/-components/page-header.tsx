import { ChevronDown, FileQuestionMark, Moon, Sun } from 'lucide-react'
import logo from '@/assets/logo.svg'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useTheme } from '../useTheme'
import { STEPS_ID } from './list-steps'

interface PageHeaderProps {
  areStepsOpen: boolean
  onToggleSteps: () => void
}

export function PageHeader({ areStepsOpen, onToggleSteps }: PageHeaderProps) {
  return (
    <header className="bg-card shadow-card">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <img src={logo} alt="" className="size-6 dark:brightness-150" />
        <h1 className="text-lg font-semibold">Untitled stream download</h1>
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
