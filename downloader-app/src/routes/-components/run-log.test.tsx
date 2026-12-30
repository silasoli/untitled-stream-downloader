import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { LogEntry } from '@/lib/run'
import { RunLog } from './run-log'

// No zone in the text, so it is read as local time wherever the tests run.
const entry = (second: number): LogEntry => ({
  time: `2026-12-29T09:05:0${second}`,
  text: `Baixando: Faixa ${second}`,
})
const entries = (count: number) => Array.from({ length: count }, (_, index) => entry(index + 1))

describe('RunLog', () => {
  const details = () => screen.getByText('Ver logs do sistema').closest('details')!
  const box = () => details().querySelector<HTMLElement>('[tabindex="0"]')!
  const open = () => {
    details().open = true
    fireEvent(details(), new Event('toggle'))
  }
  // jsdom has no layout.
  const setHeight = (scrollHeight: number) => {
    Object.defineProperty(box(), 'scrollHeight', { value: scrollHeight, configurable: true })
    Object.defineProperty(box(), 'clientHeight', { value: 200, configurable: true })
  }

  afterEach(cleanup)

  it('should start closed', () => {
    render(<RunLog log={entries(1)} />)
    expect(details().open).toBe(false)
  })

  it('should show the local time and the text of each entry, in order', () => {
    render(<RunLog log={entries(2)} />)
    const rows = within(details()).getAllByRole('listitem', { hidden: true })

    expect(rows.map(({ textContent }) => textContent)).toEqual([
      '09:05:01 Baixando: Faixa 1',
      '09:05:02 Baixando: Faixa 2',
    ])
  })

  it('should say that nothing ran yet when it is empty', () => {
    render(<RunLog log={[]} />)
    expect(within(details()).getByText('Nada foi baixado ainda.')).toBeTruthy()
  })

  it('should stay open when an entry arrives', () => {
    const { rerender } = render(<RunLog log={entries(1)} />)
    open()
    rerender(<RunLog log={entries(2)} />)

    expect(details().open).toBe(true)
    expect(screen.getByText('Baixando: Faixa 2')).toBeTruthy()
  })

  it('should open at the newest entry, and follow the next ones', () => {
    const { rerender } = render(<RunLog log={entries(1)} />)
    setHeight(500)
    open()
    expect(box().scrollTop).toBe(500)

    setHeight(520)
    rerender(<RunLog log={entries(2)} />)
    expect(box().scrollTop).toBe(520)
  })

  it('should not pull back who scrolled up, until they return to the end', () => {
    const { rerender } = render(<RunLog log={entries(1)} />)
    setHeight(500)
    open()

    fireEvent.scroll(box(), { target: { scrollTop: 100 } })
    rerender(<RunLog log={entries(2)} />)
    expect(box().scrollTop).toBe(100)

    fireEvent.scroll(box(), { target: { scrollTop: 300 } })
    setHeight(520)
    rerender(<RunLog log={entries(3)} />)
    expect(box().scrollTop).toBe(520)
  })
})
