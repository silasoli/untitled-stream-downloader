import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import page from '../../index.html?raw'
import { useTheme } from './useTheme'

describe('useTheme', () => {
  const root = document.documentElement
  const isDarkPage = () => root.classList.contains('dark')
  /** What the page does before anything is drawn. */
  const load = () => {
    root.className = /<html[^>]*class="([^"]*)"/.exec(page)?.[1] ?? ''
    new Function(/<script>([\s\S]*?)<\/script>/.exec(page)![1])()
  }

  beforeEach(() => localStorage.clear())
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    root.className = ''
  })

  it('should start dark', () => {
    load()
    expect(isDarkPage()).toBe(true)
    expect(renderHook(useTheme).result.current.isDark).toBe(true)
  })

  it('should change to the light theme and back, and keep the last one after a reload', () => {
    load()
    const { result } = renderHook(useTheme)

    act(() => result.current.toggleTheme())
    expect(result.current.isDark).toBe(false)
    load()
    expect(isDarkPage()).toBe(false)

    act(() => result.current.toggleTheme())
    expect(result.current.isDark).toBe(true)
    load()
    expect(isDarkPage()).toBe(true)
  })

  it('should still work where nothing can be stored', () => {
    const fail = () => {
      throw new Error('denied')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(fail)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(fail)
    load()
    const { result } = renderHook(useTheme)

    act(() => result.current.toggleTheme())
    expect(isDarkPage()).toBe(false)
  })
})
