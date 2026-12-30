import { useEffect, useState } from 'react'
import { readDefaultPlace } from '@/lib/api'

export function useDefaultPlace(): string {
  const [place, setPlace] = useState('')

  useEffect(() => {
    let isGone = false
    void readDefaultPlace().then((value) => {
      if (!isGone) setPlace(value)
    })
    return () => {
      isGone = true
    }
  }, [])

  return place
}
