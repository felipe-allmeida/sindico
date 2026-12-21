import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { ProductCards } from '../product/ProductCards'
import { LandingSection } from './LandingSection'

/**
 * What the product does, from the request of the resident to the proof of what was done.
 * @remarks The address of the sales team travels in an attribute, so the browser hydrates the same page the server drew.
 */
export function ProductSection({ salesUrl }: { salesUrl: string | null }): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="product" title={t('From the request of the resident to the proof of what was done.')}
      aside={t('The conversation happens on the WhatsApp they already use. Deadlines, history and report stay in the panel.')}>
      <Box id="landing-product-cards" data-sales-url={salesUrl ?? undefined}>
        <ProductCards salesUrl={salesUrl} />
      </Box>
    </LandingSection>
  )
}
