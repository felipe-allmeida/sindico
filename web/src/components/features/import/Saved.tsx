import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import type { RosterOutcome } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { listSx } from './import'

type SavedProps = {
  outcome: RosterOutcome
  onAgain: () => void
}

export function Saved({ outcome, onAgain }: SavedProps): ReactElement {
  const { t } = useTranslation()
  const nothing = outcome.unitsCreated + outcome.peopleAdded + outcome.linksCreated === 0

  return (
    <Card title={nothing ? t('Nothing new in this list') : t('List saved')}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box component="ul" role="status" sx={listSx}>
          <li><Box component="b" sx={{ fontWeight: 600, color: 'success.main' }}>{t('{{count}} units created.', { count: outcome.unitsCreated })}</Box> {outcome.unitsExisting > 0 && t('{{count}} already existed.', { count: outcome.unitsExisting })}</li>
          <li><Box component="b" sx={{ fontWeight: 600, color: 'success.main' }}>{t('{{count}} people registered.', { count: outcome.peopleAdded })}</Box> {outcome.peopleKnown > 0 && t('{{count}} were already in the building.', { count: outcome.peopleKnown })}</li>
          <li><Box component="b" sx={{ fontWeight: 600, color: 'success.main' }}>{t('{{count}} links created between person and unit.', { count: outcome.linksCreated })}</Box> {outcome.linksExisting > 0 && t('{{count}} already existed.', { count: outcome.linksExisting })}</li>
          {outcome.peopleLeftOut > 0 && <Box component="li" sx={{ color: 'warning.dark' }}>{t('{{count}} people stayed out for lack of an e-mail. Register them on the People screen when you have it.', { count: outcome.peopleLeftOut })}</Box>}
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" to="/units">{t('See the units')}</Button>
          <Button variant="outlined" color="inherit" to="/people">{t('See the people')}</Button>
          <Button variant="outlined" color="inherit" onClick={onAgain}>{t('Import another file')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
