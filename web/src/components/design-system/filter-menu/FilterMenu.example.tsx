import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { SearchField } from '../search-field/SearchField'
import { FilterMenu, FilterTags } from './FilterMenu'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 30 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [menuUrgent, setMenuUrgent] = useState(false)
  const [menuCategories, setMenuCategories] = useState<string[]>([])
  const [menuOrder, setMenuOrder] = useState('newest')
  return (
    <Piece names="FilterMenu, FilterTags" use={t('FilterMenu keeps the filters of a narrow list in a menu behind a button beside the search: what is on or off is marked right there, what has choices opens them beside it, and the menu stays open while the list changes. On a phone it comes up from below. FilterTags shows each filter that is on in a tag that one touch takes away.')}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <SearchField label={t('Search')} value={search} onChange={setSearch} />
        <FilterMenu label={t('Filters')} active={Number(menuUrgent) + menuCategories.length} clearLabel={t('Clear filters')}
          onClear={() => { setMenuUrgent(false); setMenuCategories([]) }} items={[
            { kind: 'toggle', id: 'urgent', icon: 'Exclamation', label: t('Urgent requests'), checked: menuUrgent, onChange: setMenuUrgent },
            { kind: 'choice', id: 'category', icon: 'Folder', label: t('Category'), multiple: true, value: menuCategories, onChange: setMenuCategories,
              options: [{ value: 'maintenance', label: t('Maintenance') }, { value: 'documents', label: t('Documents') }] },
            { kind: 'choice', id: 'order', icon: 'Sort', label: t('Order'), required: true, separated: true, value: [menuOrder], onChange: ([value]) => setMenuOrder(value ?? 'newest'),
              options: [{ value: 'newest', label: t('Newest first') }, { value: 'oldest', label: t('Oldest first') }] },
          ]} />
      </Box>
      <FilterTags label={t('Filters on')} removeLabel={(name) => t('Remove the filter {{name}}', { name })} clearLabel={t('Clear filters')}
        onClear={() => { setMenuUrgent(false); setMenuCategories([]) }}
        tags={[
          ...(menuUrgent ? [{ id: 'urgent', label: t('Urgent requests'), onRemove: () => setMenuUrgent(false) }] : []),
          ...menuCategories.map((value) => ({ id: value, label: value === 'maintenance' ? t('Maintenance') : t('Documents'), onRemove: () => setMenuCategories(menuCategories.filter((c) => c !== value)) })),
        ]} />
    </Piece>
  )
}
