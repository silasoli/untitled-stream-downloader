import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ListedTrack } from '@/lib/project-list'
import { TrackPicker } from './track-picker'

const SECRET = 'secret-token'

const track = (position: number, overrides: Partial<ListedTrack> = {}): ListedTrack => ({
  position,
  id: `trck_${position}`,
  title: `Track ${position}`,
  file: `a${position}.mp3`,
  url: `https://sb.untitled.stream/a${position}.mp3?token=${SECRET}`,
  ...overrides,
})

const THREE = [track(1), track(2), track(3)]
const ALL = THREE.map(({ id }) => id)

describe('TrackPicker', () => {
  const onChange = vi.fn()

  function Page({ tracks, chosen }: { tracks: ListedTrack[]; chosen: string[] }) {
    const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set(chosen))
    return (
      <TrackPicker
        tracks={tracks}
        selectedIds={selectedIds}
        onChange={(ids) => {
          onChange([...ids])
          setSelectedIds(ids)
        }}
      />
    )
  }

  const show = (tracks = THREE, chosen = tracks.map(({ id }) => id)) =>
    render(<Page tracks={tracks} chosen={chosen} />)
  const rows = () =>
    within(screen.getByRole('list', { name: 'Faixas para baixar' })).getAllByRole('listitem')
  const boxOf = (row: HTMLElement) => within(row).getByRole<HTMLInputElement>('checkbox')
  const checked = () => rows().map((row) => boxOf(row).checked)
  const master = () => screen.getByRole<HTMLInputElement>('checkbox', { name: 'Todas as faixas' })

  afterEach(() => {
    cleanup()
    onChange.mockReset()
  })

  it('should list the tracks in order, with position, title and what is chosen', () => {
    show(THREE, ['trck_1', 'trck_3'])

    expect(rows().map(({ textContent }) => textContent)).toEqual([
      '01Track 1com link',
      '02Track 2com link',
      '03Track 3com link',
    ])
    expect(checked()).toEqual([true, false, true])
    expect(screen.getByText('2 de 3 selecionadas')).toBeTruthy()
  })

  it('should count a project of one track in the singular', () => {
    show([track(1)])
    expect(screen.getByText('1 de 1 selecionada')).toBeTruthy()
  })

  it('should choose and leave out a track by a click on its title', () => {
    show()

    fireEvent.click(screen.getByText('Track 2'))
    expect(onChange).toHaveBeenLastCalledWith(['trck_1', 'trck_3'])
    expect(checked()).toEqual([true, false, true])

    fireEvent.click(screen.getByText('Track 2'))
    expect(checked()).toEqual([true, true, true])
  })

  it('should leave out all the tracks, and choose them all again', () => {
    show()
    expect(master().checked).toBe(true)

    fireEvent.click(master())
    expect(onChange).toHaveBeenLastCalledWith([])
    expect(screen.getByText('0 de 3 selecionadas')).toBeTruthy()

    fireEvent.click(master())
    expect(onChange).toHaveBeenLastCalledWith(ALL)
  })

  it('should show that only some are chosen, and then choose them all', () => {
    show(THREE, ['trck_2'])
    expect(master().checked).toBe(false)
    expect(master().indeterminate).toBe(true)

    fireEvent.click(master())
    expect(onChange).toHaveBeenLastCalledWith(ALL)
    expect(master().indeterminate).toBe(false)
  })

  it('should tell which tracks have no link, and let them be chosen', () => {
    show([track(1), track(2, { url: null })])

    expect(within(rows()[0]).getByText('com link')).toBeTruthy()
    expect(within(rows()[1]).getByText('sem link (falta áudio)')).toBeTruthy()
    expect(boxOf(rows()[1]).disabled).toBe(false)
  })

  it('should name a track with no title by its position', () => {
    show([track(1), track(2, { title: '  ' })])
    expect(within(rows()[1]).getByText('Faixa 2')).toBeTruthy()
  })

  it('should block every choice while disabled', () => {
    render(<TrackPicker tracks={THREE} selectedIds={new Set(ALL)} onChange={onChange} disabled />)

    const boxes = screen.getAllByRole<HTMLInputElement>('checkbox')
    expect(boxes).toHaveLength(4)
    expect(boxes.every((box) => box.matches(':disabled'))).toBe(true)
  })

  it('should never hold a link', () => {
    const { container } = show()
    expect(container.innerHTML).not.toContain(SECRET)
  })
})
