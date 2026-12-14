import type { MyUnit } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Loading } from '../../design-system/loading/Loading'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { kindLabel, unitLabel } from '../../../lib/labels'
import { bare } from './home'

type MyUnitsCardProps = {
  units: MyUnit[] | undefined
  pending: boolean
  failed: boolean
  error: Error | null
}

export function MyUnitsCard({ units, pending, failed, error }: MyUnitsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Your unit')}>
      {pending && <Loading />}
      {failed && <ErrorNote>{errorMessage(error)}</ErrorNote>}
      {units?.length === 0 && <EmptyState>{t('You are not linked to a unit of this condo.')}</EmptyState>}
      {units && units.length > 0 && (
        <Box component="ul" sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {units.map((unit) => (
            <Box component="li" key={unit.id} sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5 }}>
              <Typography component="b" variant="heading" sx={{ fontWeight: 700 }}>{unitLabel(unit)}</Typography>
              <Typography component="span" sx={{ color: 'text.secondary' }}>{kindLabel(unit.kind)}</Typography>
            </Box>
          ))}
        </Box>
      )}
    </Card>
  )
}
