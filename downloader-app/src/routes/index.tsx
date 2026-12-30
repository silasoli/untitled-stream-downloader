import { createFileRoute } from '@tanstack/react-router'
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
  const isFinished = run?.state === 'finished'

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-16">
      <h1 className="text-3xl font-bold">Untitled stream download</h1>
      <DownloadForm
        isRunning={run?.state === 'downloading'}
        hasRun={run !== null}
        defaultPlace={defaultPlace}
      />
      <ListSteps hasRun={run !== null} />
      {isOffline && <OfflineNotice />}
      {run && (
        <>
          <RunProgress run={run} />
          {isFinished && (
            <RunSummary
              run={run}
              onRetryAll={retry}
              isRetrying={isRetrying}
              retryError={retryError}
            />
          )}
          <TrackList
            tracks={run.tracks}
            onRetry={isFinished ? retry : undefined}
            isRetrying={isRetrying}
          />
          <RunLog log={run.log} />
        </>
      )}
    </main>
  )
}
