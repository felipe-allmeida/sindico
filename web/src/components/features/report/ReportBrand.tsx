import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Brand } from '../../../api/types'
import { BrandLogo } from './BrandLogo'

export type ReportBrandProps = {
  brand: Brand
}

/** The top of the report: the logo and the name of who provides the service, also on paper. Nothing when neither was registered. */
export function ReportBrand({ brand }: ReportBrandProps): ReactElement | null {
  const { t } = useTranslation()
  if (!brand.name && !brand.logo) return null

  return (
    <Box aria-label={t('Provided by')} role="group"
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1.5, borderBottom: 1, borderColor: 'divider' }}>
      {brand.logo && <BrandLogo id={brand.logo.id} label={brand.name ? t('Logo of {{name}}', { name: brand.name }) : t('Logo')} height={56} />}
      {brand.name && <Typography variant="title" component="p" sx={{ fontWeight: 600 }}>{brand.name}</Typography>}
    </Box>
  )
}
