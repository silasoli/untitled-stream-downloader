import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const PLACE_ID = 'place'
const NAME_ID = 'folder-name'

interface DestinationFieldsProps {
  place: string
  defaultPlace: string
  onPlaceChange: (place: string) => void
  name: string
  defaultName: string
  onNameChange: (name: string) => void
  disabled?: boolean
}

export function DestinationFields({
  place,
  defaultPlace,
  onPlaceChange,
  name,
  defaultName,
  onNameChange,
  disabled,
}: DestinationFieldsProps) {
  return (
    <section className="grid gap-4 self-start rounded-xl border bg-card p-4 shadow-card fit:gap-2.5 fit:py-3 sm:grid-cols-2 lg:grid-cols-1">
      <h2 className="text-base font-semibold sm:col-span-full">Destino do Download</h2>
      <div className="min-w-0 space-y-2 fit:space-y-1.5">
        <Label htmlFor={PLACE_ID}>Salvar em</Label>
        <Input
          id={PLACE_ID}
          value={place}
          placeholder={defaultPlace}
          title={place}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          onChange={(event) => onPlaceChange(event.target.value)}
        />
      </div>
      <div className="min-w-0 space-y-2 fit:space-y-1.5">
        <Label htmlFor={NAME_ID}>Nome da pasta</Label>
        <Input
          id={NAME_ID}
          value={name}
          placeholder={defaultName}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          onChange={(event) => onNameChange(event.target.value)}
        />
      </div>
    </section>
  )
}
