import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/design-system/card/Card'
import { DataTable } from '../../components/design-system/data-table/DataTable'
import { Icon } from '../../components/design-system/icon/Icon'
import { comparisons, type Comparison } from '../content'
import { GoodMark } from '../GoodMark'
import { LandingSection } from './LandingSection'

type ComparisonSectionProps = { page: 'home' | 'companies' | 'condos' }

/**
 * Situations of the day to day of a building, as they go without the product and with it.
 * @remarks Only what sets the product apart: notices, bookings and documents are what any system has.
 */
export function ComparisonSection({ page }: ComparisonSectionProps): ReactElement {
  const { t } = useTranslation()
  const rows = comparisons(page)
  return (
    <LandingSection id="compare" title={t('What changes with Gestao Inteligente')} lead={t('Situations of every day in a building, before and after.')}>
      <Box>
        {/* A phone has no room for three columns: there each situation is a card, with the before above the after. */}
        <Box component="ul" role="list" sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
          {rows.map((row) => (
            <Box component="li" key={row.situation}>
              <Card>
                <Typography variant="body2" component="h3" sx={{ fontWeight: 700, mb: 1 }}>{row.situation}</Typography>
                <Box component="dl" sx={{ display: 'grid', rowGap: 0.75, m: 0, '& dd': { m: 0 } }}>
                  <Typography component="dt" variant="caption" color="text.secondary">{t('Without the tool')}</Typography>
                  <Box component="dd"><Without text={row.without} /></Box>
                  <Typography component="dt" variant="caption" sx={{ color: 'success.main', fontWeight: 600 }}>{t('With the tool')}</Typography>
                  <Box component="dd" sx={{ p: 1.5, borderRadius: 1.5, bgcolor: 'success.soft' }}><With text={row.with} /></Box>
                </Box>
              </Card>
            </Box>
          ))}
        </Box>
        <Box sx={{
          display: { xs: 'none', md: 'block' }, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper', overflow: 'hidden',
          '& tbody td:last-of-type, & thead th:last-of-type': { bgcolor: 'success.soft' }, '& thead th:last-of-type': { color: 'success.main' },
        }}>
          <DataTable caption={t('What changes with Gestao Inteligente')} rows={rows} getRowId={(row: Comparison) => row.situation}
            columns={[
              { id: 'situation', header: t('Situation'), rowHeader: true, renderCell: (row) => <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.situation}</Typography> },
              { id: 'without', header: t('Without the tool'), renderCell: (row) => <Without text={row.without} /> },
              { id: 'with', header: t('With the tool'), renderCell: (row) => <With text={row.with} /> },
            ]} />
        </Box>
      </Box>
    </LandingSection>
  )
}

function Without({ text }: { text: string }): ReactElement {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '24px 1fr', gap: 1 }}>
      <Box aria-hidden sx={{ display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: 999, bgcolor: 'background.raised', color: 'text.secondary' }}>
        <Icon name="Close" size={14} />
      </Box>
      <Typography variant="body2" color="text.secondary">{text}</Typography>
    </Box>
  )
}

function With({ text }: { text: string }): ReactElement {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '24px 1fr', gap: 1 }}>
      <GoodMark />
      <Typography variant="body2" sx={{ fontWeight: 600 }}>{text}</Typography>
    </Box>
  )
}
