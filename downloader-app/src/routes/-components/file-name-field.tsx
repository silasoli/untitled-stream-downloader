import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { NameFieldProps } from './download-form'

const NAME_ID = 'file-name'

export function FileNameField({ name, defaultName, onNameChange, disabled }: NameFieldProps) {
  return (
    <section className="space-y-4 self-start rounded-xl border bg-card p-4 shadow-card fit:space-y-2.5 fit:py-3">
      <h2 className="text-base font-semibold">Destino do Download</h2>
      <div className="min-w-0 space-y-2 fit:space-y-1.5">
        <Label htmlFor={NAME_ID}>Nome do arquivo</Label>
        <div className="relative">
          <Input
            id={NAME_ID}
            className="pr-12"
            value={name}
            placeholder={defaultName}
            autoComplete="off"
            spellCheck={false}
            disabled={disabled}
            onChange={(event) => onNameChange(event.target.value)}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
          >
            .zip
          </span>
        </div>
      </div>
    </section>
  )
}
