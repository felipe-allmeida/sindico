import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useChangeContract, useContract, useMarkCommitment, useObligations, useStatement, useSurveys, useTicketSummary, useVisits } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type Contract } from '../api/types'
import { features, shownContract } from '../app/features'
import { useCurrentUser } from '../app/me'
import { Button, ErrorNote, Field, Loading, Ring, cx, inputClass, toneClass } from '../components/ui'
import { currentMonth, monthName, shiftMonth } from '../lib/dates'
import { averageLabel } from '../lib/labels'
import { promises, visitsTitle } from '../lib/report'
import { contractSchema, type ContractForm } from '../lib/schemas'
import { ReceiptLine } from './AccountsPage'
import { ObligationsLine } from './ObligationsPage'
import { VisitsLine } from './VisitsPage'

export function CommitmentsPage() {
  const { t } = useTranslation()
  const [month, setMonth] = useState(currentMonth())
  const contract = useContract(month)
  const terms = contract.data && shownContract(contract.data)
  const summary = useTicketSummary(month, terms?.responseEnabled === true)
  const statement = useStatement(month, terms?.receiptsEnabled === true)
  const visits = useVisits(month, terms?.visitsEnabled === true)
  const obligations = useObligations(terms?.obligationsEnabled === true)
  const surveys = useSurveys(features.survey)
  const lastSurvey = surveys.data?.find((s) => s.closedAt !== null && s.result !== null)

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[32px] leading-tight">{t('Commitments')}</h1>
        <p className="text-muted">{t('What the management promised to the building and how each promise is being kept. Everyone in the building sees this screen.')}</p>
      </header>

      <Promised contract={contract.data} />

      <nav aria-label={t('Month')} className="flex items-center gap-3">
        <Button variant="ghost" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
        <b className="min-w-[11rem] text-center font-display text-[19px] first-letter:uppercase">{monthName(month)}</b>
        <Button variant="ghost" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
        <Link to="/report" className="ml-auto text-[14.5px] underline underline-offset-4">{t('Open the report of the month')} ›</Link>
      </nav>

      {contract.isError && <ErrorNote>{errorMessage(contract.error)}</ErrorNote>}
      {terms && (terms.responseEnabled || terms.receiptsEnabled || terms.visitsEnabled) && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          {terms.responseEnabled && (
            <Commitment title={t('Answer in {{count}} business hours', { count: summary.data?.targetHours ?? terms.responseHours })} percent={summary.data?.onTimePercent ?? null} to="/tickets" link={t('See requests')} loading={summary.isPending}>
              {summary.data && (() => {
                const { onTime, late, overdue, targetHours } = summary.data
                const judged = onTime + late + overdue
                return (
                  <p className={judged === 0 ? 'text-muted' : undefined}>
                    {judged === 0
                      ? t('No request reached the deadline in this month.')
                      : <b className="font-semibold">{t('{{onTime}} of {{count}} requests answered within {{hours}} business hours.', { onTime, count: judged, hours: targetHours })}</b>}
                    {overdue > 0 && <b className="font-semibold text-danger"> {t('{{count}} late without an answer.', { count: overdue })}</b>}
                  </p>
                )
              })()}
            </Commitment>
          )}

          {terms.receiptsEnabled && (
            <Commitment title={t('Every expense with a receipt')} percent={statement.data?.receiptPercent ?? null} to="/accounts" link={t('See accounts')} loading={statement.isPending}>
              {statement.data && <ReceiptLine expenses={statement.data.expenses} withReceipt={statement.data.withReceipt} percent={statement.data.receiptPercent} />}
            </Commitment>
          )}

          {terms.visitsEnabled && (
            <Commitment title={visitsTitle(terms.visitsCount, terms.visitsPeriod)} percent={visits.data?.keptPercent ?? null} to="/visits" link={t('See visits')} loading={visits.isPending}>
              {visits.data && <VisitsLine visits={visits.data} />}
            </Commitment>
          )}
        </div>
      )}

      {terms && terms.custom.length > 0 && <Written contract={terms} month={month} />}

      {(terms?.obligationsEnabled || features.survey) && <h2 className="mt-2 text-[17px] font-bold">{t('As it stands today')}</h2>}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {terms?.obligationsEnabled && (
          <Commitment title={t('Obligations of the building up to date')} value={obligations.data ? String(obligations.data.overdue) : '—'}
            unit={obligations.data ? t('overdue', { count: obligations.data.overdue }) : undefined}
            to="/obligations" link={t('See obligations')} loading={obligations.isPending}>
            {obligations.data && <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />}
          </Commitment>
        )}

        {features.survey && <Commitment title={t('Satisfaction of the residents')} value={lastSurvey?.result ? averageLabel(lastSurvey.result) : '—'}
          unit={lastSurvey ? t('out of 5') : undefined} to="/survey" link={t('See surveys')} loading={surveys.isPending}>
          {surveys.data && (lastSurvey?.result
            ? <p>{lastSurvey.answers === 0
              ? t('Nobody answered "{{title}}".', { title: lastSurvey.title })
              : t('{{percent}}% satisfied in "{{title}}", with {{count}} answers.', { percent: lastSurvey.result.satisfiedPercent, title: lastSurvey.title, count: lastSurvey.answers })}</p>
            : <p className="text-muted">{t('No survey has been closed yet.')}</p>)}
        </Commitment>}
      </div>
    </div>
  )
}

/** What was promised to the building; the manager changes the list of the contract here. */
function Promised({ contract }: { contract: Contract | undefined }) {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [editing, setEditing] = useState(false)
  const list = contract ? promises(shownContract(contract)) : []

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] font-semibold text-muted">{t('What was promised')}</p>
        {me.can(Permission.ContractWrite) && contract && !editing && <Button variant="ghost" onClick={() => setEditing(true)}>{t('Change the contract')}</Button>}
      </div>
      {!contract ? <Loading /> : editing ? <ContractEditor contract={contract} onClose={() => setEditing(false)} />
        : list.length === 0 ? <p className="mt-2 text-muted">{t('This contract has no commitments yet.')}</p> : (
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-[15px]">
            {list.map((p) => <li key={p.key}>{p.text}</li>)}
          </ul>
        )}
    </div>
  )
}

/** The commitments the system cannot measure, as the manager marked each one in the month. */
function Written({ contract, month }: { contract: Contract; month: string }) {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const mark = useMarkCommitment(month)
  const marks = me.can(Permission.ContractWrite)

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-[15px] font-semibold text-muted">{t('Other commitments of the contract')}</h2>
      <p className="text-[13.5px] text-muted">{t('The system cannot measure these. Each month the manager says whether each one was kept.')}</p>
      <ul className="mt-2 flex flex-col">
        {contract.custom.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2.5 last:border-0">
            <span className="min-w-0 text-[15px]">{c.text}</span>
            <span className="flex flex-wrap items-center gap-2">
              <span className={cx('inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold', toneClass[c.kept === null ? 'off' : c.kept ? 'good' : 'bad'])}>
                {c.kept === null ? t('Not marked') : c.kept ? t('Kept') : t('Not kept')}
              </span>
              {marks && ([true, false] as const).map((kept) => (
                <Button key={String(kept)} variant="ghost" disabled={mark.isPending} aria-pressed={c.kept === kept}
                  aria-label={kept ? t('Mark "{{text}}" as kept', { text: c.text }) : t('Mark "{{text}}" as not kept', { text: c.text })}
                  onClick={() => mark.mutate({ id: c.id, kept: c.kept === kept ? null : kept })}>
                  {kept ? t('Was kept') : t('Was not kept')}
                </Button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {mark.isError && <ErrorNote>{errorMessage(mark.error)}</ErrorNote>}
    </section>
  )
}

function ContractEditor({ contract, onClose }: { contract: Contract; onClose: () => void }) {
  const { t } = useTranslation()
  const change = useChangeContract()
  const { custom, updatedAt: _, ...terms } = contract
  const form = useForm<ContractForm>({
    resolver: zodResolver(contractSchema),
    defaultValues: { ...terms, custom: custom.map((c) => ({ id: c.id, text: c.text })) },
  })
  const written = useFieldArray({ control: form.control, name: 'custom', keyName: 'key' })
  const errors = form.formState.errors
  const check = 'size-4 accent-accent'
  const row = 'flex flex-col gap-2 border-b border-line py-3 last:border-0'
  const toggle = 'flex items-center gap-2 text-[15px] font-semibold'

  return (
    <form noValidate className="mt-3 flex flex-col gap-4" onSubmit={form.handleSubmit((values) => change.mutate(values, { onSuccess: onClose }))}>
      <fieldset>
        <legend className="text-[14px] font-semibold text-muted">{t('Commitments the system measures')}</legend>
        <p className="text-[13.5px] text-muted">{t('Leave checked only what the contract of this building promises.')}</p>

        <div className={row}>
          <label className={toggle}><input type="checkbox" className={check} {...form.register('responseEnabled')} />{t('Answer every request within a deadline')}</label>
          <div className="sm:max-w-xs">
            <Field label={t('Business hours to answer a request')} htmlFor="contract-hours" error={errors.responseHours?.message}>
              <input id="contract-hours" type="number" inputMode="numeric" min={1} max={72} className={inputClass} {...form.register('responseHours', { valueAsNumber: true })} />
            </Field>
          </div>
        </div>

        {features.visits && (
        <div className={row}>
          <label className={toggle}><input type="checkbox" className={check} {...form.register('visitsEnabled')} />{t('Visit the building')}</label>
          <div className="grid grid-cols-1 gap-3 sm:max-w-md sm:grid-cols-2">
            <Field label={t('Number of visits')} htmlFor="contract-visits" error={errors.visitsCount?.message}>
              <input id="contract-visits" type="number" inputMode="numeric" min={1} max={31} className={inputClass} {...form.register('visitsCount', { valueAsNumber: true })} />
            </Field>
            <Field label={t('Visits counted by')} htmlFor="contract-period">
              <select id="contract-period" className={inputClass} {...form.register('visitsPeriod')}>
                <option value="Week">{t('Week')}</option>
                <option value="Month">{t('Month')}</option>
              </select>
            </Field>
          </div>
        </div>
        )}

        {features.accounts && (
          <div className={row}>
            <label className={toggle}><input type="checkbox" className={check} {...form.register('receiptsEnabled')} />{t('Show the receipt of every expense')}</label>
          </div>
        )}

        {features.procurements && (
          <div className={row}>
            <label className={toggle}><input type="checkbox" className={check} {...form.register('quotesEnabled')} />{t('Gather quotes for every hiring')}</label>
            <div className="sm:max-w-xs">
              <Field label={t('Quotes for every hiring')} htmlFor="contract-quotes" error={errors.requiredQuotes?.message}>
                <input id="contract-quotes" type="number" inputMode="numeric" min={1} max={5} className={inputClass} {...form.register('requiredQuotes', { valueAsNumber: true })} />
              </Field>
            </div>
          </div>
        )}

        <div className={row}>
          <label className={toggle}><input type="checkbox" className={check} {...form.register('obligationsEnabled')} />{t('Keep the obligations of the building up to date')}</label>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-[14px] font-semibold text-muted">{t('Commitments written by the manager')}</legend>
        <p className="text-[13.5px] text-muted">{t('The system cannot measure these. Each month the manager says whether each one was kept.')}</p>
        {written.fields.map((field, index) => (
          <div key={field.key} className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Field label={t('Commitment {{number}}', { number: index + 1 })} htmlFor={`contract-custom-${index}`} error={errors.custom?.[index]?.text?.message}>
                <input id={`contract-custom-${index}`} maxLength={200} className={inputClass} {...form.register(`custom.${index}.text`)} />
              </Field>
            </div>
            <Button variant="ghost" className="mt-6" aria-label={t('Remove commitment {{number}}', { number: index + 1 })} onClick={() => written.remove(index)}>{t('Remove')}</Button>
          </div>
        ))}
        {written.fields.length < 10 && (
          <div><Button variant="ghost" onClick={() => written.append({ text: '' })}>{t('Add a commitment')}</Button></div>
        )}
      </fieldset>

      <p className="text-[14px] text-muted">{t('The change applies from now on. Requests already opened keep the deadline they had. Everyone in the building sees the new terms.')}</p>
      {change.isError && <ErrorNote>{errorMessage(change.error)}</ErrorNote>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={change.isPending}>{t('Save contract')}</Button>
        <Button type="button" variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
      </div>
    </form>
  )
}

function Commitment({ title, value, percent, unit, to, link, loading, children }: {
  title: string; value?: string; percent?: number | null; unit?: string; to: string; link: string; loading: boolean; children: ReactNode
}) {
  return (
    <section className="flex flex-col rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-[15px] font-semibold text-muted">{title}</h2>
      {loading ? <Loading /> : (
        <>
          {percent !== undefined ? <div className="mt-3"><Ring percent={percent} size={104} /></div> : (
            <p className="mt-2 flex items-baseline gap-2">
              <b className="font-display text-[40px] font-bold leading-none">{value}</b>
              {unit && <span className="text-muted">{unit}</span>}
            </p>
          )}
          <div className="mt-3 text-[14.5px]">{children}</div>
        </>
      )}
      <Link to={to} className="mt-auto pt-3 text-[14.5px] underline underline-offset-4">{link} ›</Link>
    </section>
  )
}
