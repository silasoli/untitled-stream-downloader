import { useState } from 'react'
import { readLastPlace, rememberPlace } from '@/lib/last-place'
import { useDefaultPlace } from './useDefaultPlace'

/** Where the API saves the files. */
export function usePlace() {
  const defaultValue = useDefaultPlace()
  // Null until the user writes, so that an emptied field stays empty.
  const [written, setWritten] = useState<string | null>(null)
  const value = written ?? (readLastPlace() || defaultValue)

  return {
    value,
    defaultValue,
    change: setWritten,
    forgetWritten: () => setWritten(null),
    remember: () => {
      rememberPlace(value.trim() === defaultValue ? '' : value.trim())
      setWritten(null)
    },
    folderOf: (name: string) => joinFolder(value.trim() || defaultValue, name),
  }
}

function joinFolder(place: string, name: string): string {
  return place && `${place.replace(/[\\/]+$/, '')}\\${name}`
}
