import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useMarkCommitment } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission, type Contract } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { box, blockName } from './commitmentStyles'

type WrittenProps = {
  contract: Contract
  month: string
}

/** The commitments the system cannot measure, as the manager marked each one in the month. */
export function Written({ contract, month }: WrittenProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const mark = useMarkCommitment(month)
  const marks = me.can(Permission.ContractWrite)

  return (
    <Box component="section" sx={box}>
      <Typography component="h2" sx={blockName}>{t('Other commitments of the contract')}</Typography>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('The system cannot measure these. Each month the manager says whether each one was kept.')}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', mt: 1, mb: 0, p: 0, display: 'flex', flexDirection: 'column' }}>
        {contract.custom.map((c) => (
          <Box component="li" key={c.id}
            sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, borderBottom: 1, borderColor: 'divider', py: 1.25, '&:last-child': { borderBottom: 0 } }}>
            <Box component="span" sx={{ minWidth: 0 }}>{c.text}</Box>
            <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              <StatusTag tone={c.kept === null ? 'off' : c.kept ? 'good' : 'bad'}>
                {c.kept === null ? t('Not marked') : c.kept ? t('Kept') : t('Not kept')}
              </StatusTag>
              {marks && ([true, false] as const).map((kept) => (
                <Button key={String(kept)} variant="outlined" color="inherit" disabled={mark.isPending} aria-pressed={c.kept === kept}
                  aria-label={kept ? t('Mark "{{text}}" as kept', { text: c.text }) : t('Mark "{{text}}" as not kept', { text: c.text })}
                  onClick={() => mark.mutate({ id: c.id, kept: c.kept === kept ? null : kept })}>
                  {kept ? t('Was kept') : t('Was not kept')}
                </Button>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
      {mark.isError && <ErrorNote>{errorMessage(mark.error)}</ErrorNote>}
    </Box>
  )
}
