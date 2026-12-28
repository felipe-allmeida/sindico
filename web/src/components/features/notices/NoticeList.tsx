import type { ReactElement } from 'react'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { t } from '../../../i18n'
import type { Notice } from '../../../api/types'
import { List } from '../../design-system/list/List'
import { ListRow } from '../../design-system/list-row/ListRow'
import { SearchField } from '../../design-system/search-field/SearchField'
import { shortDate, todayISO } from '../../../lib/dates'
import { noticeTime } from './noticeGroups'

type NoticeListProps = {
  /** The notices: the ones waiting for their time first, then the ones that went out, newest first. */
  notices: Notice[]
  /** The notice open beside the list, if any. */
  currentId?: string
  search: string
  onSearch: (search: string) => void
}

/** Lower case and without accents, so "agua" finds "Água". */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** The notices whose title or text has what is searched. */
export function searchNotices(notices: readonly Notice[], search: string): Notice[] {
  const wanted = plain(search.trim())
  return wanted ? notices.filter((notice) => plain(`${notice.title} ${notice.body}`).includes(wanted)) : [...notices]
}

/** When a notice went out or, for one that waits, the day it goes out. */
function rowTime(notice: Notice): string {
  if (notice.sent !== false || !notice.scheduledFor) return noticeTime(notice.publishedAt)
  return t('Scheduled, {{date}}', { date: shortDate(todayISO(new Date(notice.scheduledFor))) })
}

/** The list of notices: a search over the title and the text, then one row for each, and how many there are. */
export function NoticeList({ notices, currentId, search, onSearch }: NoticeListProps): ReactElement {
  const { t } = useTranslation()
  const found = searchNotices(notices, search)

  return (
    <Stack spacing={1.5}>
      <SearchField label={t('Search the title or the text')} value={search} onChange={onSearch} />
      {found.length > 0 && (
        <List dividers aria-label={t('Notices')}>
          {found.map((notice) => (
            <ListRow key={notice.id} to={`/notices?notice=${notice.id}`} current={notice.id === currentId}
              title={notice.title} detail={notice.body.replace(/\s+/g, ' ').slice(0, 160)} meta={rowTime(notice)} />
          ))}
        </List>
      )}
      <Typography role="status" variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
        {found.length > 0 ? t('{{count}} notices', { count: found.length }) : t('No notice found.')}
      </Typography>
    </Stack>
  )
}
