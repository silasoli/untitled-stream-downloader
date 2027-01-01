import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { DestinationFields } from './-components/destination-fields'
import { DownloadForm } from './-components/download-form'
import { FileNameField } from './-components/file-name-field'
import { ListSteps, STEPS_ID } from './-components/list-steps'
import { OfflineNotice } from './-components/notice'
import { PageHeader } from './-components/page-header'
import { RunLog } from './-components/run-log'
import { RunProgress } from './-components/run-progress'
import { RunSummary } from './-components/run-summary'
import { TrackList } from './-components/track-list'
import { useDownloader } from './useDownloader'

export const Route = createFileRoute('/')({ component: HomeComponent })

function HomeComponent() {
  const { run, isOffline, start, retry: retrying, clear, place, describeTarget } = useDownloader()
  const { retry, isRetrying, error: retryError } = retrying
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
    <div className={cn((hasList || hasRun) && 'fit:flex fit:h-dvh fit:flex-col')}>
      <PageHeader areStepsOpen={areStepsOpen} onToggleSteps={toggleStepsFromTop} />
      <main
        className={cn(
          'mx-auto w-full max-w-7xl space-y-5 px-4 py-6 fit:space-y-4 fit:py-4',
          (hasList || hasRun) && 'fit:flex fit:min-h-0 fit:flex-1 fit:flex-col',
          hasList && 'max-sm:pb-24',
        )}
      >
        <DownloadForm
          isRunning={isRunning}
          hasRun={hasRun}
          start={start}
          clear={clear}
          describeTarget={describeTarget}
          renderTarget={(name) =>
            place ? (
              <DestinationFields
                place={place.value}
                defaultPlace={place.defaultValue}
                onPlaceChange={place.change}
                {...name}
              />
            ) : (
              <FileNameField {...name} />
            )
          }
          onListChange={setHasList}
          steps={steps}
        />
        {!hasList && !hasRun && steps}
        {isOffline && <OfflineNotice />}
        {run && (
          <div
            className={cn(
              'grid gap-5 lg:grid-cols-[25rem_minmax(0,1fr)]',
              hasList
                ? 'fit:h-full fit:shrink-0 fit:grid-rows-[minmax(0,1fr)] fit:pb-4'
                : 'fit:min-h-0 fit:flex-1 fit:grid-rows-[minmax(0,1fr)]',
            )}
          >
            <div className="contents lg:block lg:space-y-5 fit:-mr-3 fit:space-y-3 fit:overflow-y-auto fit:pr-3 fit:[scrollbar-width:thin]">
              <section className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-card fit:space-y-3 fit:py-3">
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
    </div>
  )
}
