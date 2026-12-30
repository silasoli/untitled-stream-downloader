import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Run, Track } from '@/lib/run'
import { routeTree } from '@/routeTree.gen'

const FOLDER = 'C:\\downloads\\TETO'
const NOT_MP3 = 'O áudio desta faixa não está em MP3.'
const VERIFICATION = 'O site pediu uma verificação, e o download parou. Tente de novo mais tarde.'

const OFFLINE = 'Sem conexão com o aplicativo. Tentando de novo...'

let stream: EventTarget

const track = (position: number, state: Track['state'], reason: string | null = null): Track => ({
  position,
  title: `Track ${position}`,
  state,
  reason,
  canRetry: false,
})

const DOWNLOADING: Run = {
  state: 'downloading',
  project: { name: 'TETO' },
  folder: FOLDER,
  tracks: [
    track(1, 'downloaded'),
    track(2, 'failed', NOT_MP3),
    track(3, 'downloading'),
    track(4, 'queued'),
  ],
  counts: { total: 4, finished: 2, downloaded: 1, skipped: 0, failed: 1 },
  error: null,
  log: [{ time: '2026-12-29T15:00:00.000Z', text: 'Baixando: Track 3' }],
}
const FINISHED: Run = {
  ...DOWNLOADING,
  state: 'finished',
  tracks: [
    track(1, 'downloaded'),
    track(2, 'failed', NOT_MP3),
    track(3, 'downloaded'),
    track(4, 'skipped'),
  ],
  counts: { total: 4, finished: 4, downloaded: 2, skipped: 1, failed: 1 },
}
const SUMMARY = '2 baixadas, 1 já existia, 1 falhou'

describe('the page', () => {
  const openPage = async () => {
    const history = createMemoryHistory({ initialEntries: ['/'] })
    render(<RouterProvider router={createRouter({ routeTree, history })} />)
    await screen.findByRole('heading', { level: 1, name: 'Untitled stream download' })
  }
  const send = (run: Run | null) =>
    act(() => void stream.dispatchEvent(new MessageEvent('run', { data: JSON.stringify(run) })))
  const field = () =>
    screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Cole aqui a lista do projeto ou JSON...',
    })
  const button = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Baix/ })
  const steps = () => document.querySelector<HTMLDetailsElement>('#list-steps')!
  const expectNoRun = () => {
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.queryByRole('list', { name: 'Faixas' })).toBeNull()
    expect(screen.queryByText('Ver logs do sistema')).toBeNull()
    expect(screen.queryByText(FOLDER)).toBeNull()
  }
  const isBefore = (first: Element, second: Element) =>
    !!(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)

  beforeEach(() => {
    stream = Object.assign(new EventTarget(), { close: () => undefined })
    const FakeEventSource = Object.assign(
      function () {
        return stream
      },
      { CLOSED: 2 },
    )
    vi.stubGlobal('EventSource', FakeEventSource)
    vi.stubGlobal('scrollTo', () => undefined)
    vi.stubGlobal('fetch', async () => Response.json({ place: '' }))
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('should show only the form and the open steps when nothing ran yet', async () => {
    await openPage()
    send(null)

    expect(field().disabled).toBe(false)
    expect(button().textContent).toBe('Baixar projeto')
    expect(steps().open).toBe(true)
    expect(isBefore(field(), steps())).toBe(true)
    expectNoRun()
  })

  it('should tell the state of the app at the top', async () => {
    await openPage()
    send(null)
    expect(screen.getByText('Pronto')).toBeTruthy()
    send(DOWNLOADING)
    expect(screen.getByText('Baixando')).toBeTruthy()
    act(() => void stream.dispatchEvent(new Event('error')))
    expect(screen.getByText('Sem conexão')).toBeTruthy()
  })

  it('should change the theme from the top', async () => {
    document.documentElement.classList.add('dark')
    await openPage()
    fireEvent.click(screen.getByRole('button', { name: 'Usar o tema claro' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Usar o tema escuro' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('should open and close the steps from the top', async () => {
    await openPage()
    send(null)
    const top = screen.getByRole('button', { name: 'Como conseguir a lista' })
    expect(top.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(top)
    expect(steps().open).toBe(false)
    expect(top.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(top)
    expect(steps().open).toBe(true)

    send(DOWNLOADING)
    expect(steps().open).toBe(false)
  })

  it('should offer the default place of the app', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ place: 'C:\\app\\downloads' }))
    await openPage()
    const list = {
      project: 'TETO',
      id: 'abc123',
      tracks: [{ position: 1, id: 't1', title: 'A', file: 'a.mp3', url: 'link' }],
    }
    const clipboardData = { getData: () => JSON.stringify(list) }
    fireEvent(field(), createEvent.paste(field(), { clipboardData }))

    expect(await screen.findByDisplayValue('C:\\app\\downloads')).toBeTruthy()
    expect(steps().open).toBe(true)
    expect(steps().querySelector('img')).toBeNull()
  })

  it('should show the progress, the tracks and the log during a run', async () => {
    await openPage()
    send(DOWNLOADING)

    expect(field().disabled).toBe(true)
    expect(button().disabled).toBe(true)
    expect(button().textContent).toBe('Baixando...')
    expect(screen.getByRole('heading', { level: 2, name: 'TETO' })).toBeTruthy()
    expect(screen.getByText('2 de 4')).toBeTruthy()
    for (const word of ['baixada', 'falhou', 'baixando', 'na fila', NOT_MP3]) {
      expect(screen.getByText(word)).toBeTruthy()
    }
    expect(steps().open).toBe(false)
    expect(isBefore(screen.getByRole('progressbar'), steps())).toBe(true)
    expect(screen.getByText('Ver logs do sistema').closest('details')!.open).toBe(false)
    expect(screen.queryByText(FOLDER)).toBeNull()
  })

  it('should show the summary between the bar and the tracks at the end', async () => {
    await openPage()
    send(DOWNLOADING)
    send(FINISHED)

    expect(field().disabled).toBe(false)
    expect(field().value).toBe('')
    expect(button().textContent).toBe('Baixar projeto')
    expect(screen.getByText('4 de 4')).toBeTruthy()
    expect(screen.getByText(FOLDER)).toBeTruthy()
    expect(screen.getByText('já existia')).toBeTruthy()
    const summary = screen.getByText(SUMMARY)
    const tracks = screen.getByRole('list', { name: 'Faixas' })
    expect(isBefore(screen.getByRole('progressbar'), summary)).toBe(true)
    expect(isBefore(summary, tracks)).toBe(true)
    expect(isBefore(tracks, screen.getByText('Ver logs do sistema'))).toBe(true)
  })

  it('should tell why a run ended early', async () => {
    await openPage()
    send({ ...FINISHED, error: { id: 'UNT-009', message: VERIFICATION } })
    expect(screen.getByRole('alert').textContent).toBe(VERIFICATION)
  })

  it('should keep the last run when a list is refused', async () => {
    await openPage()
    send(FINISHED)
    fireEvent(field(), createEvent.paste(field(), { clipboardData: { getData: () => 'other' } }))

    expect(screen.getByRole('alert').textContent).toMatch(/^Isso não parece uma lista/)
    expect(screen.getByText(SUMMARY)).toBeTruthy()
    expect(screen.getByText('Ver logs do sistema')).toBeTruthy()
  })

  it('should tell a lost contact above the last known state, until it is back', async () => {
    await openPage()
    send(DOWNLOADING)
    expect(screen.queryByText(OFFLINE)).toBeNull()

    act(() => void stream.dispatchEvent(new Event('error')))
    const notice = screen.getByText(OFFLINE)
    expect(isBefore(field(), notice)).toBe(true)
    expect(isBefore(notice, screen.getByRole('progressbar'))).toBe(true)
    expect(screen.getByText('2 de 4')).toBeTruthy()

    send(FINISHED)
    expect(screen.queryByText(OFFLINE)).toBeNull()
    expect(screen.getByText(SUMMARY)).toBeTruthy()
  })

  it('should go back to the start when the last run is cleared', async () => {
    const request = vi.fn(async () => new Response(null, { status: 204 }))
    await openPage()
    vi.stubGlobal('fetch', request)
    send(FINISHED)
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Limpar' })))
    expect(request).toHaveBeenCalledTimes(1)

    send(null)
    expectNoRun()
    expect(steps().open).toBe(true)
    expect(screen.queryByRole('button', { name: 'Limpar' })).toBeNull()
  })

  describe('trying again', () => {
    const CUT = { ...track(2, 'failed', 'Cortado.'), canRetry: true }
    const ONE_CUT: Run = { ...FINISHED, tracks: [track(1, 'downloaded'), CUT] }
    const TWO_CUT: Run = { ...FINISHED, tracks: [{ ...CUT, position: 1 }, CUT] }
    const click = (name: string) =>
      act(async () => void fireEvent.click(screen.getByRole('button', { name })))
    const answerWith = (status: number, body: unknown) => {
      const request = vi.fn(async (_address: string, _options: RequestInit) =>
        Response.json(body, { status }),
      )
      vi.stubGlobal('fetch', request)
      return request
    }

    it('should ask for the clicked track, then follow the run', async () => {
      await openPage()
      const request = answerWith(202, DOWNLOADING)
      send(ONE_CUT)
      await click('Tentar de novo: Track 2')

      expect(request).toHaveBeenCalledTimes(1)
      expect(request.mock.calls[0][0]).toBe('/api/downloads/retry')
      expect(request.mock.calls[0][1].body).toBe('{"position":2}')

      send({ ...DOWNLOADING, tracks: ONE_CUT.tracks })
      expect(screen.queryByRole('button', { name: /^Tentar de novo/ })).toBeNull()
    })

    it('should ask for every track at once', async () => {
      await openPage()
      const request = answerWith(202, DOWNLOADING)
      send(TWO_CUT)
      await click('Tentar de novo as 2 faixas')

      expect(request.mock.calls[0][1].body).toBe('{}')
    })

    it('should tell why it was refused, until the run changes', async () => {
      answerWith(422, { id: 'DWN-006', message: 'Não há faixa.' })
      await openPage()
      send(ONE_CUT)
      await click('Tentar de novo: Track 2')
      expect(screen.getByRole('alert').textContent).toBe('Não há faixa.')

      send(DOWNLOADING)
      send(FINISHED)
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })

  it('should replace the last run with the next one', async () => {
    await openPage()
    send(FINISHED)
    send({ ...DOWNLOADING, project: { name: 'Outro' } })

    expect(screen.getByRole('heading', { level: 2, name: 'Outro' })).toBeTruthy()
    expect(screen.queryByText(SUMMARY)).toBeNull()
  })
})
