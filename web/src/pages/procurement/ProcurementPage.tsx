import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { Link as RouterLink, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useProcurement } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { Page } from '../../components/design-system/page/Page'
import { Split } from '../../components/design-system/split/Split'
import { whenLabel } from '../../lib/dates'
import { QuotesBadge } from '../../components/features/procurements/QuotesBadge'
import { QuoteJustificationCard } from '../../components/features/procurement/QuoteJustificationCard'
import { ProcurementQuotesCard } from '../../components/features/procurement/ProcurementQuotesCard'
import { NewQuote } from '../../components/features/procurement/NewQuote'

export function ProcurementPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const me = useCurrentUser()
  const details = useProcurement(id)
  const [choosing, setChoosing] = useState<string | null>(null)

  if (details.isPending) return <Loading />
  if (details.isError) return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <ErrorNote>{errorMessage(details.error)}</ErrorNote>
      <Link component={RouterLink} to="/procurements" sx={{ textUnderlineOffset: 4 }}>{t('Back to hirings')}</Link>
    </Box>
  )

  const procurement = details.data
  const decided = procurement.status === 'Decided'
  const writes = me.can(Permission.FinanceWrite) && !decided
  const quotes = <ProcurementQuotesCard procurement={procurement} writes={writes} choosing={choosing} setChoosing={setChoosing} />
  const missing = procurement.requiredQuotes - procurement.quotes.length

  return (
    <Page>
      <DetailHeader back="/procurements" backLabel={t('Back to hirings')} title={procurement.title}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 1, typography: 'body2', color: 'text.secondary' }}>
          <span>{decided ? t('Decided {{when}}', { when: whenLabel(procurement.decidedAt!) }) : t('Gathering quotes')}</span>
          <QuotesBadge procurement={procurement} />
        </Box>
        {procurement.description && <Typography sx={{ whiteSpace: 'pre-wrap' }}>{procurement.description}</Typography>}
      </DetailHeader>

      {!decided && missing > 0 && (
        <Typography sx={{ color: 'text.secondary' }}>{t('{{count}} more quotes are needed to reach three.', { count: missing })}</Typography>
      )}
      {decided && procurement.justification && (
        <QuoteJustificationCard justification={procurement.justification} />
      )}

      {writes ? <Split aside={<NewQuote id={procurement.id} />}>{quotes}</Split> : quotes}
    </Page>
  )
}
