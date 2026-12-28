import { useEffect, useState } from 'react'

/** A value that only changes after it stopped changing for a moment, so a search is asked once and not at every letter. */
export function useDelayed<T>(value: T, milliseconds = 300): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), milliseconds)
    return () => clearTimeout(timer)
  }, [value, milliseconds])
  return settled
}
