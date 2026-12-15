import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { visuallyHidden } from '../../../theme/theme'

/** Where the import stands: the file is being chosen, its entries checked, or the statement recorded. */
export type ImportStep = 'send' | 'check' | 'record'

const order: ImportStep[] = ['send', 'check', 'record']

type ImportStepsProps = {
  current: ImportStep
  /** The statement is recorded, so every step is done. */
  done?: boolean
}

/** The three steps of an import in one line, so the person knows nothing is recorded before the last one. */
export function ImportSteps({ current, done = false }: ImportStepsProps): ReactElement {
  const { t } = useTranslation()
  const labels: Record<ImportStep, string> = { send: t('Send the file'), check: t('Check the entries'), record: t('Record') }
  const at = order.indexOf(current)

  return (
    <Box component="ol" aria-label={t('Steps of the import')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', gap: { xs: 1, sm: 2 }, minWidth: 0 }}>
      {order.map((step, i) => {
        const finished = done || i < at
        const here = !done && i === at
        return (
          <Box component="li" key={step} aria-current={here ? 'step' : undefined}
            sx={{ flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', gap: 1, pb: 1, borderBottom: 3,
              borderColor: finished ? 'success.main' : here ? 'primary.main' : 'divider' }}>
            <Box component="span" aria-hidden
              sx={{ flex: 'none', width: 24, height: 24, borderRadius: 999, display: 'grid', placeItems: 'center', typography: 'caption', fontWeight: 600,
                ...(finished ? { bgcolor: 'success.main', color: 'background.paper' } : here ? { bgcolor: 'primary.main', color: 'primary.contrastText' } : { border: 1, borderColor: 'divider', color: 'text.secondary' }) }}>
              {finished ? '✓' : i + 1}
            </Box>
            <Box component="span" sx={{ minWidth: 0, typography: 'body2', fontWeight: here ? 600 : undefined, color: here || finished ? 'text.primary' : 'text.secondary' }}>
              {labels[step]}
              {finished && <Box component="span" sx={visuallyHidden}>{` (${t('done')})`}</Box>}
            </Box>
          </Box>
        )
      })}
    </Box>
  )
}
