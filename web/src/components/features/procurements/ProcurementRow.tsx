import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Procurement } from '../../../api/types'
import { ListItem } from '../../design-system/list-item/ListItem'
import { formatCents } from '../../../lib/money'
import { QuotesBadge } from './QuotesBadge'

type ProcurementRowProps = {
  procurement: Procurement
}

export function ProcurementRow({ procurement }: ProcurementRowProps): ReactElement {
  const { t } = useTranslation()
  const chosen = procurement.quotes.find((q) => q.id === procurement.chosenQuoteId)
  return (
    <ListItem>
      <Box component={RouterLink} to={`/procurements/${procurement.id}`} sx={{
        mx: -1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, borderRadius: 1, px: 1, py: 0.5,
        color: 'inherit', textDecoration: 'none', '&:hover': { bgcolor: 'primary.soft' },
      }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Box component="b" sx={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{procurement.title}</Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {chosen ? t('Chosen: {{supplier}}, {{amount}}', { supplier: chosen.supplier, amount: formatCents(chosen.amountCents) }) : t('Gathering quotes')}
          </Typography>
        </Box>
        <QuotesBadge procurement={procurement} />
      </Box>
    </ListItem>
  )
}
