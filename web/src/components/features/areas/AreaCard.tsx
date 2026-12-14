import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { CommonArea } from '../../../api/types'
import { pill, muted } from './look'
import { AreaCover } from './AreaCover'
import { BookingLine } from './BookingLine'

type AreaCardProps = {
  area: CommonArea
  writes: boolean
}

/** One area as a card: its photos on top, one at a time, and what is registered about it below. */
export function AreaCard({ area, writes }: AreaCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Box component="article" sx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
      <AreaCover area={area} />
      <Stack sx={{ flex: 1, gap: 1.5, p: 2.5 }}>
        <Typography variant="title" component="h2">{area.name}</Typography>
        <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: '100px minmax(0, 1fr)', columnGap: 2, rowGap: 1, typography: 'body1' }}>
          <Box component="dt" sx={muted}>{t('Hours')}</Box>
          <Box component="dd" sx={{ m: 0 }}>{area.hours || t('Not informed')}</Box>
          <Box component="dt" sx={muted}>{t('Capacity')}</Box>
          <Box component="dd" sx={{ m: 0 }}>{area.capacity === null ? t('Not informed') : t('{{count}} people', { count: area.capacity })}</Box>
          <Box component="dt" sx={muted}>{t('Booking')}</Box>
          <Box component="dd" sx={{ m: 0 }}><BookingLine area={area} /></Box>
          {area.rules && <>
            <Box component="dt" sx={muted}>{t('Rules')}</Box>
            <Box component="dd" sx={{ m: 0, whiteSpace: 'pre-line' }}>{area.rules}</Box>
          </>}
        </Box>
        {writes && (
          <Typography component={RouterLink} to={`/areas/${area.id}`} aria-label={t('Edit {{name}}', { name: area.name })} variant="body2" sx={{ ...pill, mt: 'auto' }}>
            {t('Edit')}
          </Typography>
        )}
      </Stack>
    </Box>
  )
}
