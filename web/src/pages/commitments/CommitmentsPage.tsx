import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useChangeContract, useContract, useMarkCommitment, useObligations, useStatement, useSurveys, useTicketSummary, useVisits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Contract } from '../../api/types'
import { features, shownContract } from '../../app/features'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Checkbox } from '../../components/design-system/checkbox/Checkbox'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { Ring } from '../../components/design-system/ring/Ring'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { Input } from '../../components/design-system/input/Input'
import { Select } from '../../components/design-system/select/Select'
import { Page } from '../../components/design-system/page/Page'
import { currentMonth, monthName, shiftMonth } from '../../lib/dates'
import { averageLabel } from '../../lib/labels'
import { promises, visitsTitle } from '../../lib/report'
import { contractSchema, type ContractForm } from '../../lib/schemas'
import { ReceiptLine } from '../../components/features/finance/ReceiptLine'
import { ObligationsLine } from '../../components/features/building/ObligationsLine'
import { VisitsLine } from '../../components/features/service/VisitsLine'

/** A block of the screen: a surface with a line around it and the corners of a card. */
const box = { borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2.5 }
/** The name of a block, at the size of the text and in the font of the headings. */
const blockName = { fontFamily: (theme: Theme) => theme.typography.title.fontFamily, fontWeight: 600, color: 'text.secondary' }
/** A paragraph that takes the size of the text around it. */
const line = { m: 0 }
/** A link to another screen under a block, underlined a little below the text. */
const linkSx = { textUnderlineOffset: 4 }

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
    <Page>
      <PageHeader title={t('Commitments')} description={t('What the management promised to the building and how each promise is being kept. Everyone in the building sees this screen.')} />

      <Promised contract={contract.data} />

      <Box component="nav" aria-label={t('Month')}
        sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: { sm: 'space-between' }, gap: 1.5 }}>
        <Box sx={{ display: 'flex', maxWidth: '100%', alignItems: 'center', gap: 1.5 }}>
          <Button variant="outlined" color="inherit" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
          <Typography component="b" variant="title" sx={{ width: 176, minWidth: 0, textAlign: 'center', '&::first-letter': { textTransform: 'uppercase' } }}>{monthName(month)}</Typography>
          <Button variant="outlined" color="inherit" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
        </Box>
        <MuiLink component={Link} to="/report" variant="body2" sx={linkSx}>{t('Open the report of the month')} ›</MuiLink>
      </Box>

      {contract.isError && <ErrorNote>{errorMessage(contract.error)}</ErrorNote>}
      {terms && (terms.responseEnabled || terms.receiptsEnabled || terms.visitsEnabled) && (
        <Commitments>
          {terms.responseEnabled && (
            <Commitment title={t('Answer in {{count}} business hours', { count: summary.data?.targetHours ?? terms.responseHours })} percent={summary.data?.onTimePercent ?? null} to="/tickets" link={t('See requests')} loading={summary.isPending}>
              {summary.data && (() => {
                const { onTime, late, overdue, targetHours } = summary.data
                const judged = onTime + late + overdue
                return (
                  <Box component="p" sx={[line, judged === 0 && { color: 'text.secondary' }]}>
                    {judged === 0
                      ? t('No request reached the deadline in this month.')
                      : <Box component="b" sx={{ fontWeight: 600 }}>{t('{{onTime}} of {{count}} requests answered within {{hours}} business hours.', { onTime, count: judged, hours: targetHours })}</Box>}
                    {overdue > 0 && <Box component="b" sx={{ fontWeight: 600, color: 'error.main' }}> {t('{{count}} late without an answer.', { count: overdue })}</Box>}
                  </Box>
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
        </Commitments>
      )}

      {terms && terms.custom.length > 0 && <Written contract={terms} month={month} />}

      {/* The space above the heading is padding: the page spaces its blocks with margins of its own. */}
      {(terms?.obligationsEnabled || features.survey) && <Typography variant="title" component="h2" sx={{ pt: 1 }}>{t('As it stands today')}</Typography>}
      <Commitments>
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
            ? <Box component="p" sx={line}>{lastSurvey.answers === 0
              ? t('Nobody answered "{{title}}".', { title: lastSurvey.title })
              : t('{{percent}}% satisfied in "{{title}}", with {{count}} answers.', { percent: lastSurvey.result.satisfiedPercent, title: lastSurvey.title, count: lastSurvey.answers })}</Box>
            : <Box component="p" sx={[line, { color: 'text.secondary' }]}>{t('No survey has been closed yet.')}</Box>)}
        </Commitment>}
      </Commitments>
    </Page>
  )
}

/** What was promised to the building; the manager changes the list of the contract here. */
function Promised({ contract }: { contract: Contract | undefined }) {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [editing, setEditing] = useState(false)
  const list = contract ? promises(shownContract(contract)) : []

  return (
    <Box sx={box}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
        <Typography sx={{ fontWeight: 600, color: 'text.secondary' }}>{t('What was promised')}</Typography>
        {me.can(Permission.ContractWrite) && contract && !editing && <Button variant="outlined" color="inherit" onClick={() => setEditing(true)}>{t('Change the contract')}</Button>}
      </Box>
      {!contract ? <Loading /> : editing ? <ContractEditor contract={contract} onClose={() => setEditing(false)} />
        : list.length === 0 ? <Typography sx={{ mt: 1, color: 'text.secondary' }}>{t('This contract has no commitments yet.')}</Typography> : (
          <Box component="ul" sx={{ mt: 1, mb: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5, listStyleType: 'disc', typography: 'body1' }}>
            {list.map((p) => <li key={p.key}>{p.text}</li>)}
          </Box>
        )}
    </Box>
  )
}

/** The commitments the system cannot measure, as the manager marked each one in the month. */
function Written({ contract, month }: { contract: Contract; month: string }) {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const mark = useMarkCommitment(month)
  const marks = me.can(Permission.ContractWrite)

  return (
    <Box component="section" sx={box}>
      <Typography component="h2" sx={blockName}>{t('Other commitments of the contract')}</Typography>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('The system cannot measure these. Each month the manager says whether each one was kept.')}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', mt: 1, mb: 0, p: 0, display: 'flex', flexDirection: 'column' }}>
        {contract.custom.map((c) => (
          <Box component="li" key={c.id}
            sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, borderBottom: 1, borderColor: 'divider', py: 1.25, '&:last-child': { borderBottom: 0 } }}>
            <Box component="span" sx={{ minWidth: 0 }}>{c.text}</Box>
            <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              <StatusTag tone={c.kept === null ? 'off' : c.kept ? 'good' : 'bad'}>
                {c.kept === null ? t('Not marked') : c.kept ? t('Kept') : t('Not kept')}
              </StatusTag>
              {marks && ([true, false] as const).map((kept) => (
                <Button key={String(kept)} variant="outlined" color="inherit" disabled={mark.isPending} aria-pressed={c.kept === kept}
                  aria-label={kept ? t('Mark "{{text}}" as kept', { text: c.text }) : t('Mark "{{text}}" as not kept', { text: c.text })}
                  onClick={() => mark.mutate({ id: c.id, kept: c.kept === kept ? null : kept })}>
                  {kept ? t('Was kept') : t('Was not kept')}
                </Button>
              ))}
            </Box>
          </Box>
        ))}
      </Box>
      {mark.isError && <ErrorNote>{errorMessage(mark.error)}</ErrorNote>}
    </Box>
  )
}

/** A group of fields without the frame a browser draws around it. */
const fieldset = { m: 0, p: 0, border: 0, minWidth: 0 }
/** The name of a group of fields. */
const legend = { p: 0, fontWeight: 600, color: 'text.secondary' }
/** One commitment the system measures: whether it is in the contract, and its numbers. */
const row = { display: 'flex', flexDirection: 'column', gap: 1, borderBottom: 1, borderColor: 'divider', py: 1.5, '&:last-child': { borderBottom: 0 } }
/** The box that puts a commitment in the contract, with its name in bold. */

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
  // The box is drawn from the value of the form, which the form also writes into the input itself.
  const toggle = (name: 'responseEnabled' | 'visitsEnabled' | 'receiptsEnabled' | 'quotesEnabled' | 'obligationsEnabled') =>
    ({ name, checked: form.watch(name), onChange: (_: unknown, checked: boolean) => form.setValue(name, checked, { shouldDirty: true }) })

  return (
    <Box component="form" noValidate sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 2 }}
      onSubmit={form.handleSubmit((values) => change.mutate(values, { onSuccess: onClose }))}>
      <Box component="fieldset" sx={fieldset}>
        <Typography component="legend" variant="body2" sx={legend}>{t('Commitments the system measures')}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Leave checked only what the contract of this building promises.')}</Typography>

        <Box sx={row}>
          <Checkbox {...toggle('responseEnabled')} label={t('Answer every request within a deadline')} />
          <Box sx={{ maxWidth: { sm: 320 } }}>
            <Field label={t('Business hours to answer a request')} htmlFor="contract-hours" error={errors.responseHours?.message}>
              <Input id="contract-hours" type="number" inputMode="numeric" min={1} max={72} {...form.register('responseHours', { valueAsNumber: true })} />
            </Field>
          </Box>
        </Box>

        {features.visits && (
        <Box sx={row}>
          <Checkbox {...toggle('visitsEnabled')} label={t('Visit the building')} />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5, maxWidth: { sm: 448 } }}>
            <Field label={t('Number of visits')} htmlFor="contract-visits" error={errors.visitsCount?.message}>
              <Input id="contract-visits" type="number" inputMode="numeric" min={1} max={31} {...form.register('visitsCount', { valueAsNumber: true })} />
            </Field>
            <Controller control={form.control} name="visitsPeriod" render={({ field }) => (
              <Select id="contract-period" label={t('Visits counted by')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                options={[{ value: 'Week', label: t('Week') }, { value: 'Month', label: t('Month') }]} />
            )} />
          </Box>
        </Box>
        )}

        {features.accounts && (
          <Box sx={row}>
            <Checkbox {...toggle('receiptsEnabled')} label={t('Show the receipt of every expense')} />
          </Box>
        )}

        {features.procurements && (
          <Box sx={row}>
            <Checkbox {...toggle('quotesEnabled')} label={t('Gather quotes for every hiring')} />
            <Box sx={{ maxWidth: { sm: 320 } }}>
              <Field label={t('Quotes for every hiring')} htmlFor="contract-quotes" error={errors.requiredQuotes?.message}>
                <Input id="contract-quotes" type="number" inputMode="numeric" min={1} max={5} {...form.register('requiredQuotes', { valueAsNumber: true })} />
              </Field>
            </Box>
          </Box>
        )}

        <Box sx={row}>
          <Checkbox {...toggle('obligationsEnabled')} label={t('Keep the obligations of the building up to date')} />
        </Box>
      </Box>

      <Box component="fieldset" sx={[fieldset, { display: 'flex', flexDirection: 'column', gap: 1 }]}>
        <Typography component="legend" variant="body2" sx={legend}>{t('Commitments written by the manager')}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('The system cannot measure these. Each month the manager says whether each one was kept.')}</Typography>
        {written.fields.map((field, index) => (
          <Box key={field.key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Field label={t('Commitment {{number}}', { number: index + 1 })} htmlFor={`contract-custom-${index}`} error={errors.custom?.[index]?.text?.message}>
                <Input id={`contract-custom-${index}`} maxLength={200} {...form.register(`custom.${index}.text`)} />
              </Field>
            </Box>
            <Box sx={{ mt: 3 }}><Button variant="outlined" color="inherit" aria-label={t('Remove commitment {{number}}', { number: index + 1 })} onClick={() => written.remove(index)}>{t('Remove')}</Button></Box>
          </Box>
        ))}
        {written.fields.length < 10 && (
          <div><Button variant="outlined" color="inherit" onClick={() => written.append({ text: '' })}>{t('Add a commitment')}</Button></div>
        )}
      </Box>

      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('The change applies from now on. Requests already opened keep the deadline they had. Everyone in the building sees the new terms.')}</Typography>
      {change.isError && <ErrorNote>{errorMessage(change.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={change.isPending}>{t('Save contract')}</Button>
        <Button type="button" variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Box>
  )
}

/** The commitments side by side on a wide screen, one under the other on a narrow one. */
function Commitments({ children }: { children: ReactNode }) {
  return <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>{children}</Box>
}

function Commitment({ title, value, percent, unit, to, link, loading, children }: {
  title: string; value?: string; percent?: number | null; unit?: string; to: string; link: string; loading: boolean; children: ReactNode
}) {
  return (
    <Box component="section" sx={[box, { display: 'flex', flexDirection: 'column' }]}>
      <Typography component="h2" sx={blockName}>{title}</Typography>
      {loading ? <Loading /> : (
        <>
          {percent !== undefined ? <Box sx={{ mt: 1.5 }}><Ring percent={percent} size={104} /></Box> : (
            <Typography sx={{ mt: 1, display: 'flex', alignItems: 'baseline', gap: 1 }}>
              <Typography component="b" variant="hero" sx={{ lineHeight: 1 }}>{value}</Typography>
              {unit && <Box component="span" sx={{ color: 'text.secondary' }}>{unit}</Box>}
            </Typography>
          )}
          <Typography variant="body2" component="div" sx={{ mt: 1.5 }}>{children}</Typography>
        </>
      )}
      <MuiLink component={Link} to={to} variant="body2" sx={[linkSx, { mt: 'auto', pt: 1.5 }]}>{link} ›</MuiLink>
    </Box>
  )
}
