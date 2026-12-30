import { useState } from 'react'

/** Also read by index.html, before the page is drawn. */
const STORAGE_KEY = 'untitled-theme'

export function useTheme() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'))

  const toggleTheme = () => {
    document.documentElement.classList.toggle('dark', !isDark)
    setIsDark(!isDark)
    try {
      localStorage.setItem(STORAGE_KEY, isDark ? 'light' : 'dark')
    } catch {
      // Without storage, the choice lasts until the page is closed.
    }
  }

  return { isDark, toggleTheme }
}
