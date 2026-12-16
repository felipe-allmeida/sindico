import createCache from '@emotion/cache'
import { CacheProvider } from '@emotion/react'
import { hydrateRoot } from 'react-dom/client'
import { FaqAccordions } from './sections/FaqSection'

const faq = document.getElementById('landing-faq-accordions')
if (faq) {
  const cache = createCache({ key: 'lp' })
  hydrateRoot(faq, <CacheProvider value={cache}><FaqAccordions /></CacheProvider>)
}
