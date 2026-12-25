import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { ReactElement } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversations } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { ChatOutcome } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { PageHeader } from '../../design-system/page-header/PageHeader'
import { SearchField } from '../../design-system/search-field/SearchField'
import { Segmented } from '../../design-system/segmented/Segmented'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { Split } from '../../design-system/split/Split'
import { ConversationDetail } from '../conversation/ConversationDetail'
import { ConversationRow } from './ConversationRow'
import { outcomeFilters } from './outcome'
import { useDelayed } from './useDelayed'
import { usePeople } from './usePeople'

export type ConversationsScreenProps = {
  /** The person whose conversation is open, from the address; without one, a wide screen opens the first of the list. */
  selectedId?: string
}

/**
 * The conversations with the assistant: on a wide screen the list on the left and the conversation open on the right;
 * on a phone the list, or the conversation alone when the address names one. The result and the search live in the
 * address, so they survive a reload and the way to a conversation and back, and it is the server that applies them.
 */
export function ConversationsScreen({ selectedId }: ConversationsScreenProps): ReactElement {
  const { t } = useTranslation()
  const theme = useTheme()
  const wide = useMediaQuery(theme.breakpoints.up('lg'), { noSsr: true })

  const [params, setParams] = useSearchParams()
  const picked = params.get('outcome')
  const outcome: ChatOutcome | '' = outcomeFilters.find((o) => o === picked) ?? ''
  const query = params.get('q') ?? ''
  const update = (next: { outcome?: ChatOutcome | ''; q?: string }) => {
    const values = { outcome, q: query, ...next }
    setParams(Object.fromEntries(Object.entries(values).filter(([, v]) => v)), { replace: true })
  }
  const search = params.toString() ? `?${params.toString()}` : ''

  const conversations = useConversations(outcome, useDelayed(query.trim()))
  const { names, unitsOf } = usePeople()
  const nameOf = (userId: string) => names.get(userId) ?? t('Person of the building')
  const placeOf = (userId: string) => (unitsOf.get(userId) ?? []).join(', ')

  const list = conversations.data
  const shown = list?.items ?? []
  const openId = selectedId ?? (wide ? shown[0]?.userId : undefined)
  const back = `/conversations${search}`

  const detail = (userId: string, standalone: boolean) => (
    <ConversationDetail key={userId} userId={userId} name={nameOf(userId)} place={placeOf(userId)} back={back} standalone={standalone} />
  )
  if (!wide && selectedId) return detail(selectedId, true)

  const side = (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <PageHeader title={t('Conversations')} />
      {list && list.month.asks > 0 && (
        <Typography variant="body2" sx={{ px: 2, py: 1.25, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
          <Box component="b" sx={{ fontWeight: 600 }}>{t('{{answered}} of {{asks}}', { answered: list.month.answered, asks: list.month.asks })}</Box>
          {' '}{t('asks answered without the team this month', { count: list.month.asks })}
        </Typography>
      )}
      <SearchField label={t('Search by person, unit or text')} value={query} onChange={(q) => update({ q })} />
      <Segmented label={t('Filter by result')} value={outcome || 'all'} onChange={(value) => update({ outcome: value === 'all' ? '' : value })} options={[
        { value: 'all', label: t('All conversations') },
        { value: 'NoAnswer', label: t('No answer'), count: list?.noAnswer },
        { value: 'RequestOpened', label: t('Became requests') },
      ]} />

      {conversations.isPending && <Skeleton rows={5} label={t('Loading the conversations…')} />}
      {conversations.isError && (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <ErrorNote>{errorMessage(conversations.error)}</ErrorNote>
          <Button variant="outlined" color="inherit" size="small" onClick={() => void conversations.refetch()}>{t('Try again')}</Button>
        </Stack>
      )}
      {list && shown.length === 0 && (
        query
          ? <EmptyState action={<Button variant="outlined" color="inherit" size="small" onClick={() => update({ q: '' })}>{t('Clear the search')}</Button>}>{t('No conversation found.')}</EmptyState>
          : <EmptyState>{outcome ? t('No conversation with this result.') : t('Nobody talked to the assistant yet.')}</EmptyState>
      )}
      {shown.length > 0 && (
        <>
          <Box component="ul" aria-label={t('Conversations')} sx={{ m: 0, p: 0, listStyle: 'none', overflow: 'hidden', border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
            {shown.map((c) => (
              <ConversationRow key={c.userId} conversation={c} name={nameOf(c.userId)} place={placeOf(c.userId)}
                to={`/conversations/${c.userId}${search}`} selected={c.userId === openId} />
            ))}
          </Box>
          <Typography role="status" variant="caption" sx={{ color: 'text.secondary' }}>{t('{{count}} conversations', { count: shown.length })}</Typography>
        </>
      )}
    </Stack>
  )

  if (!wide) return side

  return (
    <Split side="left" asideWidth={360} aside={side}>
      {openId && detail(openId, false)}
    </Split>
  )
}
