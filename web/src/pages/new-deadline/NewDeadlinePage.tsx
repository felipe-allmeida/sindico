import type { ReactElement } from 'react'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router'
import { Trans, useTranslation } from 'react-i18next'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { Page } from '../../components/design-system/page/Page'
import { NewObligation } from '../../components/features/obligations/NewObligation'

/** Adds a deadline of the building by hand, on a screen of its own; what the law and the standards ask is already in the catalog. */
export function NewDeadlinePage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()

  if (!me.can(Permission.BuildingWrite)) return <Navigate to="/commitments" replace />
  return (
    <Page>
      <DetailHeader back="/commitments" backLabel={t('Back to the deadlines')} title={t('Add deadline')}>
        <Typography sx={{ color: 'text.secondary' }}>
          <Trans i18nKey="What the law and the standards ask is already in the <catalog>catalog</catalog>."
            components={{ catalog: <Link component={RouterLink} to="/obligations/catalog" sx={{ fontWeight: 600, textUnderlineOffset: 4 }} /> }} />
        </Typography>
      </DetailHeader>
      <NewObligation onClose={() => navigate('/commitments')} />
    </Page>
  )
}
