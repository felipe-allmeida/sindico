import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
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
    <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1 }}>
      <Link component="button" type="button" onClick={open} disabled={state === 'loading'}
        sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4, '&:disabled': { opacity: 0.6 } }}>
        {state === 'loading' ? t('Opening…') : children}
      </Link>
      {state !== 'idle' && state !== 'loading' && <Typography component="span" role="alert" variant="caption" sx={{ fontWeight: 600, color: 'error.main' }}>{state}</Typography>}
    </Box>
  )
}
