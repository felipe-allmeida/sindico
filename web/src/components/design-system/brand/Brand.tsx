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

/** The house of the service, the same drawing as public/favicon.svg. Its violet, the colour of the box, is lighter on the dark band and in the dark theme. */
function BrandMark({ on }: Required<Pick<BrandProps, 'on'>>): ReactElement {
  const blue = 'var(--mui-palette-accent-blue-main)'
  return (
    <Box component="svg" viewBox="2 4 60 56" aria-hidden sx={[
      { flex: 'none', width: { xs: 28, sm: 36 }, height: 'auto', color: on === 'rail' ? 'accent.violet.glow' : 'accent.violet.main' },
      (theme) => theme.applyStyles('dark', { color: 'accent.violet.glow' }),
    ]}>
      <g fill="none" strokeWidth="11" strokeLinecap="round">
        <path stroke="currentColor" d="M32 10l24 17" />
        <path stroke={blue} d="M8 27l24-17" />
      </g>
      <rect x="12" y="34" width="40" height="11" rx="5.5" fill="var(--mui-palette-accent-cyan-glow)" />
      <circle cx="17.5" cy="53.5" r="5.5" fill="var(--mui-palette-accent-orange-glow)" />
      <rect x="27" y="48" width="25" height="11" rx="5.5" fill={blue} />
    </Box>
  )
}

/**
 * The house of the service and its name, over two lines: the company and what it offers. It leads to the main page.
 * @remarks The main page lives outside the panel, so this is a plain link and not one of the router.
 */
export function Brand({ on = 'surface', product }: BrandProps): ReactElement {
  const { t } = useTranslation()
  const surface = on === 'surface'
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5 }}>
      <Link href="/" underline="none" sx={{ display: 'inline-flex', alignItems: 'center', gap: { xs: 1, sm: 1.25 }, whiteSpace: 'nowrap', color: surface ? 'primary.main' : 'inherit' }}>
        <BrandMark on={on} />
        <Box component="span">
          <Box component="span" sx={{ display: 'block', typography: { xs: 'title', sm: 'heading' }, lineHeight: 1.15 }}>{company}</Box>
          {' '}
          <Box component="span" sx={{ display: 'block', typography: 'caption', lineHeight: 1.25, color: surface ? 'text.secondary' : 'rail.muted' }}>{t('Gestao Inteligente')}</Box>
        </Box>
      </Link>
      {product && (
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline-block', lg: 'none', xl: 'inline-block' }, whiteSpace: 'nowrap', borderRadius: 0.75, px: 1, py: 0.25, typography: 'caption', fontWeight: 600, bgcolor: surface ? 'primary.soft' : 'rail.soft', color: surface ? 'primary.dark' : 'rail.contrastText' }}>
          {product}
        </Box>
      )}
    </Box>
  )
}
