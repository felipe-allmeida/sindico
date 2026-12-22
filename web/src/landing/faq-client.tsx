import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { hydrateRoot } from 'react-dom/client'
import { startConversationFlow } from './hero/startConversationFlow'
import { startMist } from './hero/startMist'
import { startMotion } from './hero/startMotion'
import { landingPages, type LandingPageId } from './pages'
import { ProductCards } from './product/ProductCards'
import { AccountsScene } from './sections/BuildingSection'
import { FaqAccordions } from './sections/FaqSection'
import { PanelTour } from './sections/PanelTour'
import { WhatsAppExamples } from './sections/WhatsAppSection'
import { startWaves } from './wave/startWaves'

const cache = createCache({ key: 'lp' })

const motion = startMotion(document.querySelector<HTMLButtonElement>('[data-landing-pause]'))
// The drawings moved by the styles alone stop with the same button.
motion.follow(() => { document.documentElement.toggleAttribute('data-landing-paused', !motion.moving()) })
const mist = document.querySelector<HTMLCanvasElement>('[data-landing-mist]')
if (mist) startMist(mist, motion)
const flow = document.querySelector<HTMLElement>('[data-landing-flow]')
if (flow) startConversationFlow(flow, motion)

startWaves(Array.from(document.querySelectorAll<HTMLCanvasElement>('[data-landing-wave]')), motion)

const product = document.getElementById('landing-product-cards')
if (product) {
  hydrateRoot(product, <CacheProvider value={cache}><ProductCards salesUrl={product.dataset.salesUrl ?? null} /></CacheProvider>)
}

const faq = document.getElementById('landing-faq-accordions')
const page = faq?.dataset.landingPage as LandingPageId | undefined
if (faq && page && landingPages.includes(page)) {
  hydrateRoot(faq, <CacheProvider value={cache}><FaqAccordions page={page} /></CacheProvider>)
}

const whatsApp = document.getElementById('landing-whatsapp-examples')
if (whatsApp) {
  hydrateRoot(whatsApp, <CacheProvider value={cache}><WhatsAppExamples /></CacheProvider>)
}

const accounts = document.getElementById('landing-accounts')
if (accounts) {
  hydrateRoot(accounts, <CacheProvider value={cache}><AccountsScene /></CacheProvider>)
}

const panelTour = document.getElementById('landing-panel-tour')
if (panelTour) {
  hydrateRoot(panelTour, <CacheProvider value={cache}><PanelTour /></CacheProvider>)
}

const residentOverview = document.getElementById('on-your-phone')
const residentPreview = residentOverview?.querySelector('figure')
if (residentOverview && residentPreview) {
  const play = (): void => residentOverview.setAttribute('data-resident-overview-playing', '')
  if (typeof IntersectionObserver === 'undefined') {
    play()
  } else {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      play()
      observer.disconnect()
    })
    observer.observe(residentPreview)
  }
}
