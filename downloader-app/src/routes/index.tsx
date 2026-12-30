import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import logo from '@/assets/logo.svg'
import { cn } from '@/lib/utils'
import { DownloadForm } from './-components/download-form'
import { ListSteps } from './-components/list-steps'
import { OfflineNotice } from './-components/notice'
import { RunLog } from './-components/run-log'
import { RunProgress } from './-components/run-progress'
import { RunSummary } from './-components/run-summary'
import { TrackList } from './-components/track-list'
import { useDefaultPlace } from './useDefaultPlace'
import { useDownloadRun } from './useDownloadRun'
import { useRetryTracks } from './useRetryTracks'

export const Route = createFileRoute('/')({ component: HomeComponent })

function HomeComponent() {
  const { run, isOffline } = useDownloadRun()
  const { retry, isRetrying, error: retryError } = useRetryTracks(run)
  const defaultPlace = useDefaultPlace()
  const [hasList, setHasList] = useState(false)
  const isFinished = run?.state === 'finished'

  return (
    <main
      className={cn('mx-auto max-w-6xl space-y-5 px-4 py-8 sm:py-12', hasList && 'max-sm:pb-24')}
    >
      <header className="flex items-center gap-3">
        <img src={logo} alt="" className="size-10" />
        <h1 className="text-2xl font-bold sm:text-3xl">Untitled stream download</h1>
      </header>
      <DownloadForm
        isRunning={run?.state === 'downloading'}
        hasRun={run !== null}
        defaultPlace={defaultPlace}
        onListChange={setHasList}
      />
      <ListSteps isOpen={run === null && !hasList} />
      {isOffline && <OfflineNotice />}
      {run && (
        <div className="grid gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <section className="min-w-0 space-y-4 self-start rounded-xl border bg-card p-4 lg:sticky lg:top-5">
            <RunProgress run={run} />
            {isFinished && (
              <RunSummary
                run={run}
                onRetryAll={retry}
                isRetrying={isRetrying}
                retryError={retryError}
              />
            )}
            <RunLog log={run.log} />
          </section>
          <TrackList
            tracks={run.tracks}
            onRetry={isFinished ? retry : undefined}
            isRetrying={isRetrying}
          />
        </div>
      )}
    </main>
  )
}
