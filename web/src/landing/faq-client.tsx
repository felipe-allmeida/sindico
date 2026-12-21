import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { hydrateRoot } from 'react-dom/client'
import { FaqAccordions } from './sections/FaqSection'
import { WhatsAppExamples } from './sections/WhatsAppSection'

const cache = createCache({ key: 'lp' })
const faq = document.getElementById('landing-faq-accordions')
if (faq) {
  hydrateRoot(faq, <CacheProvider value={cache}><FaqAccordions /></CacheProvider>)
}

const whatsApp = document.getElementById('landing-whatsapp-examples')
if (whatsApp) {
  hydrateRoot(whatsApp, <CacheProvider value={cache}><WhatsAppExamples /></CacheProvider>)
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
