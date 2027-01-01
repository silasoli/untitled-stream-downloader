import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Run } from '@/lib/run'
import { RunProgress } from './run-progress'

const runOf = (finished: number, total: number, name = 'TETO'): Run => ({
  state: 'downloading',
  project: { name },
  folder: 'C:\\downloads\\TETO',
  tracks: [],
  counts: { total, finished, downloaded: finished, skipped: 0, failed: 0 },
  error: null,
  log: [],
  zip: null,
})

describe('RunProgress', () => {
  const bar = () => screen.getByRole('progressbar', { name: 'Progresso do download' })
  const filled = () => (bar().firstElementChild as HTMLElement).style.width

  afterEach(cleanup)

  it('should show the name of the project, the count and the bar', () => {
    render(<RunProgress run={runOf(4, 12)} />)

    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('TETO')
    expect(screen.getByText('4 de 12')).toBeTruthy()
    expect(bar().getAttribute('aria-valuemin')).toBe('0')
    expect(bar().getAttribute('aria-valuenow')).toBe('4')
    expect(bar().getAttribute('aria-valuemax')).toBe('12')
    expect(bar().getAttribute('aria-valuetext')).toBe('4 de 12')
    expect(parseFloat(filled())).toBeCloseTo(33.33, 1)
  })

  it.each([
    [0, '0 de 12', '0%'],
    [12, '12 de 12', '100%'],
  ])('should follow the run with %i finished', (finished, count, width) => {
    const { rerender } = render(<RunProgress run={runOf(6, 12)} />)
    rerender(<RunProgress run={runOf(finished, 12)} />)

    expect(screen.getByText(count)).toBeTruthy()
    expect(filled()).toBe(width)
  })
})
