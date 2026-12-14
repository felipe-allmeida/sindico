import Stack from '@mui/material/Stack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocuments } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { documentCategories } from '../../lib/labels'
import { NewDocument } from '../../components/features/documents/NewDocument'
import { DocumentGroupCard } from '../../components/features/documents/DocumentGroupCard'

export function DocumentsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [adding, setAdding] = useState(false)
  const documents = useDocuments()
  const groups = documentCategories
    .map((category) => ({ category, items: (documents.data ?? []).filter((d) => d.category === category) }))
    .filter((group) => group.items.length > 0)

  return (
    <Stack sx={{ maxWidth: 820, gap: 2.5 }}>
      <PageHeader title={t('Documents')} description={t('Minutes, convention, house rules, permits and contracts of the building.')}>
      {writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Add document')}</Button>}
      </PageHeader>

      {adding && <NewDocument onClose={() => setAdding(false)} />}

      {documents.isPending && <Loading />}
      {documents.isError && <ErrorNote>{errorMessage(documents.error)}</ErrorNote>}
      {documents.data?.length === 0 && <EmptyState>{t('No documents yet.')}</EmptyState>}
      {groups.map(({ category, items }) => (
        <DocumentGroupCard key={category} category={category} items={items} writes={writes} />
      ))}
    </Stack>
  )
}
