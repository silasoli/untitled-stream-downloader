import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { DownloadForm } from './-components/download-form'
import { ListSteps, STEPS_ID } from './-components/list-steps'
import { OfflineNotice } from './-components/notice'
import { PageHeader } from './-components/page-header'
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
  const hasRun = run !== null
  const isRunning = run?.state === 'downloading'
  const isFinished = run?.state === 'finished'

  const [areStepsOpen, setAreStepsOpen] = useState(!hasRun)
  const [hadRun, setHadRun] = useState(hasRun)
  if (hadRun !== hasRun) {
    setHadRun(hasRun)
    setAreStepsOpen(!hasRun)
  }
  const toggleSteps = () => setAreStepsOpen(!areStepsOpen)
  const toggleStepsFromTop = () => {
    toggleSteps()
    if (areStepsOpen) return
    // Once open: they may be far below the bar.
    requestAnimationFrame(() =>
      document.getElementById(STEPS_ID)?.scrollIntoView?.({ block: 'nearest' }),
    )
  }
  const steps = (
    <ListSteps isOpen={areStepsOpen} onToggle={toggleSteps} isCompact={hasList || hasRun} />
  )

  return (
    <>
      <PageHeader
        isRunning={isRunning}
        isOffline={isOffline}
        areStepsOpen={areStepsOpen}
        onToggleSteps={toggleStepsFromTop}
      />
      <main className={cn('mx-auto max-w-7xl space-y-5 px-4 py-6', hasList && 'max-sm:pb-24')}>
        <DownloadForm
          isRunning={isRunning}
          hasRun={hasRun}
          defaultPlace={defaultPlace}
          onListChange={setHasList}
          steps={steps}
        />
        {!hasList && !hasRun && steps}
        {isOffline && <OfflineNotice />}
        {run && (
          <div className="grid gap-5 lg:grid-cols-[24rem_minmax(0,1fr)]">
            <div className="contents lg:sticky lg:top-5 lg:block lg:space-y-5 lg:self-start">
              <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4">
                <RunProgress run={run} />
                {isFinished && (
                  <RunSummary
                    run={run}
                    onRetryAll={retry}
                    isRetrying={isRetrying}
                    retryError={retryError}
                  />
                )}
              </section>
              {!hasList && <div className="min-w-0 max-lg:order-last">{steps}</div>}
            </div>
            <TrackList
              tracks={run.tracks}
              onRetry={isFinished ? retry : undefined}
              isRetrying={isRetrying}
              footer={<RunLog log={run.log} />}
            />
          </div>
        )}
      </main>
    </>
  )
}
