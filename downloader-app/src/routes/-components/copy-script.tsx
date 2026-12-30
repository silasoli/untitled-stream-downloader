import { Check, Copy } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useCopyScript } from '../useCopyScript'

interface CopyScriptProps {
  className?: string
  /** What comes beside the button. */
  children?: ReactNode
}

export function CopyScript({ className, children }: CopyScriptProps) {
  const { copyScript, isCopied, hasFailed } = useCopyScript()
  const Icon = isCopied ? Check : Copy

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button type="button" variant="outline" className={className} onClick={copyScript}>
          <Icon aria-hidden="true" />
          {isCopied ? 'Copiado' : 'Copiar script'}
        </Button>
        {children}
      </div>
      {hasFailed && (
        <p role="alert" className="text-destructive">
          Não foi possível copiar o script. Tente de novo.
        </p>
      )}
    </>
  )
}
