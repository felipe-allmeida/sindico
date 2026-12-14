import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Quote } from '../../../api/types'
import { FileLink } from '../files/FileLink'
import { Tag } from '../../design-system/tag/Tag'
import { ListItem } from '../../design-system/list-item/ListItem'
import { formatCents } from '../../../lib/money'

type QuoteRowProps = {
  quote: Quote
  cheapest: boolean
  chosen: boolean
  onChoose?: () => void
  children?: React.ReactNode
}

export function QuoteRow({ quote, cheapest, chosen, onChoose, children }: QuoteRowProps): ReactElement {
  const { t } = useTranslation()
  return (
    <ListItem><Box sx={[{ display: 'flex', flexDirection: 'column', gap: 1 }, chosen && { mx: -1, borderRadius: 1, bgcolor: 'primary.soft', px: 1 }]}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Box component="b" sx={{ fontWeight: 600 }}>{quote.supplier}</Box>{' '}
          {chosen && <Tag>{t('Chosen')}</Tag>} {cheapest && <Tag>{t('Lowest price')}</Tag>}
          {quote.notes && <Typography component="span" variant="body2" sx={{ display: 'block', whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{quote.notes}</Typography>}
        </Box>
        <Box component="span" sx={{ whiteSpace: 'nowrap', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatCents(quote.amountCents)}</Box>
      </Box>
      {(quote.fileId || onChoose) && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, typography: 'body2' }}>
          {quote.fileId && <FileLink path={`/finance/files/${quote.fileId}`}>{t('See quote document')}</FileLink>}
          {onChoose && <Link component="button" type="button" onClick={onChoose} sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{t('Choose this quote')}</Link>}
        </Box>
      )}
      {children}
    </Box></ListItem>
  )
}
