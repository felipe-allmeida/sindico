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
