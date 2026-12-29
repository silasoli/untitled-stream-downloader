import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Run } from '@/lib/run'
import { RunSummary } from './run-summary'

const FOLDER = 'C:\\downloads\\TETO'
const VERIFICATION = 'O site pediu uma verificação, e o download parou. Tente de novo mais tarde.'

const runOf = (
  downloaded: number,
  skipped: number,
  failed: number,
  error: Run['error'] = null,
): Run => {
  const total = downloaded + skipped + failed
  return {
    state: 'finished',
    project: { name: 'TETO' },
    folder: FOLDER,
    tracks: [],
    counts: { total, finished: total, downloaded, skipped, failed },
    error,
    log: [],
  }
}

describe('RunSummary', () => {
  afterEach(cleanup)

  it.each([
    [9, 2, 1, '9 baixadas, 2 já existiam, 1 falhou'],
    [1, 1, 0, '1 baixada, 1 já existia, 0 falharam'],
    [0, 0, 2, '0 baixadas, 0 já existiam, 2 falharam'],
  ])('should tell %i, %i and %i tracks', (downloaded, skipped, failed, text) => {
    render(<RunSummary run={runOf(downloaded, skipped, failed)} />)
    expect(screen.getByText(text)).toBeTruthy()
  })

  it('should show the path of the folder, selectable and monospaced', () => {
    render(<RunSummary run={runOf(12, 0, 0)} />)
    const path = screen.getByText(FOLDER)

    expect(path.tagName).toBe('CODE')
    expect(path.className).toContain('select-all')
  })

  it('should show no reason for a run that got to the end', () => {
    render(<RunSummary run={runOf(9, 2, 1)} />)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('should tell first why a run ended early', () => {
    const { container } = render(
      <RunSummary run={runOf(1, 0, 2, { id: 'UNT-009', message: VERIFICATION })} />,
    )

    expect(screen.getByRole('alert').textContent).toBe(VERIFICATION)
    expect(container.textContent).toMatch(
      /^O site pediu uma verificação.*1 baixada, 0 já existiam, 2 falharam/,
    )
  })
})
