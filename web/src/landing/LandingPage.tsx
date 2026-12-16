import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { salesContactUrl } from './contact'
import { LandingLayout } from './LandingLayout'
import { FaqSection } from './sections/FaqSection'
import { HeroSection } from './sections/HeroSection'
import { HiringSection } from './sections/HiringSection'
import { HowItWorksSection } from './sections/HowItWorksSection'
import { ResidentOverviewSection } from './sections/ResidentOverviewSection'
import { ServicesSection } from './sections/ServicesSection'
import { WhatsAppSection } from './sections/WhatsAppSection'

export type LandingPageProps = {
  /** The WhatsApp number of the service; empty hides the buttons that start a conversation. */
  whatsApp: string
}

/** The public page at the root of the address: what the service is, how it works and how to talk about it. */
export function LandingPage({ whatsApp }: LandingPageProps): ReactElement {
  const { t } = useTranslation()
  const contactUrl = salesContactUrl(whatsApp)

  return (
    <LandingLayout contactUrl={contactUrl}>
      <HeroSection
        contactUrl={contactUrl}
        title={(
          <Typography variant="display" component="h1" sx={{ typography: { md: 'hero' } }}>
            {t('Professional management for condominiums in Porto Alegre and its region')}
          </Typography>
        )}
      />
      <HowItWorksSection />
      <ServicesSection />
      <WhatsAppSection />
      <ResidentOverviewSection />
      <HiringSection contactUrl={contactUrl} />
      <FaqSection />
    </LandingLayout>
  )
}
