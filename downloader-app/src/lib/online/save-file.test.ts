import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveFile } from './save-file'

describe('saveFile', () => {
  const revoke = vi.fn()
  const create = vi.fn(() => 'blob:fake')

  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('should hand the file to the browser under its name, then let it go', () => {
    const clicked: { href: string; name: string }[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ href: this.href, name: this.download })
    })
    const file = new Blob(['zip'])
    saveFile(file, 'Verão.zip')

    expect(create).toHaveBeenCalledExactlyOnceWith(file)
    expect(clicked).toEqual([{ href: 'blob:fake', name: 'Verão.zip' }])
    expect(document.querySelector('a')).toBeNull()

    // The browser may still be reading it.
    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:fake')
  })
})
