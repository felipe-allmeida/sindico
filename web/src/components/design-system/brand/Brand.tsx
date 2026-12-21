import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { company } from './company'

export type BrandProps = {
  /** What it sits on: a surface of the page, or the dark band. */
  on?: 'surface' | 'rail'
  /**
   * The product a page is about, such as the one for condominiums. It is left out where the header has no room for it: on a phone and on a
   * laptop, whose header also holds the whole menu.
   */
  product?: string
}

/**
 * The name of the service, over two lines: the company and what it offers. It leads to the main page.
 * @remarks The main page lives outside the panel, so this is a plain link and not one of the router.
 */
export function Brand({ on = 'surface', product }: BrandProps): ReactElement {
  const { t } = useTranslation()
  const surface = on === 'surface'
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5 }}>
      <Link href="/" underline="none" sx={{ display: 'inline-block', whiteSpace: 'nowrap', color: surface ? 'primary.main' : 'inherit' }}>
        <Box component="span" sx={{ display: 'block', typography: { xs: 'title', sm: 'heading' }, lineHeight: 1.15 }}>{company}</Box>
        {' '}
        <Box component="span" sx={{ display: 'block', typography: 'caption', lineHeight: 1.25, color: surface ? 'text.secondary' : 'rail.muted' }}>{t('Gestao Inteligente')}</Box>
      </Link>
      {product && (
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline-block', lg: 'none', xl: 'inline-block' }, whiteSpace: 'nowrap', borderRadius: 0.75, px: 1, py: 0.25, typography: 'caption', fontWeight: 600, bgcolor: 'primary.soft', color: 'primary.main' }}>
          {product}
        </Box>
      )}
    </Box>
  )
}
