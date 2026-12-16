import Stack from '@mui/material/Stack'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Stepper } from '../../components/design-system/stepper/Stepper'
import { hiringSteps } from '../content'
import { ProposalButton } from '../ProposalButton'
import { LandingSection } from './LandingSection'

type HiringSectionProps = { contactUrl: string | null }

export function HiringSection({ contactUrl }: HiringSectionProps): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="how-to-hire" title={t('How to hire')}>
      <Stack spacing={3}>
        <Stepper steps={hiringSteps()} />
        {contactUrl && (
          <ProposalButton href={contactUrl} variant="outlined"
            sx={{ alignSelf: { sm: 'flex-start' }, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 3 } }} />
        )}
      </Stack>
    </LandingSection>
  )
}
