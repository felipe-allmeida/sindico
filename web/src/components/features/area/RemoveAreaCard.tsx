import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import type { CommonArea } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Confirm } from '../../design-system/confirm/Confirm'
import { muted } from '../areas/look'

type RemoveAreaCardProps = {
  area: CommonArea
  removeFailed: boolean
  error: Error | null
  pending: boolean
  onRemove: () => void
}

export function RemoveAreaCard({ area, removeFailed, error, pending, onRemove }: RemoveAreaCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Remove area')}>
      <Typography sx={muted}>{t('The assistant will stop telling residents about this area.')}</Typography>
      {removeFailed && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      <Box sx={{ mt: 1.5 }}>
        <Confirm label={t('Remove {{title}}', { title: area.name })} yes={t('Yes, remove it')} pending={pending}
          onConfirm={onRemove} />
      </Box>
    </Card>
  )
}
