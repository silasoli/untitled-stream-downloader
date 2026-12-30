import { WifiOff } from 'lucide-react'

export function OfflineNotice() {
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg border border-yellow-500/50 bg-yellow-500/10 px-3 py-2 text-sm text-yellow-300"
    >
      <WifiOff aria-hidden="true" className="size-4 shrink-0" />
      Sem conexão com o aplicativo. Tentando de novo...
    </p>
  )
}
