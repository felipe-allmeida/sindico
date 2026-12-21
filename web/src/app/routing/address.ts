import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/** A value written in the address: the empty text, `null` and `undefined` take the key out of it. */
export type AddressValue = string | number | null | undefined

export type AddressChange = {
  /** Keeps the page in the address, for a filter that looks only at the records of the page on the screen. */
  keepPage?: boolean
  /** Starts the address from nothing, so the keys of another tab do not follow the person into this one. */
  clear?: boolean
  /** Adds an entry to the history, so the back button returns to where the person was, as with a tab. */
  push?: boolean
}

export type Address = {
  /** The text of a key, or the empty text when the address does not have it. */
  text: (key: string) => string
  /** The value of a key when it is one of the allowed ones; anything else, including a malformed link, is the fallback. */
  oneOf: <T extends string>(key: string, allowed: readonly T[], fallback: T) => T
  /** The page in the address, from 1; a missing or malformed page is the first. */
  page: number
  /** Writes the values given and keeps every other key, going back to the first page unless a page is given. */
  change: (values: Record<string, AddressValue>, options?: AddressChange) => void
}

/** The page written in an address; anything that is not a whole number above 1 is the first page. */
export function pageOf(text: string | null): number {
  const page = Number(text)
  return Number.isInteger(page) && page > 1 ? page : 1
}

/**
 * The filters, the search and the page of a screen, kept in the address so a reload, a shared link or the back button
 * opens the screen as the person left it.
 * @remarks The address is the only place the filters live: the screen reads them on every render. Empty values and the
 * first page stay out of the address, so a screen without filters has a clean one. A change replaces the history entry
 * unless asked otherwise, so typing a search does not fill the back button with one entry per letter.
 */
export function useAddress(): Address {
  const [params, setParams] = useSearchParams()

  const change = useCallback((values: Record<string, AddressValue>, options: AddressChange = {}) => {
    setParams((current) => {
      const next = new URLSearchParams(options.clear ? undefined : current)
      if (!options.keepPage && !('page' in values)) next.delete('page')
      for (const [key, value] of Object.entries(values)) {
        const text = value === null || value === undefined ? '' : String(value)
        if (text === '' || (key === 'page' && pageOf(text) === 1)) next.delete(key)
        else next.set(key, text)
      }
      return next
    }, { replace: !options.push })
  }, [setParams])

  return {
    text: (key) => params.get(key) ?? '',
    oneOf: (key, allowed, fallback) => allowed.find((value) => value === params.get(key)) ?? fallback,
    page: pageOf(params.get('page')),
    change,
  }
}
