import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Track, TrackState } from '@/lib/run'
import { TrackList } from './track-list'

const REASON = 'O áudio desta faixa não está em MP3.'

const track = (position: number, state: TrackState, reason: string | null = null): Track => ({
  position,
  title: `Track ${position}`,
  state,
  reason,
  canRetry: false,
})

describe('TrackList', () => {
  const rows = () => within(screen.getByRole('list', { name: 'Faixas' })).getAllByRole('listitem')

  afterEach(cleanup)

  it('should show each track in order, with its position and title', () => {
    render(<TrackList tracks={[track(1, 'downloaded'), track(2, 'queued')]} />)

    expect(rows()).toHaveLength(2)
    expect(within(rows()[0]).getByText('01')).toBeTruthy()
    expect(within(rows()[0]).getByText('Track 1')).toBeTruthy()
    expect(within(rows()[1]).getByText('02')).toBeTruthy()
    expect(within(rows()[1]).getByText('Track 2')).toBeTruthy()
  })

  it.each<[TrackState, string]>([
    ['queued', 'na fila'],
    ['downloading', 'baixando'],
    ['downloaded', 'baixada'],
    ['skipped', 'já existia'],
    ['failed', 'falhou'],
  ])('should show "%s" as an icon and the word "%s"', (state, word) => {
    render(<TrackList tracks={[track(1, state)]} />)
    const label = within(rows()[0]).getByText(word)

    expect(label.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('should animate only the track being downloaded', () => {
    render(<TrackList tracks={[track(1, 'downloading'), track(2, 'queued')]} />)

    expect(rows()[0].querySelector('.animate-spin')).not.toBeNull()
    expect(rows()[1].querySelector('.animate-spin')).toBeNull()
  })

  it('should show the reason of a failure in its own row', () => {
    render(<TrackList tracks={[track(1, 'failed', REASON), track(2, 'downloaded')]} />)

    expect(within(rows()[0]).getByText(REASON)).toBeTruthy()
    expect(within(rows()[1]).queryByText(REASON)).toBeNull()
  })

  it('should keep a long title whole for who hovers it', () => {
    const title = 'A very long title '.repeat(20).trim()
    render(<TrackList tracks={[{ ...track(1, 'queued'), title }]} />)

    expect(screen.getByText(title).title).toBe(title)
  })

  it('should tell a track with no title by its position', () => {
    render(<TrackList tracks={[{ ...track(2, 'queued'), title: ' ' }]} />)
    expect(screen.getByText('Faixa 2')).toBeTruthy()
  })

  describe('trying again', () => {
    const CUT = { ...track(2, 'failed', 'Cortado.'), canRetry: true }
    const buttons = () => screen.queryAllByRole<HTMLButtonElement>('button')

    it('should be offered only for the tracks that allow it', () => {
      const onRetry = vi.fn()
      render(<TrackList tracks={[track(1, 'failed', REASON), CUT]} onRetry={onRetry} />)

      expect(buttons()).toHaveLength(1)
      const button = within(rows()[1]).getByRole('button', { name: 'Tentar de novo: Track 2' })
      expect(button.textContent).toBe('Tentar de novo')
      fireEvent.click(button)
      expect(onRetry).toHaveBeenCalledExactlyOnceWith(2)
    })

    it('should not be offered while the run goes on', () => {
      render(<TrackList tracks={[CUT]} />)
      expect(buttons()).toEqual([])
    })

    it('should wait for the answer to the last click', () => {
      render(<TrackList tracks={[CUT]} onRetry={vi.fn()} isRetrying />)
      expect(buttons()[0].disabled).toBe(true)
    })
  })

  it('should follow the state of a track', () => {
    const { rerender } = render(<TrackList tracks={[track(1, 'downloading')]} />)
    rerender(<TrackList tracks={[track(1, 'downloaded')]} />)

    expect(screen.queryByText('baixando')).toBeNull()
    expect(screen.getByText('baixada')).toBeTruthy()
  })
})
