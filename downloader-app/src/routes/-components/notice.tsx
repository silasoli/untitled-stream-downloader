import { WifiOff } from 'lucide-react'

export function OfflineNotice() {
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-md bg-warning/15 px-3 py-2 text-sm text-warning-text"
    >
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      Sem conexão com o aplicativo. Tentando de novo...
    </p>
  )
}
