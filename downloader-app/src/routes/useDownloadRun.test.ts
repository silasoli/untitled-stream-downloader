import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDownloadRun } from './useDownloadRun'

class FakeEventSource extends EventTarget {
  static opened: FakeEventSource[] = []
  close = vi.fn()

  constructor(readonly url: string) {
    super()
    FakeEventSource.opened.push(this)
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
  })

  it('should follow the run that the API sends', () => {
    const { result } = renderHook(() => useDownloadRun())
    const [stream] = FakeEventSource.opened

    expect(stream.url).toBe('/api/downloads/events')
    expect(result.current.run).toBeNull()

    stream.send('run', JSON.stringify({ state: 'downloading' }))
    expect(result.current.run).toEqual({ state: 'downloading' })

    stream.send('ping', '{}')
    expect(result.current.run).toEqual({ state: 'downloading' })

    stream.send('run', JSON.stringify({ state: 'finished' }))
    expect(result.current.run).toEqual({ state: 'finished' })

    stream.send('run', 'null')
    expect(result.current.run).toBeNull()
  })

  it('should open one stream, and close it with the page', () => {
    const { rerender, unmount } = renderHook(() => useDownloadRun())
    rerender()
    expect(FakeEventSource.opened).toHaveLength(1)

    unmount()
    expect(FakeEventSource.opened[0].close).toHaveBeenCalledTimes(1)
  })
})
