import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDocuments } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type DocumentCategory } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { SearchField } from '../../components/design-system/search-field/SearchField'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { DocumentGroup } from '../../components/features/documents/DocumentGroup'
import { NewDocument } from '../../components/features/documents/NewDocument'
import { matches } from '../../components/features/tickets/matches'
import { documentCategories, documentCategoryLabel } from '../../lib/labels'

export function DocumentsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [adding, setAdding] = useState(false)
  // The search lives in the address, so a reload or a shared link opens the same documents.
  const address = useAddress()
  const query = address.text('q')
  const setQuery = (value: string) => address.change({ q: value })
  const [folded, setFolded] = useState<Set<DocumentCategory>>(new Set())
  const [openId, setOpenId] = useState<string | null>(null)
  const documents = useDocuments()
  const all = documents.data ?? []
  const groups = documentCategories
    .map((category) => ({ category, items: all.filter((d) => d.category === category && matches(query, d.title, d.fileName, documentCategoryLabel(category))) }))
    .filter((group) => group.items.length > 0)

  function toggle(category: DocumentCategory) {
    setFolded((current) => {
      const next = new Set(current)
      if (!next.delete(category)) next.add(category)
      return next
    })
  }

  return (
    <Page>
      <PageHeader title={t('Documents')} description={t('Minutes, convention, house rules, permits and contracts of the building.')}>
        {writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Add document')}</Button>}
      </PageHeader>

      {adding && <Box sx={{ maxWidth: 820 }}><NewDocument onClose={() => setAdding(false)} /></Box>}

      {all.length > 0 && <SearchField label={t('Search for a document')} value={query} onChange={setQuery} />}

      {documents.isPending && <Skeleton rows={4} label={t('Loading the documents…')} />}
      {documents.isError && (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <ErrorNote>{errorMessage(documents.error)}</ErrorNote>
          <Button variant="outlined" color="inherit" size="small" onClick={() => void documents.refetch()}>{t('Try again')}</Button>
        </Stack>
      )}
      {documents.data?.length === 0 && <EmptyState>{t('No documents yet.')}</EmptyState>}
      {all.length > 0 && groups.length === 0 && (
        <EmptyState action={<Button variant="outlined" color="inherit" size="small" onClick={() => setQuery('')}>{t('Clear the search')}</Button>}>
          {t('No document matches the search.')}
        </EmptyState>
      )}

      {/* Two columns of categories on a wide screen; while searching, every category with a match shows open. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' }, gap: 2, alignItems: 'start' }}>
        {groups.map(({ category, items }) => (
          <DocumentGroup key={category} category={category} items={items} writes={writes}
            expanded={query.trim() !== '' || !folded.has(category)} onToggle={() => toggle(category)} openId={openId} onOpen={setOpenId} />
        ))}
      </Box>
    </Page>
  )
}
