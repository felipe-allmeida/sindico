import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { meetingUrl, provider, salesContactUrl, type SalesContact } from './contact'
import { ContactButtons } from './ContactButtons'
import {
  assistantTasks, audiences, companiesSummary, companyPanel, companySteps, condoPlans, condoRoles, condosSummary,
  hiringSteps, pilotSteps, productSummary,
} from './content'
import { LandingLayout } from './LandingLayout'
import { landingPaths, type LandingPageId } from './pages'
import { CardGridSection } from './sections/CardGridSection'
import { FaqSection } from './sections/FaqSection'
import { ComparisonSection } from './sections/ComparisonSection'
import { HeroSection } from './sections/HeroSection'
import { HiringSection } from './sections/HiringSection'
import { HowItWorksSection } from './sections/HowItWorksSection'
import { PanelTourSection } from './sections/PanelTourSection'
import { ResidentOverviewSection } from './sections/ResidentOverviewSection'
import { ServicesSection } from './sections/ServicesSection'
import { WhatsAppSection } from './sections/WhatsAppSection'

export type LandingPageProps = {
  page: LandingPageId
  /** How people reach the sales team; an empty number or address hides its buttons. */
  contact: SalesContact
}

type PageProps = { whatsAppUrl: string | null; meetingUrl: string | null }

/** A public page of the site, chosen by its address. */
export function LandingPage({ page, contact }: LandingPageProps): ReactElement {
  const links = { whatsAppUrl: salesContactUrl(contact.whatsApp, page), meetingUrl: meetingUrl(contact.meeting) }
  switch (page) {
    case 'home': return <HomePage {...links} />
    case 'companies': return <CompaniesPage {...links} />
    case 'condos': return <CondosPage {...links} />
    case 'management': return <ManagementPage {...links} />
  }
}

/** The main heading of a page, larger on wide screens. */
function HeroTitle({ children }: { children: string }): ReactElement {
  return <Typography variant="display" component="h1" sx={{ typography: { md: 'hero' } }}>{children}</Typography>
}

/** The line that says who makes the product, on the pages that offer the tool. */
function useProductNote(): string {
  const { t } = useTranslation()
  return t('Sindico is a product by PampaDevs (CNPJ {{taxId}}), from Porto Alegre.', { taxId: provider.taxId })
}

/** The main page: what the product does, and a door for each audience. */
function HomePage({ whatsAppUrl, meetingUrl }: PageProps): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingLayout
      contactUrl={whatsAppUrl} meetingUrl={meetingUrl} note={useProductNote()}
      links={[
        { href: '#for-whom', label: t('Who it is for') },
        { href: '#assistant', label: t('The assistant') },
        { href: '#whatsapp', label: t('WhatsApp') },
        { href: '#compare', label: t('What changes') },
        { href: '#faq', label: t('Frequent questions') },
      ]}
      pages={[
        { href: landingPaths.companies, label: t('For professional management companies') },
        { href: landingPaths.condos, label: t('For condominiums') },
      ]}
      closing={{ title: t('Want to see it working?'), text: t('Tell us how you work and we show the assistant and the panel.') }}>
      <HeroSection
        title={<HeroTitle>{t('The service of the condominium on WhatsApp, with deadlines and history in a panel')}</HeroTitle>}
        lead={productSummary()}
        actions={<ContactButtons whatsAppUrl={whatsAppUrl} meetingUrl={meetingUrl} tone="rail" />} />
      <CardGridSection id="for-whom" title={t('Who it is for')} items={audiences()} columns={2} />
      <CardGridSection id="assistant" title={t('What the assistant does on WhatsApp')} items={assistantTasks()} columns={2} />
      <WhatsAppSection />
      <PanelTourSection title={t('A look inside the panel')} lead={t('Requests, conversations and deadlines of each building, in one place. The team switches buildings from the menu.')} />
      <ResidentOverviewSection />
      <ComparisonSection page="home" />
      <FaqSection page="home" />
    </LandingLayout>
  )
}

/**
 * The page for professional management companies, for whom Sindico is the tool of their team.
 * @remarks Nothing here offers the management service or links to it: the company is the manager, and the page has to
 * read that way.
 */
function CompaniesPage({ whatsAppUrl, meetingUrl }: PageProps): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingLayout
      contactUrl={whatsAppUrl} meetingUrl={meetingUrl} note={useProductNote()}
      links={[
        { href: '#how-it-works', label: t('How it works') },
        { href: '#assistant', label: t('The assistant') },
        { href: '#panel-tour', label: t('The panel') },
        { href: '#compare', label: t('What changes') },
        { href: '#pilot', label: t('Free pilot') },
        { href: '#faq', label: t('Frequent questions') },
      ]}
      closing={{ title: t('Want to test it on your portfolio?'), text: t('Pick up to 3 buildings and use it for 60 days at no cost.') }}>
      <HeroSection
        badge={t('Free 60-day pilot in up to 3 buildings')}
        title={<HeroTitle>{t('Serve more condominiums without growing your team')}</HeroTitle>}
        lead={companiesSummary()}
        actions={<ContactButtons whatsAppUrl={whatsAppUrl} meetingUrl={meetingUrl} tone="rail" />} />
      <HowItWorksSection title={t('How your team gains time')} flow={companySteps()} />
      <CardGridSection id="assistant" title={t('What the assistant does on WhatsApp')}
        lead={t('One WhatsApp per building, which answers from the documents of that building.')}
        items={assistantTasks()} columns={2} />
      <WhatsAppSection />
      <PanelTourSection title={t('A look inside the panel')} lead={t('Requests, conversations and deadlines of each building, in one place. The team switches buildings from the menu.')} />
      <CardGridSection id="panel" title={t('The panel of your team')}
        lead={t('The tool works for your company: the report of the month carries your name and logo, and the relationship with the condominium stays yours.')}
        items={companyPanel()} />
      <ComparisonSection page="companies" />
      <HiringSection id="pilot" title={t('Free 60-day pilot')}
        lead={t('In up to 3 buildings of your portfolio, at no cost and with no commitment to go on.')}
        steps={pilotSteps()}
        actions={<ContactButtons whatsAppUrl={whatsAppUrl} meetingUrl={meetingUrl} quiet />} />
      <FaqSection page="companies" />
    </LandingLayout>
  )
}

/** The page for condominiums that hire the tool for their own building, or with a professional manager. */
function CondosPage({ whatsAppUrl, meetingUrl }: PageProps): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingLayout
      contactUrl={whatsAppUrl} meetingUrl={meetingUrl} note={useProductNote()}
      links={[
        { href: '#for-whom', label: t('Who it is for') },
        { href: '#assistant', label: t('The assistant') },
        { href: '#panel-tour', label: t('The panel') },
        { href: '#compare', label: t('What changes') },
        { href: '#how-to-hire', label: t('How to hire') },
        { href: '#faq', label: t('Frequent questions') },
      ]}
      pages={[{ href: landingPaths.management, label: t('Professional management service') }]}
      closing={{ title: t('Want this in your building?'), text: t('Tell us how the building is and we show the panel working.') }}>
      <HeroSection
        title={<HeroTitle>{t('The service of your condominium on WhatsApp, at any hour')}</HeroTitle>}
        lead={condosSummary()}
        actions={<ContactButtons whatsAppUrl={whatsAppUrl} meetingUrl={meetingUrl} tone="rail" />} />
      <CardGridSection id="for-whom" title={t('For who looks after the building')} items={condoRoles()} />
      <CardGridSection id="assistant" title={t('What the assistant does on WhatsApp')} items={assistantTasks()} columns={2} />
      <WhatsAppSection />
      <PanelTourSection title={t('A look inside the panel')} lead={t('Requests, conversations and deadlines of the building, in one place.')} />
      <ResidentOverviewSection />
      <ComparisonSection page="condos" />
      <CardGridSection id="how-to-hire" title={t('Two ways to hire')} items={condoPlans()} columns={2} />
      <FaqSection page="condos" />
    </LandingLayout>
  )
}

/** The page of the professional management service that PampaDevs provides in Porto Alegre and its region. */
function ManagementPage({ whatsAppUrl, meetingUrl }: PageProps): ReactElement {
  const { t } = useTranslation()
  const proposal = t('Request a proposal')
  return (
    <LandingLayout
      contactUrl={whatsAppUrl} meetingUrl={meetingUrl}
      note={t('Sindico is a service by PampaDevs (CNPJ {{taxId}}), serving Porto Alegre and its metropolitan region.', { taxId: provider.taxId })}
      links={[
        { href: '#how-it-works', label: t('How it works') },
        { href: '#how-to-hire', label: t('How to hire') },
        { href: '#services', label: t('Services') },
        { href: '#whatsapp', label: t('WhatsApp') },
        { href: '#faq', label: t('Frequent questions') },
      ]}
      pages={[
        { href: '#on-your-phone', label: t('What the building follows on the phone') },
        { href: landingPaths.condos, label: t('Only the tool for your building') },
      ]}
      closing={{ title: t('Want this in your building?'), text: t('Tell us how the building is and we show the panel working.'), label: proposal }}>
      <HeroSection
        title={<HeroTitle>{t('Professional management for condominiums in Porto Alegre and its region')}</HeroTitle>}
        lead={t('The board and residents track requests, expenses and deadlines on their phones. An AI assistant answers questions on WhatsApp.')} />
      <HowItWorksSection />
      <ServicesSection />
      <WhatsAppSection />
      <ResidentOverviewSection />
      <HiringSection id="how-to-hire" title={t('How to hire')} steps={hiringSteps()}
        actions={<ContactButtons whatsAppUrl={whatsAppUrl} meetingUrl={meetingUrl} label={proposal} quiet />} />
      <FaqSection page="management" />
    </LandingLayout>
  )
}
