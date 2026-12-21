import Stack from '@mui/material/Stack'
import type { ReactElement, ReactNode } from 'react'
import { Stepper } from '../../components/design-system/stepper/Stepper'
import type { Topic } from '../content'
import { LandingSection } from './LandingSection'

type HiringSectionProps = { id: string; title: string; lead?: string; steps: Topic[]; actions?: ReactNode }

/** The steps from the first contact to the start, numbered, with the ways to take the first one. */
export function HiringSection({ id, title, lead, steps, actions }: HiringSectionProps): ReactElement {
  return (
    <LandingSection id={id} title={title} lead={lead}>
      <Stack spacing={3}>
        <Stepper steps={steps} />
        {actions}
      </Stack>
    </LandingSection>
  )
}
