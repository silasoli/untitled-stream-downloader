import { Check, CircleQuestionMark, TriangleAlert, X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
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

const STEPS = [
  {
    name: 'Recarregar',
    title: 'Recarregue a página do projeto',
    text: 'Abra o projeto no seu navegador e recarregue a página.',
    notice: 'Recarregue mesmo que o projeto já esteja aberto.',
    Picture: ReloadPicture,
    caption: 'Use o botão de recarregar do navegador.',
  },
  {
    name: 'Abrir capa',
    title: 'Clique na capa do projeto',
    text: 'Clique na capa do projeto, onde diz “click anywhere to open”, e espere a lista de faixas carregar na tela.',
    notice: 'Não feche nem recarregue a aba do untitled.stream durante este processo.',
    Picture: CoverPicture,
    caption: 'Clique no centro da capa para abrir as faixas.',
  },
  {
    name: 'Colar script',
    title: 'Cole o script no console',
    text: 'Abra o console (F12), cole o script e aperte Enter. Se o navegador bloquear a colagem, siga o aviso que ele mostrar no console.',
    notice: 'O script clica nas faixas do site por você, e o uso dele é responsabilidade sua.',
    Picture: ConsolePicture,
    caption: 'Cole o script na aba Console.',
  },
  {
    name: 'Capturar',
    title: 'Espere o script terminar',
    text: 'Espere o script clicar em todas as faixas, sem recarregar nem sair da página.',
    notice: 'Se o site pedir uma verificação, pare o script com __stopCollection() no console.',
    Picture: TracksPicture,
    caption: 'O console mostra as faixas já clicadas.',
  },
  {
    name: 'Copiar JSON',
    title: 'Copie a lista do console',
    text: 'No fim, o console mostra uma linha que começa com {. Copie essa linha inteira. Se ela aparecer cortada, use o botão de copiar no fim dela.',
    notice: 'A lista dá acesso às faixas até os links vencerem: não a envie para ninguém.',
    Picture: CopyPicture,
    caption: 'Copie a linha inteira, do começo ao fim.',
  },
  {
    name: 'Colar aqui',
    title: 'Cole a lista aqui',
    text: 'Feche este passo a passo e cole a lista no campo do começo da página. Depois, escolha as faixas e baixe.',
    notice: 'Os links valem por cerca de 3 horas.',
    Picture: PastePicture,
    caption: 'O campo mostra quantas faixas têm link.',
  },
]

const SCRIPT_STEP = 2
const LAST_STEP = STEPS.length - 1

interface StepsDialogProps {
  step: number
  onStepChange: (step: number) => void
  onClose: () => void
}

/** Open for as long as it is rendered. */
export function StepsDialog({ step, onStepChange, onClose }: StepsDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { name, title, text, notice, Picture, caption } = STEPS[step]
  const isLast = step === LAST_STEP

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  // Through the element, so that the browser gives the focus back.
  const close = () => dialog.current?.close()
  const goOn = () => {
    if (!isLast) return onStepChange(step + 1)
    onStepChange(0)
    close()
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // The content covers the whole box: only the backdrop is the dialog itself.
        if (event.target === event.currentTarget) close()
      }}
      className="m-auto! max-h-[calc(100dvh-2rem)] w-[min(53rem,calc(100vw-2rem))] max-w-none overflow-x-hidden overflow-y-auto rounded-xl border bg-card p-0 text-sm text-foreground shadow-2xl backdrop:bg-black/75"
    >
      <div>
        <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
          <div className="space-y-1">
            <h2 id={titleId} className="text-lg font-semibold">
              Como conseguir a lista do projeto
              <CircleQuestionMark
                aria-hidden="true"
                className="ml-2 inline size-4 text-muted-foreground"
              />
            </h2>
            <p className="text-muted-foreground">
              Siga os 6 passos abaixo para gerar a lista no navegador
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-muted-foreground">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Fechar"
              className="text-foreground"
              onClick={close}
            >
              <X aria-hidden="true" />
            </Button>
            <span aria-hidden="true" className="max-sm:hidden">
              Esc
            </span>
          </div>
        </div>

        <ol className="flex px-5 pt-5">
          {STEPS.map(({ name }, index) => (
            <li
              key={name}
              className={cn(
                'relative flex-1',
                // The line from the step before.
                index > 0 &&
                  'before:absolute before:top-4 before:right-[calc(50%+1rem)] before:left-[calc(-50%+1rem)] before:h-px',
                index <= step ? 'before:bg-primary' : 'before:bg-border',
              )}
            >
              <button
                type="button"
                aria-current={index === step ? 'step' : undefined}
                onClick={() => onStepChange(index)}
                className={cn(
                  'group/step flex w-full cursor-pointer flex-col items-center gap-2 rounded-md outline-none',
                  index === step ? 'font-medium' : 'text-muted-foreground',
                )}
              >
                <span
                  className={cn(
                    'flex size-8 items-center justify-center rounded-full border font-semibold group-focus-visible/step:ring-2 group-focus-visible/step:ring-ring group-focus-visible/step:ring-offset-2 group-focus-visible/step:ring-offset-card',
                    index < step && 'border-primary text-primary',
                    index === step && 'border-primary bg-primary text-primary-foreground',
                  )}
                >
                  {index < step ? <Check aria-hidden="true" className="size-4" /> : index + 1}
                </span>
                <span className="text-xs max-sm:sr-only sm:text-sm">{`${index + 1}. ${name}`}</span>
              </button>
            </li>
          ))}
        </ol>

        <div className="grid gap-5 p-5 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3">
            <p className="w-fit rounded-full border bg-secondary/50 px-2.5 py-0.5 text-xs text-muted-foreground">
              {`Passo ${step + 1} de ${STEPS.length} • ${name}`}
            </p>
            <div aria-live="polite" className="space-y-2">
              <h3 className="text-xl font-semibold">{title}</h3>
              <p className="text-muted-foreground md:min-h-20">{text}</p>
            </div>
            <p
              role="note"
              className="flex items-start gap-2 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-2.5 text-amber-300 md:min-h-15.5"
            >
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 break-words">
                <strong className="font-semibold">Importante:</strong> {notice}
              </span>
            </p>
            <div className="space-y-2 md:min-h-9">
              {step <= SCRIPT_STEP && (
                <CopyScript>
                  <span className="text-muted-foreground">
                    {step < SCRIPT_STEP ? 'Você precisará dele no Passo 3' : 'Cole no console'}
                  </span>
                </CopyScript>
              )}
            </div>
            <div className="mt-auto flex items-center justify-between gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={step === 0}
                onClick={() => onStepChange(step - 1)}
              >
                Voltar
              </Button>
              <div aria-hidden="true" className="flex gap-2">
                {STEPS.map(({ name }, index) => (
                  <span
                    key={name}
                    className={cn(
                      'size-2 rounded-full border',
                      index < step && 'border-transparent bg-muted-foreground/50',
                      index === step && 'border-transparent bg-amber-400',
                    )}
                  />
                ))}
              </div>
              <Button type="button" onClick={goOn}>
                {isLast ? 'Concluir' : 'Próximo passo'}
              </Button>
            </div>
          </div>
          <figure className="flex min-w-0 flex-col justify-center gap-3 rounded-xl border bg-background/60 p-4 *:first:w-full! max-md:order-first">
            <Picture />
            <figcaption className="text-center text-muted-foreground">{caption}</figcaption>
          </figure>
        </div>

        <div className="flex items-center justify-between gap-4 border-t px-5 py-4 max-sm:hidden">
          <p className="text-muted-foreground">
            Dica: O script é open-source e roda apenas no seu navegador.
          </p>
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="outline" onClick={close}>
              Cancelar
            </Button>
            <Button type="button" onClick={goOn}>
              {`${isLast ? 'Finalizar' : 'Avançar'} (${step + 1}/${STEPS.length})`}
            </Button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
