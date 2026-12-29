import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Track, TrackState } from '@/lib/run'
import { TrackList } from './track-list'

const REASON = 'O áudio desta faixa não está em MP3.'

const track = (position: number, state: TrackState, reason: string | null = null): Track => ({
  position,
  title: `Track ${position}`,
  state,
  reason,
})

describe('TrackList', () => {
  const rows = () => within(screen.getByRole('list', { name: 'Faixas' })).getAllByRole('listitem')

  afterEach(cleanup)

  it('should show each track in order, with its position and title', () => {
    render(<TrackList tracks={[track(1, 'downloaded'), track(2, 'queued')]} />)

    expect(rows()).toHaveLength(2)
    expect(within(rows()[0]).getByText('1')).toBeTruthy()
    expect(within(rows()[0]).getByText('Track 1')).toBeTruthy()
    expect(within(rows()[1]).getByText('2')).toBeTruthy()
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

  it('should follow the state of a track', () => {
    const { rerender } = render(<TrackList tracks={[track(1, 'downloading')]} />)
    rerender(<TrackList tracks={[track(1, 'downloaded')]} />)

    expect(screen.queryByText('baixando')).toBeNull()
    expect(screen.getByText('baixada')).toBeTruthy()
  })
})
