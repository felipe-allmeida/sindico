import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useDrawAction } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Draw } from '../../../api/types'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { muted, actions } from './reservations'

type DrawLineProps = {
  draw: Draw
}

/** A draw of the day chosen: how many people entered, and running or taking it back. */
export function DrawLine({ draw }: DrawLineProps): ReactElement {
  const { t } = useTranslation()
  const act = useDrawAction()
  const name = `${draw.title}, ${draw.areaName}`

  return (
    <Stack sx={{ gap: 0.75, borderRadius: 1.5, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Typography component="h4" sx={{ fontWeight: 600 }}>{t('Draw: {{title}}', { title: draw.title })}</Typography>
      <Typography variant="body2" sx={muted}>
        {draw.areaName} · {draw.open ? t('{{count}} requests entered', { count: draw.entries ?? 0 }) : t('Draw already run.')}
      </Typography>
      {act.isError && <ErrorNote>{errorMessage(act.error)}</ErrorNote>}
      {draw.open && (
        <Box sx={{ ...actions, mt: 0.5 }}>
          <Confirm as="primary" label={t('Run the draw')} name={t('Run the draw of {{name}}', { name })} yes={t('Run it now')} pending={act.isPending}
            question={t('The draw picks one request for the day, or one for each shift, and refuses the others. Everyone is told on WhatsApp. It cannot be undone.')}
            onConfirm={() => act.mutate({ id: draw.id, action: 'run' })} />
          <Confirm as="ghost" label={t('Take back the draw')} name={t('Take back the draw of {{name}}', { name })} yes={t('Yes, take it back')} pending={act.isPending}
            question={t('The day goes back to the usual rule. The requests already made are kept.')}
            onConfirm={() => act.mutate({ id: draw.id, action: 'remove' })} />
        </Box>
      )}
    </Stack>
  )
}
