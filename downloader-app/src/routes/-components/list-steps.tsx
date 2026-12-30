import { Check, Copy, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCopyScript } from '../useCopyScript'
import {
  ConsolePicture,
  CopyPicture,
  CoverPicture,
  PastePicture,
  ReloadPicture,
  TracksPicture,
} from './step-pictures'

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
  hasRun: boolean
}

export function ListSteps({ hasRun }: ListStepsProps) {
  const { copyScript, isCopied, hasFailed } = useCopyScript()
  const Icon = isCopied ? Check : Copy

  return (
    // React writes `open` only when it changes, so the user can still toggle it.
    <details open={!hasRun} className="rounded-lg border px-4 py-3">
      <summary className="cursor-pointer font-medium">Como conseguir a lista</summary>
      <div className="mt-3 space-y-4 text-sm">
        <ol className="list-decimal space-y-4 pl-5 marker:text-muted-foreground">
          {STEPS.map(({ text, Picture }) => (
            <li key={text}>
              <div className="flex flex-col gap-3 align-top sm:flex-row sm:justify-between">
                <p className="min-w-0 break-words">{text}</p>
                <Picture />
              </div>
            </li>
          ))}
        </ol>
        <p
          role="note"
          className="flex items-start gap-2 rounded-lg border border-yellow-500/50 bg-yellow-500/10 px-3 py-2 text-yellow-300"
        >
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />O script clica nas
          faixas do site por você, e o uso dele é responsabilidade sua. Se o site pedir uma
          verificação, pare o script.
        </p>
        <Button type="button" variant="outline" onClick={copyScript}>
          <Icon aria-hidden="true" />
          {isCopied ? 'Copiado' : 'Copiar script'}
        </Button>
        {hasFailed && (
          <p role="alert" className="text-destructive">
            Não foi possível copiar o script. Tente de novo.
          </p>
        )}
        <p className="text-muted-foreground">
          Use só listas que você mesmo copiou. A lista dá acesso às faixas até os links vencerem:
          não a envie para ninguém.
        </p>
      </div>
    </details>
  )
}
