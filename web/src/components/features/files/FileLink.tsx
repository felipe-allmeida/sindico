import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { download, errorMessage } from '../../../api/client'

export type FileLinkProps = {
  /** The address of the stored file in the API. */
  path: string
  children: string
}

/** Opens a stored file in a new tab. The file is fetched with the session first, because a link cannot carry it. */
export function FileLink({ path, children }: FileLinkProps): ReactElement {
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
