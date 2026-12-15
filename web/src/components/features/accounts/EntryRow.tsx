import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useAttachReceipt } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Entry } from '../../../api/types'
import { visuallyHidden } from '../../../theme/theme'
import { acceptedFiles } from '../files/FileField'
import { FileLink } from '../files/FileLink'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Tag } from '../../design-system/tag/Tag'
import { ListItem } from '../../design-system/list-item/ListItem'
import { shortDate } from '../../../lib/dates'
import { accountLabel, entryCategoryLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { VoidForm } from './VoidForm'

/** A cancelled entry stays in the list, crossed out and faded. */
const voidedSx = { textDecoration: 'line-through', opacity: 0.6 } as const

type EntryRowProps = {
  entry: Entry
  writes: boolean
  parts: boolean
  /** Something in the entry departs from the usual and nobody checked it yet. */
  checking?: boolean
}

export function EntryRow({ entry, writes, parts, checking = false }: EntryRowProps): ReactElement {
  const { t } = useTranslation()
  const [voiding, setVoiding] = useState(false)
  const attach = useAttachReceipt()
  const expense = entry.kind === 'Expense'
  const inputId = `receipt-${entry.id}`

  return (
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
        <Typography component="span" variant="body2" sx={{ width: 48, flex: 'none', color: 'text.secondary' }}>{shortDate(entry.date)}</Typography>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Box component="b" sx={[{ display: 'block', fontWeight: 600 }, entry.voided && voidedSx]}>{entry.description}</Box>
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
            {checking && <StatusTag tone="wait">{t('To check')}</StatusTag>}
            {parts && <Tag>{accountLabel(entry.account)}</Tag>}
            <Tag>{entryCategoryLabel(entry.category)}</Tag>
            {entry.supplier && <span>{entry.supplier}</span>}
          </Box>
        </Box>
        <Box component="span" sx={[{ whiteSpace: 'nowrap', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }, entry.voided && voidedSx]}>
          {expense ? '− ' : '+ '}{formatCents(entry.amountCents)}
        </Box>
      </Box>

      {entry.voided && <Typography variant="body2" sx={{ pl: 8, color: 'text.secondary' }}>{t('Cancelled: {{reason}}', { reason: entry.voidReason })}</Typography>}

      {!entry.voided && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, pl: 8, typography: 'body2' }}>
          {entry.receiptFileId && <FileLink path={`/finance/files/${entry.receiptFileId}`}>{t('See receipt')}</FileLink>}
          {expense && !entry.receiptFileId && <StatusTag tone="wait">{t('No receipt')}</StatusTag>}
          {writes && expense && !entry.receiptFileId && (
            <Box component="label" htmlFor={inputId}
              sx={{ cursor: 'pointer', fontWeight: 600, color: 'primary.main', textDecoration: 'underline', textUnderlineOffset: 4, opacity: attach.isPending ? 0.6 : undefined }}>
              {attach.isPending ? t('Sending…') : t('Attach receipt')}
              <Box component="input" id={inputId} type="file" accept={acceptedFiles} sx={visuallyHidden} disabled={attach.isPending}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) attach.mutate({ id: entry.id, file }) }} />
            </Box>
          )}
          {writes && !voiding && (
            <Link component="button" type="button" onClick={() => setVoiding(true)} sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('Cancel entry')}</Link>
          )}
        </Box>
      )}
      {attach.isError && <ErrorNote>{errorMessage(attach.error)}</ErrorNote>}
      {voiding && !entry.voided && <VoidForm entry={entry} onClose={() => setVoiding(false)} />}
    </Box></ListItem>
  )
}
