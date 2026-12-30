import { ChevronDown, CircleQuestionMark, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CopyScript } from './copy-script'
import {
  ConsolePicture,
  CopyPicture,
  CoverPicture,
  PastePicture,
  ReloadPicture,
  TracksPicture,
} from './step-pictures'
import { StepsDialog } from './steps-dialog'

export const STEPS_ID = 'list-steps'

const SHORT_STEPS = [
  'Abra o projeto no navegador e recarregue a página.',
  'Clique na capa do projeto ("click anywhere to open").',
  'Abra o console (F12), cole o script e aperte Enter.',
  'Espere o script clicar em todas as faixas.',
  'Copie a linha final gerada no console (JSON).',
  'Cole no campo acima.',
]

const STEPS = [
  { text: 'Abra o projeto no seu navegador e recarregue a página.', Picture: ReloadPicture },
  {
    text: 'Clique na capa do projeto, onde diz “click anywhere to open”, e espere a lista de faixas aparecer.',
    Picture: CoverPicture,
  },
  {
    text: 'Abra o console (F12), cole o script e aperte Enter. Se o navegador bloquear a colagem, siga o aviso que ele mostrar no console.',
    Picture: ConsolePicture,
  },
  {
    text: 'Espere o script clicar em todas as faixas, sem recarregar nem sair da página. Para parar antes, digite __stopCollection() no console e aperte Enter.',
    Picture: TracksPicture,
  },
  {
    text: 'No fim, o console mostra a lista: uma linha que começa com {. Copie essa linha inteira. Se ela aparecer cortada, use o botão de copiar no fim dela.',
    Picture: CopyPicture,
  },
  {
    text: 'Cole a lista no campo acima. Os links valem por cerca de 3 horas.',
    Picture: PastePicture,
  },
]

interface ListStepsProps {
  isOpen: boolean
  onToggle?: () => void
  /** Short texts and no pictures, to fit beside the tracks. */
  isCompact?: boolean
}

export function ListSteps({ isOpen, onToggle, isCompact }: ListStepsProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  // Kept here, so that who closes it to do a step comes back to the same one.
  const [step, setStep] = useState(0)

  return (
    <>
      {/* React writes `open` only when it changes, so the user can still toggle it. */}
      <details
        id={STEPS_ID}
        open={isOpen}
        className="group rounded-xl border bg-card p-4 shadow-card fit:py-3"
      >
        <summary
          className="flex cursor-pointer list-none items-center gap-2 text-base font-semibold"
          onClick={(event) => {
            if (!onToggle) return
            event.preventDefault()
            onToggle()
          }}
        >
          <CircleQuestionMark aria-hidden="true" className="size-4.5 shrink-0 text-primary-text" />
          <span>Como conseguir a lista</span>
          <ChevronDown aria-hidden="true" className="ml-auto size-4 group-open:rotate-180" />
        </summary>
        <div className="mt-3 space-y-4 text-sm fit:mt-1.5 fit:space-y-2">
          {isCompact ? (
            <ol className="list-decimal space-y-1.5 fit:space-y-0 pl-5 marker:text-muted-foreground">
              {SHORT_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          ) : (
            <ol className="grid gap-x-5 gap-y-6 low:gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {STEPS.map(({ text, Picture }, index) => (
                <li key={text} className="low:flex low:items-start low:gap-3">
                  <Picture />
                  <div className="mt-3 flex gap-3 low:mt-0 low:min-w-0 low:flex-1 low:gap-2">
                    <span
                      aria-hidden="true"
                      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary-text dark:bg-primary/30"
                    >
                      {index + 1}
                    </span>
                    <p className="min-w-0 break-words">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <p
            role="note"
            className="flex items-start gap-2 rounded-md bg-warning/15 text-warning-text px-3 py-2 fit:py-1.5"
          >
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            {isCompact
              ? 'O script clica nas faixas por você. O uso é de sua responsabilidade.'
              : 'O script clica nas faixas do site por você, e o uso dele é responsabilidade sua. Se o site pedir uma verificação, pare o script.'}
          </p>
          <CopyScript className={cn(isCompact && 'flex-1')}>
            <Button
              type="button"
              variant="outline"
              className={cn(isCompact && 'flex-1')}
              onClick={() => setIsDialogOpen(true)}
            >
              Saber mais
            </Button>
          </CopyScript>
          <p className={cn('text-muted-foreground', isCompact && 'text-xs')}>
            {isCompact
              ? 'Use apenas listas que você copiou. Os links expiram em ~3 horas.'
              : 'Use só listas que você mesmo copiou. A lista dá acesso às faixas até os links vencerem: não a envie para ninguém.'}
          </p>
        </div>
      </details>
      {isDialogOpen && (
        <StepsDialog step={step} onStepChange={setStep} onClose={() => setIsDialogOpen(false)} />
      )}
    </>
  )
}
