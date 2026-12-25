import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useOpenPoll } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { todayISO } from '../../../lib/dates'
import { newPollSchema, pollLimits, type NewPollForm } from '../../../lib/schemas'
import { Button } from '../../design-system/button/Button'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'
import { Card } from '../../design-system/card/Card'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Icon } from '../../design-system/icon/Icon'
import { Input } from '../../design-system/input/Input'
import { RadioGroup } from '../../design-system/radio-group/RadioGroup'
import { Textarea } from '../../design-system/textarea/Textarea'
import { addDays, maxDays } from './polls'

type NewPollProps = {
  onClose: () => void
}

/** The poll the team writes: the question, from 2 to 10 options, how votes count and the last day. */
export function NewPoll({ onClose }: NewPollProps): ReactElement {
  const { t } = useTranslation()
  const open = useOpenPoll()
  const today = todayISO()
  const form = useForm<NewPollForm>({
    resolver: zodResolver(newPollSchema),
    defaultValues: { question: '', explanation: '', options: [{ text: '' }, { text: '' }], counting: 'Unit', ownersOnly: false, lastDay: addDays(today, 7) },
  })
  const options = useFieldArray({ control: form.control, name: 'options' })
  const errors = form.formState.errors
  const repeated = errors.options?.root?.message ?? errors.options?.message

  const submit = form.handleSubmit(async (values) => {
    const ok = await open.mutateAsync({ ...values, options: values.options.map((o) => o.text) }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('New poll')}>
      <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
        <Row autoColumns={{ minWidth: 360 }} alignItems="flex-start">
          <Column><Stack spacing={2}>
            <Field label={t('Question')} htmlFor="poll-question" error={errors.question?.message}
              hint={t('For example: Should the garden be renovated this year?')}>
              <Input id="poll-question" maxLength={pollLimits.question} aria-invalid={!!errors.question} {...form.register('question')} />
            </Field>
            <Field label={t('Explanation (optional)')} htmlFor="poll-explanation" error={errors.explanation?.message}
              hint={t('What people need to know to choose, such as the cost of each option.')}>
              <Textarea id="poll-explanation" rows={2} maxLength={pollLimits.explanation} aria-invalid={!!errors.explanation} {...form.register('explanation')} />
            </Field>

            <Stack component="fieldset" sx={{ m: 0, p: 0, border: 0, minWidth: 0, gap: 1.5 }}>
              <Typography component="legend" variant="body2" sx={{ p: 0, mb: 1, fontWeight: 600, color: 'text.secondary' }}>
                {t('Options, of up to {{max}} letters each', { max: pollLimits.option })}
              </Typography>
              {options.fields.map((field, index) => (
                <Box key={field.id} sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Field label={t('Option {{number}}', { number: index + 1 })} htmlFor={`poll-option-${index}`} error={errors.options?.[index]?.text?.message}>
                      <Input id={`poll-option-${index}`} maxLength={pollLimits.option} aria-invalid={!!errors.options?.[index]?.text} {...form.register(`options.${index}.text`)} />
                    </Field>
                  </Box>
                  {options.fields.length > pollLimits.minOptions && (
                    <Button variant="text" color="inherit" aria-label={t('Remove option {{number}}', { number: index + 1 })} onClick={() => options.remove(index)}>
                      <Icon name="Close" size={18} />
                    </Button>
                  )}
                </Box>
              ))}
              {repeated && <ErrorNote>{repeated}</ErrorNote>}
              {options.fields.length < pollLimits.maxOptions && (
                <Box>
                  <Button variant="outlined" color="inherit" startIcon={<Icon name="Add" size={18} />} onClick={() => options.append({ text: '' })}>{t('Add option')}</Button>
                </Box>
              )}
            </Stack>

          </Stack></Column>
          <Column><Stack spacing={2}>
            <Controller control={form.control} name="counting" render={({ field }) => (
              <RadioGroup name={field.name} label={t('Each vote stands for')} value={field.value} onChange={(_, value) => field.onChange(value)}
                options={[
                  { value: 'Unit', label: t('A unit: one vote per unit, the last one given by anybody linked to it') },
                  { value: 'Person', label: t('A person: one vote per person, whatever the number of units') },
                ]} />
            )} />
            <Controller control={form.control} name="ownersOnly" render={({ field }) => (
              <Checkbox name={field.name} label={t('Only owners vote')} checked={field.value} onChange={(_, checked) => field.onChange(checked)} />
            )} />
            <Field label={t('Last day')} htmlFor="poll-last-day" error={errors.lastDay?.message}
              hint={t('The poll closes at 20:00 of this day. The team can move it or close the poll earlier.')}>
              <Input id="poll-last-day" type="date" min={addDays(today, 1)} max={addDays(today, maxDays)} aria-invalid={!!errors.lastDay} {...form.register('lastDay')} />
            </Field>

          </Stack></Column>
        </Row>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
          {t('The question, the options and how votes count do not change after the poll opens. A poll asks for an opinion: it does not replace the vote of an assembly.')}
        </Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
          {t('Everyone who can vote and has a registered phone is told on WhatsApp when the poll opens: right away if they wrote in the last day, otherwise when they next write.')}
        </Typography>
        {open.isError && <ErrorNote>{errorMessage(open.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={open.isPending}>{t('Open poll')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
