import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
    zip: null,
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

  describe('trying again', () => {
    const runWith = (...retriable: boolean[]): Run => ({
      ...runOf(0, 0, retriable.length),
      tracks: retriable.map((canRetry, index) => ({
        position: index + 1,
        title: 'Track',
        state: 'failed',
        reason: 'Motivo.',
        canRetry,
      })),
    })

    it('should have one button for every track that allows it', () => {
      const onRetryAll = vi.fn()
      render(<RunSummary run={runWith(true, false, true)} onRetryAll={onRetryAll} />)

      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo as 2 faixas' }))
      expect(onRetryAll).toHaveBeenCalledExactlyOnceWith()
    })

    it('should leave a single track to its own button', () => {
      render(<RunSummary run={runWith(true, false)} onRetryAll={vi.fn()} />)
      expect(screen.queryByRole('button')).toBeNull()
    })

    it.each([
      [[true, false, true], 'Outra faixa não pode ser tentada de novo. O motivo está nela.'],
      [
        [true, false, false],
        'Outras 2 faixas não podem ser tentadas de novo. O motivo está em cada uma.',
      ],
    ])('should tell how many cannot be tried again', (retriable, text) => {
      render(<RunSummary run={runWith(...retriable)} onRetryAll={vi.fn()} />)
      expect(screen.getByText(text)).toBeTruthy()
    })

    it.each([[[true, true]], [[false, false]]])(
      'should not count them when all the failed tracks are alike',
      (retriable) => {
        render(<RunSummary run={runWith(...retriable)} onRetryAll={vi.fn()} />)
        expect(screen.queryByText(/^Outra/)).toBeNull()
      },
    )

    it('should wait for the answer to the last click', () => {
      render(<RunSummary run={runWith(true, true)} onRetryAll={vi.fn()} isRetrying />)
      expect(screen.getByRole<HTMLButtonElement>('button').disabled).toBe(true)
    })

    it('should tell why a new try was refused', () => {
      render(<RunSummary run={runWith(true)} onRetryAll={vi.fn()} retryError="Recusado." />)
      expect(screen.getByRole('alert').textContent).toBe('Recusado.')
    })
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
