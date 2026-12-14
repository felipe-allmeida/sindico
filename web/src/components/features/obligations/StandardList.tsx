import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useCreateObligation } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Obligation, ObligationCategory } from '../../../api/types'
import { t } from '../../../i18n'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { recurrenceLabel } from '../../../lib/labels'

type StandardDeadline = { key: string; title: string; category: ObligationCategory; recurrenceMonths: number }

/** What every building usually has to keep up to date, in the language of the reader, with how often each one comes back. */
export function standardDeadlines(): StandardDeadline[] {
  return [
    { key: 'permit', title: t('Fire department permit (AVCB)'), category: 'License', recurrenceMonths: 36 },
    { key: 'insurance', title: t('Building insurance'), category: 'Insurance', recurrenceMonths: 12 },
    { key: 'elevators', title: t('Elevator inspection'), category: 'Inspection', recurrenceMonths: 12 },
    { key: 'lightning', title: t('Lightning rod report'), category: 'Inspection', recurrenceMonths: 12 },
    { key: 'tanks', title: t('Cleaning of the water tanks'), category: 'Maintenance', recurrenceMonths: 6 },
    { key: 'extinguishers', title: t('Refill of the fire extinguishers'), category: 'Maintenance', recurrenceMonths: 12 },
    { key: 'pests', title: t('Pest control'), category: 'Maintenance', recurrenceMonths: 6 },
    { key: 'assembly', title: t('Annual general assembly'), category: 'Assembly', recurrenceMonths: 12 },
    { key: 'hoses', title: t('Test of the fire hoses'), category: 'Inspection', recurrenceMonths: 12 },
    { key: 'gate', title: t('Maintenance of the gate and the intercom'), category: 'Maintenance', recurrenceMonths: 6 },
    { key: 'pool', title: t('Analysis of the pool water'), category: 'Inspection', recurrenceMonths: 1 },
    { key: 'grease', title: t('Cleaning of the grease trap'), category: 'Maintenance', recurrenceMonths: 6 },
  ]
}

const same = (a: string, b: string) => a.trim().localeCompare(b.trim(), undefined, { sensitivity: 'base' }) === 0

type StandardListProps = {
  /** The obligations already registered, so the list offers only the ones missing. */
  registered: Obligation[]
  onOther: () => void
  onClose: () => void
}

/**
 * The deadlines every building usually has, to switch on at once for a new building. Each one chosen needs the date it
 * is next due, since an obligation without a date would never warn anyone.
 */
export function StandardList({ registered, onOther, onClose }: StandardListProps): ReactElement {
  const { t } = useTranslation()
  const create = useCreateObligation()
  const missing = standardDeadlines().filter((item) => !registered.some((o) => o.state !== 'Closed' && same(o.title, item.title)))
  const [chosen, setChosen] = useState<Record<string, string>>({})
  const [refused, setRefused] = useState(false)
  const [saving, setSaving] = useState(false)
  const picked = missing.filter((item) => item.key in chosen)
  const undated = picked.filter((item) => !/^\d{4}-\d{2}-\d{2}$/.test(chosen[item.key] ?? ''))

  const toggle = (key: string, on: boolean) => {
    const next = { ...chosen }
    if (on) next[key] = ''
    else delete next[key]
    setChosen(next)
  }

  const save = async () => {
    setRefused(true)
    if (picked.length === 0 || undated.length > 0) return
    setSaving(true)
    // The API records one obligation at a time; what was saved before a failure stays, and leaves the list.
    for (const item of picked) {
      const ok = await create.mutateAsync({ title: item.title, category: item.category, dueDate: chosen[item.key]!, recurrenceMonths: item.recurrenceMonths, notes: '' })
        .then(() => true, () => false)
      if (!ok) { setSaving(false); return }
    }
    setSaving(false)
    onClose()
  }

  return (
    <Card title={t('Standard list')}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('What every building usually has. Choose what applies to this one and say when each is due next.')}
        </Typography>
        {missing.length === 0
          ? <Typography>{t('Every deadline of the standard list is already registered.')}</Typography>
          : (
            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))' }, columnGap: 3 }}>
              {missing.map((item) => {
                const on = item.key in chosen
                const id = `standard-${item.key}`
                return (
                  <Box component="li" key={item.key} sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderBottom: 1, borderColor: 'divider', py: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                      <Checkbox label={item.title} checked={on} onChange={(event) => toggle(item.key, event.target.checked)} />
                      <Typography component="span" variant="caption" sx={{ flex: 'none', color: 'text.secondary' }}>{recurrenceLabel(item.recurrenceMonths)}</Typography>
                    </Box>
                    {on && (
                      <Field label={t('Next due date')} htmlFor={id} error={refused && !chosen[item.key] ? t('Enter the date.') : undefined}>
                        <Input id={id} type="date" value={chosen[item.key]} aria-invalid={refused && !chosen[item.key]}
                          onChange={(event: React.ChangeEvent<HTMLInputElement>) => setChosen({ ...chosen, [item.key]: event.target.value })} />
                      </Field>
                    )}
                  </Box>
                )
              })}
            </Box>
          )}
        {refused && picked.length === 0 && missing.length > 0 && <Typography variant="body2" sx={{ fontWeight: 600, color: 'error.main' }}>{t('Choose at least one deadline.')}</Typography>}
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {missing.length > 0 && (
            <Button variant="contained" disabled={saving} onClick={() => void save()}>
              {saving ? t('Saving…') : t('Add {{count}} deadlines', { count: picked.length })}
            </Button>
          )}
          <Button variant="outlined" color="inherit" onClick={onOther}>{t('Create another deadline')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
