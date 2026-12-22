import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useOnboardBuilding } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { BuildingProfile } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { equipmentQuestions } from '../obligations/equipment'

type OnboardingCardProps = { profile: BuildingProfile }

/** The first step of a building: what it has, which puts in the agenda what the law and the standards ask of it. */
export function OnboardingCard({ profile }: OnboardingCardProps): ReactElement {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const onboard = useOnboardBuilding()
  const [answers, setAnswers] = useState(profile)

  async function submit() {
    const result = await onboard.mutateAsync(answers).catch(() => null)
    if (result) void navigate('/commitments?tab=deadlines', { state: { added: result.added } })
  }

  return (
    <Card title={t('First step: what does the building have?')} highlight>
      <Typography sx={{ color: 'text.secondary' }}>
        {t('Mark what applies. What the law and the technical standards ask of the building goes into the agenda by itself; then you only say when each one was last done.')}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 2, my: 1.5 }}>
        {equipmentQuestions(t).map(({ field, label }) => (
          <Checkbox key={field} label={label} checked={answers[field]} disabled={onboard.isPending}
            onChange={(_, checked) => setAnswers((current) => ({ ...current, [field]: checked }))} />
        ))}
      </Box>
      {onboard.isError && <ErrorNote>{errorMessage(onboard.error)}</ErrorNote>}
      <Button variant="contained" onClick={() => void submit()} disabled={onboard.isPending}>
        {onboard.isPending ? t('Sending…') : t('Register the obligations')}
      </Button>
    </Card>
  )
}
