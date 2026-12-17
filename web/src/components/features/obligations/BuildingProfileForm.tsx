import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { useSaveBuildingProfile } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { BuildingProfile } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'

type BuildingProfileFormProps = { profile: BuildingProfile }

/** The five questions about what the building has; each answer is saved at once and picks the items of the catalog again. */
export function BuildingProfileForm({ profile }: BuildingProfileFormProps): ReactElement {
  const { t } = useTranslation()
  const save = useSaveBuildingProfile()
  const questions: { field: keyof BuildingProfile; label: string }[] = [
    { field: 'hasElevator', label: t('Elevator') },
    { field: 'hasPipedGas', label: t('Piped gas') },
    { field: 'hasGenerator', label: t('Generator') },
    { field: 'hasPool', label: t('Pool') },
    { field: 'hasOwnStaff', label: t('Employees of its own') },
  ]

  return (
    <Card title={t('The building has')}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 2 }}>
        {questions.map(({ field, label }) => (
          <Checkbox key={field} label={label} checked={profile[field]} disabled={save.isPending}
            onChange={(_, checked) => save.mutate({ ...profile, [field]: checked })} />
        ))}
      </Box>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
    </Card>
  )
}
