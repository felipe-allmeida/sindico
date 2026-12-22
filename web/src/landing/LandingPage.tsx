import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { meetingUrl, provider, salesContactUrl, type SalesContact } from './contact'
import { articleLinks } from './articleLinks'
import { ContactButtons } from './ContactButtons'
import {
  assistantTasks, companiesSummary, companyPanel, companySteps, condoPlans, condoRoles, condosSummary, hiringSteps, pilotSteps,
} from './content'
import { LandingLayout, landingContainer, landingWideScreen, type NavLink } from './LandingLayout'
import { articleListPath, landingPaths, type LandingPageId } from './pages'
import { AudiencesSection } from './sections/AudiencesSection'
import { CardGridSection } from './sections/CardGridSection'
import { FactsSection } from './sections/FactsSection'
import { FaqSection } from './sections/FaqSection'
import { ConnectionsSection } from './sections/ConnectionsSection'
import { HeroSection } from './sections/HeroSection'
import { HiringSection } from './sections/HiringSection'
import { HowItWorksSection } from './sections/HowItWorksSection'
import { PanelTourSection } from './sections/PanelTourSection'
import { ProductSection } from './sections/ProductSection'
import { ResidentOverviewSection } from './sections/ResidentOverviewSection'
import { ServicesSection } from './sections/ServicesSection'
import { WhatsAppSection } from './sections/WhatsAppSection'
import { textOverWave } from './wave/styles'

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

/** The page of an address the site does not have: a way to each page, in the header and footer of the site. */
export function NotFoundPage({ contact }: { contact: SalesContact }): ReactElement {
  const { t } = useTranslation()
  const pages = useSitePages()
  return (
    <SiteLayout contact={contact}>
      <Container maxWidth={false} sx={{ ...landingContainer, py: { xs: 8, md: 12 } }}>
        <HeroTitle>{t('This page does not exist')}</HeroTitle>
        <Typography variant="title" component="p" color="text.secondary" sx={{ mt: 2, fontWeight: 400 }}>
          {t('The address may be wrong or the page may have moved. These are the pages of the site:')}
        </Typography>
        <Box component="ul" sx={{ mt: 3, pl: 2.5, display: 'grid', gap: 1 }}>
          {pages.map(({ href, label }) => <li key={href}><Link href={href} underline="always">{label}</Link></li>)}
        </Box>
      </Container>
    </SiteLayout>
  )
}

/** The pages of the site, for a page that belongs to none of them. */
export function useSitePages(): NavLink[] {
  const { t } = useTranslation()
  return [
    { href: landingPaths.home, label: t('Main page') },
    { href: landingPaths.companies, label: t('For managers') },
    { href: landingPaths.condos, label: t('For condominiums') },
    { href: landingPaths.management, label: t('Professional management service') },
    { href: articleListPath, label: t('Articles') },
  ]
}

/**
 * The header and footer of the site around a page that belongs to no audience, such as the page of a missing address
 * or a legal text: the pages of the site as links, and the general call to talk to the team.
 */
export function SiteLayout({ contact, children }: { contact: SalesContact; children: ReactNode }): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingLayout contactUrl={salesContactUrl(contact.whatsApp, 'home')} meetingUrl={meetingUrl(contact.meeting)}
      note={useProductNote()} links={useSitePages()} articles={articleLinks()}
      closing={{ title: t('Want to see it working?'), text: t('Tell us how you work and we show the assistant and the panel.') }}>
      {children}
    </LandingLayout>
  )
}

/**
 * The main heading of a page: it fits a phone in a few lines and grows with the screen, less so on a page made to be
 * read.
 */
export function HeroTitle({ children, reading }: { children: ReactNode; reading?: boolean }): ReactElement {
  return <Typography variant="headline" component="h1" sx={{ typography: { sm: 'display', md: reading ? 'display' : 'hero' }, ...(!reading && { [landingWideScreen]: { typography: 'poster' } }), '&&': { fontWeight: 500 } }}>{children}</Typography>
}

/** The line that says who makes the product, on the pages that offer the tool. */
export function useProductNote(): string {
  const { t } = useTranslation()
  return t('Gestao Inteligente is a product by Pampa Devs (CNPJ {{taxId}}), from Porto Alegre.', { taxId: provider.taxId })
}

/** The line that says who provides the management service. */
export function useServiceNote(): string {
  const { t } = useTranslation()
  return t('The management service is by Pampa Devs (CNPJ {{taxId}}), serving Porto Alegre and its metropolitan region.', { taxId: provider.taxId })
}

/** The main page: what the product does, and a door for each audience. */
function HomePage({ whatsAppUrl, meetingUrl }: PageProps): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingLayout
      contactUrl={whatsAppUrl} meetingUrl={meetingUrl} note={useProductNote()}
      links={[
        { href: landingPaths.companies, label: t('For managers') },
        { href: landingPaths.condos, label: t('For condominiums') },
        { href: '#product', label: t('The product') },
        { href: '#connections', label: t('How it connects') },
        { href: '#faq', label: t('Frequent questions') },
        { href: articleListPath, label: t('Articles') },
      ]}
      pages={[{ href: landingPaths.management, label: t('Professional management service') }]} articles={articleLinks()}
      closing={{ title: t('Want to see it working?'), text: t('Tell us how you work and we show the assistant and the panel.') }}>
      <HeroSection
        title={(
          <HeroTitle>
            {t('The service of the condominium on WhatsApp.')}{' '}
            <Box component="span" sx={{ display: 'block', color: { xs: textOverWave(40), lg: 'text.secondary' } }}>{t('The assistant answers, books and opens requests.')}</Box>
          </HeroTitle>
        )}
        actions={<ContactButtons whatsAppUrl={whatsAppUrl} meetingUrl={meetingUrl} more={{ href: '#product', label: t('See how it works') }} />} />
      <FactsSection />
      <ProductSection salesUrl={whatsAppUrl} />
      <AudiencesSection />
      <ConnectionsSection />
      <FaqSection page="home" />
    </LandingLayout>
  )
}

/**
 * The page for professional management companies, for whom the product is the tool of their team.
 * @remarks Nothing here offers the management service or links to it: the company is the manager, and the page has to
 * read that way.
 */
function CompaniesPage({ whatsAppUrl, meetingUrl }: PageProps): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingLayout
      product={t('For managers')} contactUrl={whatsAppUrl} meetingUrl={meetingUrl} note={useProductNote()}
      links={[
        { href: '#how-it-works', label: t('How it works') },
        { href: '#assistant', label: t('The assistant') },
        { href: '#panel-tour', label: t('The panel') },
        { href: '#connections', label: t('How it connects') },
        { href: '#pilot', label: t('Pilot') },
        { href: '#faq', label: t('Frequent questions') },
      ]}
      closing={{ title: t('Want to test it on your portfolio?'), text: t('Pick up to 3 buildings and start with a pilot.') }}>
      <HeroSection
        badge={t('Pilot in up to 3 buildings')}
        title={<HeroTitle>{t('Serve more condominiums without growing your team')}</HeroTitle>}
        lead={companiesSummary()}
        actions={<ContactButtons whatsAppUrl={whatsAppUrl} meetingUrl={meetingUrl} />} />
      <HowItWorksSection title={t('How your team gains time')} flow={companySteps()} />
      <CardGridSection id="assistant" title={t('What the assistant does on WhatsApp')}
        lead={t('One WhatsApp per building, which answers from the documents of that building.')}
        items={assistantTasks()} columns={2} />
      <WhatsAppSection />
      <PanelTourSection title={t('A look inside the panel')} lead={t('Requests, conversations and deadlines of each building, in one place. The team switches buildings from the menu.')} />
      <CardGridSection id="panel" title={t('The panel of your team')}
        lead={t('The tool works for your company: the report of the month carries your name and logo, and the relationship with the condominium stays yours.')}
        items={companyPanel()} />
      <ConnectionsSection />
      <HiringSection id="pilot" title={t('Pilot')}
        lead={t('In up to 3 buildings of your portfolio, with no commitment to go on.')}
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
      product={t('For condominiums')} contactUrl={whatsAppUrl} meetingUrl={meetingUrl} note={useProductNote()}
      links={[
        { href: '#for-whom', label: t('Who it is for') },
        { href: '#assistant', label: t('The assistant') },
        { href: '#panel-tour', label: t('The panel') },
        { href: '#connections', label: t('How it connects') },
        { href: '#how-to-hire', label: t('How to hire') },
        { href: '#faq', label: t('Frequent questions') },
        { href: articleListPath, label: t('Articles') },
      ]}
      pages={[{ href: landingPaths.management, label: t('Professional management service') }]} articles={articleLinks()}
      closing={{ title: t('Want this in your building?'), text: t('Tell us how the building is and we show the panel working.') }}>
      <HeroSection
        title={<HeroTitle>{t('The service of your condominium on WhatsApp, at any hour')}</HeroTitle>}
        lead={condosSummary()}
        actions={<ContactButtons whatsAppUrl={whatsAppUrl} meetingUrl={meetingUrl} />} />
      <CardGridSection id="for-whom" title={t('For who looks after the building')} items={condoRoles()} />
      <CardGridSection id="assistant" title={t('What the assistant does on WhatsApp')} items={assistantTasks()} columns={2} />
      <WhatsAppSection />
      <PanelTourSection title={t('A look inside the panel')} lead={t('Requests, conversations and deadlines of the building, in one place.')} />
      <ResidentOverviewSection />
      <ConnectionsSection />
      <CardGridSection id="how-to-hire" title={t('Two ways to hire')} items={condoPlans()} columns={2} />
      <FaqSection page="condos" />
    </LandingLayout>
  )
}

/** The page of the professional management service that Pampa Devs provides in Porto Alegre and its region. */
function ManagementPage({ whatsAppUrl, meetingUrl }: PageProps): ReactElement {
  const { t } = useTranslation()
  const proposal = t('Request a proposal')
  return (
    <LandingLayout
      contactUrl={whatsAppUrl} meetingUrl={meetingUrl}
      note={useServiceNote()}
      links={[
        { href: '#how-it-works', label: t('How it works') },
        { href: '#how-to-hire', label: t('How to hire') },
        { href: '#services', label: t('Services') },
        { href: '#whatsapp', label: t('WhatsApp') },
        { href: '#faq', label: t('Frequent questions') },
        { href: articleListPath, label: t('Articles') },
      ]}
      pages={[
        { href: '#on-your-phone', label: t('What the building follows on the phone') },
        { href: landingPaths.condos, label: t('Only the tool for your building') },
      ]}
      articles={articleLinks()}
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
