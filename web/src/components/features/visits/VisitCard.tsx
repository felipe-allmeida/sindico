import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Visit } from '../../../api/types'
import { Photo } from '../files/Photo'
import { Card } from '../../design-system/card/Card'
import { fullDate, whenLabel } from '../../../lib/dates'
import { maxPhotos } from './visits'
import { PhotosForm } from './PhotosForm'
import { VoidForm } from './VoidForm'

type VisitCardProps = {
  visit: Visit
  writes: boolean
}

export function VisitCard({ visit, writes }: VisitCardProps): ReactElement {
  const { t } = useTranslation()
  const [action, setAction] = useState<'none' | 'photos' | 'void'>('none')
  const voided = visit.voidReason !== null

  return (
    <Card>
      <Box component="article" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, rowGap: 0.5 }}>
          <Typography variant="title" component="h2" sx={[{ lineHeight: 1.375 }, voided && { color: 'text.secondary', textDecoration: 'line-through' }]}>
            {t('Visit on {{date}}', { date: fullDate(visit.date) })}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Recorded {{when}}', { when: whenLabel(visit.recordedAt) })}</Typography>
        </Box>
        {voided && <Typography sx={{ fontWeight: 600, color: 'error.main' }}>{t('Cancelled: {{reason}}', { reason: visit.voidReason })}</Typography>}
        <Typography sx={[{ maxWidth: '72ch', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, voided && { color: 'text.secondary' }]}>{visit.notes}</Typography>
        {!voided && visit.photos.length > 0 && (
          <Box component="ul" aria-label={t('Photos')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {visit.photos.map((photo, index) => (
              <li key={photo.id}>
                <Photo path={`/service/visits/${visit.id}/photos/${photo.id}`}
                  label={t('Photo {{number}} of the visit on {{date}}', { number: index + 1, date: fullDate(visit.date) })} />
              </li>
            ))}
          </Box>
        )}

        {writes && !voided && action === 'none' && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5, typography: 'body2' }}>
            {visit.photos.length < maxPhotos && (
              <MuiLink component="button" type="button" onClick={() => setAction('photos')} sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{t('Add photos')}</MuiLink>
            )}
            <MuiLink component="button" type="button" onClick={() => setAction('void')} sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('Cancel visit')}</MuiLink>
          </Box>
        )}
        {action === 'photos' && <PhotosForm visit={visit} onClose={() => setAction('none')} />}
        {action === 'void' && <VoidForm visit={visit} onClose={() => setAction('none')} />}
      </Box>
    </Card>
  )
}
