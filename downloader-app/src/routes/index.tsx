import { createFileRoute } from '@tanstack/react-router'
import { DownloadForm } from './-components/download-form'
import { useDownloadRun } from './useDownloadRun'

export const Route = createFileRoute('/')({ component: HomeComponent })

function HomeComponent() {
  const { run } = useDownloadRun()

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-16">
      <h1 className="text-3xl font-bold">Untitled Downloader</h1>
      <DownloadForm isRunning={run?.state === 'downloading'} />
    </main>
  )
}
