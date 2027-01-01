import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDownloadRun } from './useDownloadRun'

class FakeEventSource extends EventTarget {
  static opened: FakeEventSource[] = []
  static readonly CLOSED = 2
  readyState = 1
  close = vi.fn()

  constructor(readonly url: string) {
    super()
    FakeEventSource.opened.push(this)
  }

  fail(readyState: number) {
    this.readyState = readyState
    act(() => void this.dispatchEvent(new Event('error')))
  }

  send(type: string, data: string) {
    act(() => void this.dispatchEvent(new MessageEvent(type, { data })))
  }
}

describe('useDownloadRun', () => {
  beforeEach(() => {
    FakeEventSource.opened = []
    vi.stubGlobal('EventSource', FakeEventSource)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('should follow the run that the API sends', () => {
    const { result } = renderHook(() => useDownloadRun())
    const [stream] = FakeEventSource.opened

    expect(stream.url).toBe('/api/downloads/events')
    expect(result.current.run).toBeNull()

    stream.send('run', JSON.stringify({ state: 'downloading' }))
    expect(result.current.run).toEqual({ state: 'downloading', zip: null })

    stream.send('ping', '{}')
    expect(result.current.run).toEqual({ state: 'downloading', zip: null })

    stream.send('run', JSON.stringify({ state: 'finished' }))
    expect(result.current.run).toEqual({ state: 'finished', zip: null })

    stream.send('run', 'null')
    expect(result.current.run).toBeNull()
  })

  it('should tell a lost contact until the next run, and keep the last one', () => {
    const { result } = renderHook(() => useDownloadRun())
    const [stream] = FakeEventSource.opened
    expect(result.current.isOffline).toBe(false)

    stream.send('run', JSON.stringify({ state: 'downloading' }))
    stream.fail(0)
    expect(result.current).toEqual({ run: { state: 'downloading', zip: null }, isOffline: true })

    stream.send('run', JSON.stringify({ state: 'finished' }))
    expect(result.current).toEqual({ run: { state: 'finished', zip: null }, isOffline: false })
  })

  it('should leave the retry to the browser while it is trying', () => {
    vi.useFakeTimers()
    renderHook(() => useDownloadRun())
    FakeEventSource.opened[0].fail(0)
    act(() => void vi.advanceTimersByTime(60_000))

    expect(FakeEventSource.opened).toHaveLength(1)
  })

  it('should open another stream once the browser gives up', () => {
    vi.useFakeTimers()
    const { result, unmount } = renderHook(() => useDownloadRun())
    FakeEventSource.opened[0].fail(2)
    act(() => void vi.advanceTimersByTime(3_000))
    expect(FakeEventSource.opened).toHaveLength(2)
    expect(result.current.isOffline).toBe(true)

    FakeEventSource.opened[1].send('run', 'null')
    expect(result.current.isOffline).toBe(false)

    FakeEventSource.opened[1].fail(2)
    unmount()
    vi.advanceTimersByTime(60_000)
    expect(FakeEventSource.opened).toHaveLength(2)
  })

  it('should open one stream, and close it with the page', () => {
    const { rerender, unmount } = renderHook(() => useDownloadRun())
    rerender()
    expect(FakeEventSource.opened).toHaveLength(1)

    unmount()
    expect(FakeEventSource.opened[0].close).toHaveBeenCalledTimes(1)
  })
})
