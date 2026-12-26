import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Pagination } from '../pagination/Pagination'
import { SearchField } from './SearchField'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 10 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  return (
    <Piece names="SearchField, Pagination" use={t('SearchField filters a list as the person types, with a button to clear it. Pagination goes through a long list, ten or fifty at a time.')}>
      <SearchField label={t('Search')} value={search} onChange={setSearch} />
      <Pagination label={t('Pages')} count={5} page={page} onChange={(_, next) => setPage(next)} />
    </Piece>
  )
}
