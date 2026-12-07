import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { download, errorMessage } from '../api/client'
import { cx } from './ui'

/** The file types the API accepts as a receipt or a quote. */
export const acceptedFiles = 'application/pdf,image/jpeg,image/png,image/webp'

/** Opens a stored file in a new tab. The file is fetched with the session first, because a link cannot carry it. */
export function FileLink({ fileId, children }: { fileId: string; children: string }) {
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'loading' | string>('idle')

  async function open() {
    setState('loading')
    try {
      const url = URL.createObjectURL(await download(`/finance/files/${fileId}`))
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
      {state !== 'idle' && state !== 'loading' && <span role="alert" className="text-[13.5px] font-semibold text-danger">{state}</span>}
    </span>
  )
}

/** A file field for a receipt or a quote document. */
export function FileField({ id, onChange, className }: { id: string; onChange: (file: File | null) => void; className?: string }) {
  return (
    <input id={id} type="file" accept={acceptedFiles} onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      className={cx('block w-full text-[14.5px] text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:font-semibold file:text-ink', className)} />
  )
}
