import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePolls } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Column } from '../../components/design-system/column/Column'
import { Button } from '../../components/design-system/button/Button'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Row } from '../../components/design-system/row/Row'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { NewPoll } from '../../components/features/polls/NewPoll'
import { PollCard } from '../../components/features/polls/PollCard'

/**
 * The polls of the building. The team opens them, follows who voted, moves the last day and closes them; everybody
 * with a unit votes while a poll is open, and everybody sees the result once enough people voted.
 */
export function PollsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const team = me.can(Permission.BuildingWrite)
  const [opening, setOpening] = useState(false)
  const polls = usePolls()
  const open = (polls.data ?? []).filter((p) => p.isOpen)
  const closed = (polls.data ?? []).filter((p) => !p.isOpen)

  return (
    <Page>
      <PageHeader title={t('Polls')}
        description={t('Questions of the management team to the building. A poll asks for an opinion and does not replace the vote of an assembly.')}>
        {team && !opening && <Button variant="contained" onClick={() => setOpening(true)}>{t('New poll')}</Button>}
      </PageHeader>

      {opening && <NewPoll onClose={() => setOpening(false)} />}

      {polls.isPending && <Skeleton rows={4} label={t('Loading the polls')} />}
      {polls.isError && <ErrorNote>{errorMessage(polls.error)}</ErrorNote>}
      {polls.data?.length === 0 && <EmptyState>{t('No poll has been opened yet.')}</EmptyState>}
      {polls.data && polls.data.length > 0 && open.length === 0 && <EmptyState>{t('There is no open poll at the moment.')}</EmptyState>}

      <Row autoColumns={{ minWidth: 420 }} alignItems="flex-start">
        {[...open, ...closed].map((poll) => <Column key={poll.id}><PollCard poll={poll} team={team} /></Column>)}
      </Row>
    </Page>
  )
}
