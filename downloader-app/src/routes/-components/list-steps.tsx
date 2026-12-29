import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCopyScript } from '../useCopyScript'

const STEPS = [
  'Abra o projeto no seu navegador e recarregue a página.',
  'Abra o console (F12), cole o script e aperte Enter. Se o navegador bloquear a colagem, siga o aviso que ele mostrar no console.',
  'Toque todas as faixas do projeto, sem recarregar a página.',
  'No console, digite listar() e aperte Enter. A lista vai para a área de transferência.',
  'Cole a lista no campo acima. Os links valem por cerca de 3 horas.',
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
        <ol className="list-decimal space-y-2 pl-5 marker:text-muted-foreground">
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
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
