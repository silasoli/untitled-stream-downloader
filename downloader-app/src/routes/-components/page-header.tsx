import { ChevronDown, FileQuestionMark } from 'lucide-react'
import logo from '@/assets/logo.svg'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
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
    <header className="border-b bg-card/60">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <img src={logo} alt="" className="size-6" />
        <h1 className="text-lg font-semibold">Untitled stream download</h1>
        <Pill tone="warning">{window.location.host}</Pill>
        <div className="flex items-center gap-3 sm:ml-auto">
          <Button
            type="button"
            variant="outline"
            aria-expanded={areStepsOpen}
            aria-controls={STEPS_ID}
            onClick={onToggleSteps}
          >
            <FileQuestionMark aria-hidden="true" />
            Como conseguir a lista
            <ChevronDown aria-hidden="true" className={cn(areStepsOpen && 'rotate-180')} />
          </Button>
          <AppState isRunning={isRunning} isOffline={isOffline} />
        </div>
      </div>
    </header>
  )
}

function AppState({ isRunning, isOffline }: Pick<PageHeaderProps, 'isRunning' | 'isOffline'>) {
  if (isOffline) return <Pill tone="warning">Sem conexão</Pill>
  return <Pill tone="good">{isRunning ? 'Baixando' : 'Pronto'}</Pill>
}
