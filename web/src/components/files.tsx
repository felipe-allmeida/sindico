import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { download, errorMessage } from '../api/client'
import { cx } from './ui'

/** The file types the API accepts as a receipt or a quote. */
export const acceptedFiles = 'application/pdf,image/jpeg,image/png,image/webp'

/** Opens a stored file in a new tab. The file is fetched with the session first, because a link cannot carry it. */
export function FileLink({ path, children }: { path: string; children: string }) {
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'loading' | string>('idle')

  async function open() {
    setState('loading')
    try {
      const url = URL.createObjectURL(await download(path))
      window.open(url, '_blank', 'noopener')
      // The tab keeps the file once it has loaded; the address is released afterwards.
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setState('idle')
    } catch (error) {
      setState(errorMessage(error))
    }
  }

  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <button type="button" onClick={open} disabled={state === 'loading'} className="font-semibold text-accent underline underline-offset-4 disabled:opacity-60">
        {state === 'loading' ? t('Opening…') : children}
      </button>
      {state !== 'idle' && state !== 'loading' && <span role="alert" className="text-caption font-semibold text-danger">{state}</span>}
    </span>
  )
}

/** The file types the API reads as a statement of the administrator: the Excel of its panel and the PDF it closes each month. */
export const acceptedStatements = '.xlsx,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf'

/** The file types the API reads as a list of units and people: Excel, CSV and PDF. */
export const acceptedRosters = '.xlsx,.csv,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/pdf'

/** A file field for a receipt or a quote document, or for another kind of file when `accept` says so. */
export function FileField({ id, onChange, className, accept = acceptedFiles }: { id: string; onChange: (file: File | null) => void; className?: string; accept?: string }) {
  return (
    <input id={id} type="file" accept={accept} onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      className={cx('block w-full text-small text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:font-semibold file:text-ink', className)} />
  )
}

/** The image types the API accepts as a photo of a visit. */
export const acceptedPhotos = 'image/jpeg,image/png,image/webp'

/** A stored photo as a thumbnail that opens the photo in a new tab. It is fetched with the session, like any file. */
export function Photo({ path, label }: { path: string; label: string }) {
  const { t } = useTranslation()
  const photo = useQuery({
    queryKey: ['photo', path],
    queryFn: async () => URL.createObjectURL(await download(path)),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })
  const frame = 'grid h-24 w-24 flex-none place-items-center overflow-hidden rounded-field border border-line bg-paper text-center text-caption text-muted'

  if (photo.isPending) return <span className={cx(frame, 'animate-pulse')} aria-label={t('Loading…')} />
  if (photo.isError) return <span className={frame}>{t('Photo unavailable')}</span>
  return (
    <a href={photo.data} target="_blank" rel="noopener" className={cx(frame, 'hover:border-accent')}>
      <img src={photo.data} alt={label} className="h-full w-full object-cover" />
    </a>
  )
}
