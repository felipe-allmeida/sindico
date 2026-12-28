import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { t } from '../../../i18n'
import { useOpenTicket, useTicketList } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission, type OpenedWithin, type TicketCategory, type TicketLine, type TicketOrder, type TicketStatus } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { categories, categoryLabel } from '../../../lib/labels'
import type { NewTicketForm } from '../../../lib/schemas'
import { AddButton } from '../../design-system/add-button/AddButton'
import { Button } from '../../design-system/button/Button'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { FilterMenu, FilterTags } from '../../design-system/filter-menu/FilterMenu'
import { Page } from '../../design-system/page/Page'
import { PageHeader } from '../../design-system/page-header/PageHeader'
import { SearchField } from '../../design-system/search-field/SearchField'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { Split } from '../../design-system/split/Split'
import { TicketDetail } from '../ticket/TicketDetail'
import { activeCount, apiQuery, cleared, openedChoices, orders, readFilters, writeFilters, type StatusChoice, type TicketFilters as ListFilters } from './filters'
import { NewTicket } from './NewTicket'
import { TicketFilters } from './TicketFilters'
import { TicketsCard } from './TicketsCard'
import { useKeptScroll } from './useKeptScroll'

export type TicketsScreenProps = {
  /** The request open, from the address; without one, a wide screen opens the first of the list. */
  selectedId?: string
}

/** How long the search waits after the last key before asking the server. */
const typingPause = 250

function useSettled<T>(value: T, wait: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(timer)
  }, [value, wait])
  return settled
}

const openedText: Record<OpenedWithin, () => string> = {
  Last30Days: () => t('Last 30 days'),
  Last3Months: () => t('Last 3 months'),
  ThisYear: () => t('This year'),
}
const orderText: Record<TicketOrder, () => string> = {
  Priority: () => t('Urgency and deadline'),
  Newest: () => t('Newest first'),
  Oldest: () => t('Oldest first'),
}

/**
 * The requests: on a wide screen the list on the left, scrolling by itself, and the request open on the right; on a
 * phone the list, or the request alone when the address names one. The server filters, searches and orders the list
 * and sends it 20 at a time: the next ones come a little before the end is reached. The status, the search, the
 * filters and the order live in the address, so they survive a reload, the way to a request and back, and a shared link.
 */
export function TicketsScreen({ selectedId }: TicketsScreenProps): ReactElement {
  useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const theme = useTheme()
  const wide = useMediaQuery(theme.breakpoints.up('lg'), { noSsr: true })
  const team = me.can(Permission.TicketsHandle)

  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const update = (next: Partial<ListFilters>) => setParams(writeFilters({ ...filters, ...next }), { replace: true })
  const search = params.toString() ? `?${params.toString()}` : ''
  const asked = { ...filters, q: useSettled(filters.q, typingPause) }

  // The team starts from who waits for it. With nobody waiting, the list shows every request instead of an empty screen.
  const preferOpen = team && filters.status === ''
  const picked: TicketStatus | '' = filters.status === 'all' || filters.status === '' ? '' : filters.status
  const first = useTicketList(apiQuery(asked, preferOpen ? 'Open' : picked))
  const noneOpen = preferOpen && first.data !== undefined && !first.isPlaceholderData && first.data.pages[0]!.counts.open === 0
  const every = useTicketList(apiQuery(asked, ''), noneOpen)
  const list = noneOpen ? every : first
  const status: StatusChoice = filters.status || (preferOpen && !noneOpen ? 'Open' : 'all')

  const pages = list.data?.pages ?? []
  const last = pages[pages.length - 1]
  const seen = new Set<string>()
  const lines: TicketLine[] = pages.flatMap((page) => page.items).filter((line) => !seen.has(line.ticket.id) && seen.add(line.ticket.id))
  const active = activeCount(filters)

  // The request opened by itself beside the list stays open while the filters are the same, even after it leaves the list.
  const [auto, setAuto] = useState<{ key: string; id: string }>()
  const firstId = lines[0]?.ticket.id
  if (wide && !selectedId && firstId && auto?.key !== search) setAuto({ key: search, id: firstId })
  const openId = selectedId ?? (wide && auto?.key === search ? auto.id : undefined)

  const [opening, setOpening] = useState(false)
  const open = useOpenTicket()
  const title = team ? t('Requests') : t('My requests')

  const showList = wide || !selectedId
  const scroller = useKeptScroll(search, showList && lines.length > 0, wide)
  const sentinel = useRef<HTMLDivElement | null>(null)
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = list
  useEffect(() => {
    const mark = sentinel.current
    if (!mark || !hasNextPage || isFetchingNextPage || isFetchNextPageError || typeof IntersectionObserver === 'undefined') return
    // The next requests are asked for a little before the end of the list comes into view.
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) void fetchNextPage() },
      { root: wide ? scroller.current : null, rootMargin: '0px 0px 320px 0px' })
    observer.observe(mark)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, wide, scroller, lines.length])

  async function send(values: NewTicketForm) {
    const created = await open.mutateAsync(values).catch(() => null)
    if (created) { setOpening(false); navigate(`/tickets/${created.id}`) }
  }

  if (opening) return (
    <Page>
      <PageHeader title={title} />
      <NewTicket onSubmit={send} onClose={() => setOpening(false)} pending={open.isPending} error={open.isError ? errorMessage(open.error) : undefined} />
    </Page>
  )

  const tags = [
    ...(filters.urgent ? [{ id: 'urgent', label: t('Urgent requests'), onRemove: () => update({ urgent: false }) }] : []),
    ...(filters.overdue ? [{ id: 'overdue', label: t('Late requests'), onRemove: () => update({ overdue: false }) }] : []),
    ...filters.categories.map((category) => ({
      id: category, label: categoryLabel(category), onRemove: () => update({ categories: filters.categories.filter((c) => c !== category) }),
    })),
    ...(filters.opened ? [{ id: 'opened', label: openedText[filters.opened](), onRemove: () => update({ opened: '' }) }] : []),
  ]

  const content = (
    <>
      {list.isPending && <Skeleton rows={5} label={t('Loading the requests…')} />}
      {list.isError && pages.length === 0 && (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <ErrorNote>{errorMessage(list.error)}</ErrorNote>
          <Button variant="outlined" color="inherit" size="small" onClick={() => void list.refetch()}>{t('Try again')}</Button>
        </Stack>
      )}
      {last && lines.length === 0 && (
        filters.q
          ? <EmptyState action={<Button variant="outlined" color="inherit" size="small" onClick={() => update({ q: '' })}>{t('Clear the search')}</Button>}>{t('No request matches the search.')}</EmptyState>
          : active > 0
            ? <EmptyState action={<Button variant="outlined" color="inherit" size="small" onClick={() => update(cleared(filters))}>{t('Clear filters')}</Button>}>{t('No request matches the filters.')}</EmptyState>
            : <EmptyState>{status !== 'all' ? t('No request with this status.') : t('No requests yet.')}</EmptyState>
      )}
      {last && lines.length > 0 && (
        <>
          <TicketsCard lines={lines} team={team} selectedId={openId} search={search} label={title} />
          <Box ref={sentinel} sx={{ py: 1.5, display: 'grid', justifyItems: 'center', gap: 1, textAlign: 'center' }}>
            {isFetchingNextPage && <Typography role="status" variant="caption" sx={{ color: 'text.secondary' }}>{t('Loading more requests…')}</Typography>}
            {isFetchNextPageError && !isFetchingNextPage && (
              <>
                <ErrorNote>{errorMessage(list.error)}</ErrorNote>
                <Button variant="outlined" color="inherit" size="small" onClick={() => void fetchNextPage()}>{t('Try again')}</Button>
              </>
            )}
            {!hasNextPage && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('{{count}} requests', { count: last.total })}</Typography>}
          </Box>
        </>
      )}
    </>
  )

  const listColumn = (
    // On a wide screen the column is as high as the window: what is above the list keeps its height and only the list scrolls.
    <Stack spacing={1.5} sx={{ minWidth: 0, ...(wide && { position: 'sticky', top: 20, maxHeight: 'calc(100dvh - 40px)', '& > *': { flexShrink: 0 } }) }}>
      <PageHeader title={title}>
        <AddButton label={t('New request')} onClick={() => setOpening(true)} />
      </PageHeader>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <SearchField label={team ? t('Search by subject, unit or person') : t('Search by subject or protocol')} value={filters.q} onChange={(q) => update({ q })} />
        <FilterMenu label={t('Filters')} active={active} clearLabel={t('Clear filters')} onClear={() => update(cleared(filters))} items={[
          { kind: 'toggle', id: 'urgent', icon: 'Exclamation', label: t('Urgent requests'), checked: filters.urgent, onChange: (urgent) => update({ urgent }) },
          { kind: 'toggle', id: 'overdue', icon: 'Clock', label: t('Late requests'), checked: filters.overdue, onChange: (overdue) => update({ overdue }) },
          {
            kind: 'choice', id: 'category', icon: 'Folder', label: t('Category'), multiple: true, value: filters.categories,
            options: categories.map((value) => ({ value, label: categoryLabel(value) })),
            onChange: (value) => update({ categories: categories.filter((c) => value.includes(c)) as TicketCategory[] }),
          },
          {
            kind: 'choice', id: 'opened', icon: 'Calendar', label: t('Opened in'), value: filters.opened ? [filters.opened] : [],
            options: openedChoices.map((value) => ({ value, label: openedText[value]() })),
            onChange: ([value]) => update({ opened: openedChoices.find((o) => o === value) ?? '' }),
          },
          {
            kind: 'choice', id: 'sort', icon: 'Sort', label: t('Order'), required: true, separated: true, value: [filters.sort],
            options: orders.map((value) => ({ value, label: orderText[value]() })),
            onChange: ([value]) => update({ sort: orders.find((o) => o === value) ?? 'Priority' }),
          },
        ]} />
      </Box>
      <TicketFilters status={status} setStatus={(s) => update({ status: s })} counts={last?.counts} />
      <FilterTags label={t('Filters on')} tags={tags} removeLabel={(name) => t('Remove the filter {{name}}', { name })}
        clearLabel={t('Clear filters')} onClear={() => update(cleared(filters))} />
      {wide
        ? <Box ref={scroller} sx={{ minHeight: 0, '&&': { flexShrink: 1 }, overflowY: 'auto', mx: -1, px: 1 }}>{content}</Box>
        : <Box ref={scroller}>{content}</Box>}
    </Stack>
  )

  if (!wide) return selectedId ? <TicketDetail key={selectedId} id={selectedId} back={`/tickets${search}`} standalone /> : listColumn

  return (
    <Split side="left" asideWidth={360} aside={listColumn}>
      {openId && <TicketDetail key={openId} id={openId} back={`/tickets${search}`} />}
    </Split>
  )
}
