import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ProjectList } from '@/lib/project-list'
import { useLocalDownloader } from './useLocalDownloader'

const DEFAULT = 'C:\\app\\downloads'
const LIST: ProjectList = {
  project: 'TETO',
  id: 'abc123',
  tracks: [{ position: 1, id: 'trck_1', title: 'Track 1', file: 'a1.mp3', url: 'one' }],
}

describe('useLocalDownloader', () => {
  let stream: EventTarget
  let request: ReturnType<typeof vi.fn>

  const open = async () => {
    const { result } = renderHook(() => useLocalDownloader())
    await waitFor(() => expect(result.current.place.value).toBe(DEFAULT))
    request.mockClear()
    return result
  }
  const send = (run: object | null) =>
    act(() => void stream.dispatchEvent(new MessageEvent('run', { data: JSON.stringify(run) })))
  const sent = () => JSON.parse(request.mock.calls[0][1].body)

  beforeEach(() => {
    stream = Object.assign(new EventTarget(), { close: () => undefined })
    const FakeEventSource = Object.assign(
      function () {
        return stream
      },
      { CLOSED: 2 },
    )
    vi.stubGlobal('EventSource', FakeEventSource)
    request = vi.fn(async () => Response.json({ place: DEFAULT }))
    vi.stubGlobal('fetch', request)
  })

  afterEach(() => {
    cleanup()
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('should follow the run of the API', async () => {
    const downloader = await open()
    expect(downloader.current).toMatchObject({ run: null, isOffline: false })

    send({ state: 'downloading' })
    expect(downloader.current.run).toEqual({ state: 'downloading', zip: null })

    act(() => void stream.dispatchEvent(new Event('error')))
    expect(downloader.current.isOffline).toBe(true)
  })

  it('should start in the written place, then remember it', async () => {
    const downloader = await open()
    act(() => downloader.current.place.change(' D:\\Músicas '))
    let isAccepted = false
    await act(async () => {
      isAccepted = await downloader.current.start.start(LIST, ['trck_1'], 'Verão')
    })

    expect(isAccepted).toBe(true)
    expect(sent()).toMatchObject({
      selected: ['trck_1'],
      place: 'D:\\Músicas',
      folderName: 'Verão',
    })
    expect(downloader.current.place.value).toBe('D:\\Músicas')
  })

  it('should keep the written place, and not remember it, after a refusal', async () => {
    const downloader = await open()
    request.mockResolvedValueOnce(
      Response.json({ id: 'DWN-007', message: 'Escreva o caminho.' }, { status: 422 }),
    )
    act(() => downloader.current.place.change('Músicas'))
    await act(async () => void (await downloader.current.start.start(LIST, ['trck_1'])))

    expect(downloader.current.start.error).toBe('Escreva o caminho.')
    expect(downloader.current.place.value).toBe('Músicas')
    expect(localStorage.length).toBe(0)
  })

  it('should ask the API to clear only when there is a run, and forget the written place', async () => {
    const downloader = await open()
    request.mockImplementation(async () => new Response(null, { status: 204 }))
    act(() => downloader.current.place.change('D:\\Músicas'))
    await act(() => downloader.current.clear.clear())
    expect(request).not.toHaveBeenCalled()
    expect(downloader.current.place.value).toBe(DEFAULT)

    send({ state: 'finished' })
    await act(() => downloader.current.clear.clear())
    expect(request).toHaveBeenCalledExactlyOnceWith('/api/downloads', { method: 'DELETE' })
  })

  it('should try a track again', async () => {
    const downloader = await open()
    await act(() => downloader.current.retry.retry(2))
    expect(request.mock.calls[0][0]).toBe('/api/downloads/retry')
    expect(sent()).toEqual({ position: 2 })
  })
})
