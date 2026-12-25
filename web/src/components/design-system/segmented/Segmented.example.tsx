import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { MoreMenu } from '../more-menu/MoreMenu'
import { Segmented } from './Segmented'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 60 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<'open' | 'progress' | 'closed' | 'all'>('open')
  return (
    <Piece names="Segmented, MoreMenu" use={t('Segmented joins a few choices in one bar, one always picked, such as the filters over a list. MoreMenu keeps the actions of an item that are not used every time behind three dots; what is not taken back still asks with Confirm.')}>
      <Segmented label={t('Filter by status')} value={filter} onChange={setFilter} options={[
        { value: 'open', label: t('Open requests'), count: 4 }, { value: 'progress', label: t('In progress'), count: 3 },
        { value: 'closed', label: t('Closed requests') }, { value: 'all', label: t('All') },
      ]} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Protocol {{number}}', { number: 41 })}</Typography>
        <Box sx={{ ml: 'auto' }}><MoreMenu label={t('More actions')} items={[{ label: t('Close the request'), onClick: () => {} }]} /></Box>
      </Box>
    </Piece>
  )
}
