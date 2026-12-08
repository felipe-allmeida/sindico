import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversationSummary, useTicketOverview } from '../api/queries'
import { Card } from '../components/ui'
import { whenLabel } from '../lib/dates'
import { categoryLabel } from '../lib/labels'

const link = 'text-[14.5px] underline underline-offset-4'

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-[14.5px]">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** What the team has to look at: how the assistant is used, what it could not answer and the requests that stay open. */
export function ServicePanel() {
  const { t } = useTranslation()
  const assistant = useConversationSummary()
  const requests = useTicketOverview()

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] gap-3">
      {assistant.data && (
        <Card title={t('WhatsApp assistant, last {{count}} days', { count: assistant.data.days })}
          action={<Link to="/conversations" className={link}>{t('See conversations')}</Link>}>
          <Rows rows={[
            [t('People who wrote'), assistant.data.people],
            [t('Messages received'), assistant.data.messages],
            [t('Questions answered without the team'), assistant.data.answered],
            [t('Questions with nothing registered'), assistant.data.noAnswer],
            [t('Messages that became a request'), assistant.data.requestsOpened],
          ]} />
        </Card>
      )}

      {assistant.data && (
        <Card title={t('Questions without an answer')} action={<Link to="/info" className={link}>{t('Building information')}</Link>}>
          {assistant.data.unanswered.length === 0 ? <p className="text-muted">{t('No question was left without an answer.')}</p> : (
            <>
              <ul className="flex flex-col divide-y divide-line">
                {assistant.data.unanswered.map((q) => (
                  <li key={q.userId + q.at}>
                    <Link to={`/conversations/${q.userId}`} className="-mx-2 block rounded-lg px-2 py-2 hover:bg-accent-soft">
                      <span className="line-clamp-2">{q.text}</span>
                      <span className="block text-[13px] text-muted">{whenLabel(q.at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[13px] text-muted">{t('Register the answer in the common areas or in a document and the assistant starts answering it.')}</p>
            </>
          )}
        </Card>
      )}

      {requests.data && (
        <Card title={t('Requests open for more than {{count}} days', { count: requests.data.stalledDays })}
          action={<Link to="/tickets" className={link}>{t('See requests')}</Link>}>
          {requests.data.stalled === 0 ? <p className="text-muted">{t('No request is waiting that long.')}</p> : (
            <>
              <p className="mb-1 text-[28px] font-bold leading-none text-warn tabular-nums">{requests.data.stalled}</p>
              <ul className="flex flex-col divide-y divide-line">
                {requests.data.oldest.map((ticket) => (
                  <li key={ticket.id}>
                    <Link to={`/tickets/${ticket.id}`} className="-mx-2 block rounded-lg px-2 py-2 hover:bg-accent-soft">
                      <span className="block truncate font-semibold">{ticket.subject}</span>
                      <span className="block text-[13px] text-muted">{t('Protocol {{number}}', { number: ticket.number })} · {t('opened {{when}}', { when: whenLabel(ticket.openedAt) })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      {requests.data && (
        <Card title={t('Requests by subject, last {{count}} days', { count: requests.data.days })}>
          {requests.data.opened === 0 ? <p className="text-muted">{t('No request was opened in the period.')}</p> : (
            <Rows rows={requests.data.byCategory.map((c) => [categoryLabel(c.category), c.count])} />
          )}
          <p className="mt-3 text-[14.5px] text-muted">
            {requests.data.averageResolutionHours === null
              ? t('No request was resolved in the period.')
              : t('{{resolved}} resolved, in {{hours}} hours on average from opening.', { resolved: requests.data.resolved, hours: requests.data.averageResolutionHours })}
          </p>
        </Card>
      )}
    </div>
  )
}
