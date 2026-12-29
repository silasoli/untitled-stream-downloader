import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({ component: HomeComponent })

function HomeComponent() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-bold">Untitled Downloader</h1>
    </main>
  )
}
