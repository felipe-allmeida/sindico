import { z } from 'zod'
import { isPhone } from './phone'
import { t } from '../i18n'
import { maxCents, parseMoney } from './money'
import { parseUnitNumbers } from './units'
import { employeeFunctions } from '../api/types'
import { todayISO } from './dates'

// These are built once, when the file loads, before Stryker switches a change on: the tests almost never see it, and each one takes half a minute.
// What runs inside the functions is still tested.
// Stryker disable ObjectLiteral,MethodExpression,ArrowFunction,Regex

// Messages are functions so they are translated when the form is validated.
const email = z.string().trim()
  .min(1, { error: () => t('Enter your e-mail.') })
  .pipe(z.email({ error: () => t('Enter a valid e-mail.') }))

export const emailSchema = z.object({ email })

// A password is never trimmed: spaces at the start and at the end are part of it.
export const passwordSignInSchema = z.object({
  email,
  password: z.string().min(1, { error: () => t('Enter your password.') }),
})

// The new password: 8 to 128 characters, never trimmed, written twice.
const newPassword = {
  password: z.string().min(8, { error: () => t('The password must have 8 to 128 characters.') }).max(128, { error: () => t('The password must have 8 to 128 characters.') }),
  repeat: z.string(),
}
const sameTwice = (form: { password: string; repeat: string }) => form.password === form.repeat
const notSame = { path: ['repeat'], error: () => t('The passwords do not match.') }

export const newPasswordSchema = z.object(newPassword).refine(sameTwice, notSame)
export type NewPasswordForm = z.infer<typeof newPasswordSchema>

/** The new password on My account, after the current one when the person has one; the current one is never trimmed either. */
export const changePasswordSchema = (hasCurrent: boolean) => z.object({
  current: hasCurrent ? z.string().min(1, { error: () => t('Enter your current password.') }) : z.string(),
  ...newPassword,
}).refine(sameTwice, notSame)
export type ChangePasswordForm = z.infer<ReturnType<typeof changePasswordSchema>>

export const codeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, { error: () => t('The code has 6 digits.') }),
})

export const newUnitsSchema = z.object({
  part: z.string().trim().max(20, { error: () => t('The part is too long.') }),
  block: z.string().trim().max(20, { error: () => t('The block is too long.') }),
  numbers: z.string()
    .refine((text) => parseUnitNumbers(text).length > 0, { error: () => t('Enter at least one unit number.') })
    .refine((text) => parseUnitNumbers(text).every((n) => n.length <= 20), { error: () => t('A unit number is too long.') })
    .refine((text) => parseUnitNumbers(text).length <= 500, { error: () => t('Create at most 500 units at a time.') }),
})

/** A unit as it is corrected: the number is required, the part and the block are not. */
export const editUnitSchema = z.object({
  part: z.string().trim().max(20, { error: () => t('The part is too long.') }),
  block: z.string().trim().max(20, { error: () => t('The block is too long.') }),
  number: z.string().trim()
    .min(1, { error: () => t('Enter the number of the unit.') })
    .max(20, { error: () => t('A unit number is too long.') }),
})
export type EditUnitForm = z.infer<typeof editUnitSchema>

/** The e-mail another person signs in with, as the team corrects it. */
export const personEmailSchema = z.object({
  email: z.string().trim()
    .min(1, { error: () => t('Enter the e-mail.') })
    .pipe(z.email({ error: () => t('Enter a valid e-mail.') })),
})
export type PersonEmailForm = z.infer<typeof personEmailSchema>

/** A phone is optional; when typed it needs the area code, so at least ten digits. */
const phone = z.string().trim()
  .refine((value) => value === '' || isPhone(value), { error: () => t('Enter the phone with the area code, such as (51) 99999-0000.') })

export const phoneSchema = z.object({ phone })
export type PhoneForm = z.infer<typeof phoneSchema>

/** What a person changes about themselves: the name, which every building sees, and the phone of this building. */
export const accountSchema = z.object({
  name: z.string().trim()
    .min(1, { error: () => t('Enter the name.') })
    .max(200, { error: () => t('The name is too long.') }),
  phone,
})
export type AccountForm = z.infer<typeof accountSchema>

const newPersonFields = {
  name: z.string().trim()
    .min(1, { error: () => t('Enter the name.') })
    .max(120, { error: () => t('The name is too long.') }),
  email: z.string().trim()
    .min(1, { error: () => t('Enter the e-mail.') })
    .pipe(z.email({ error: () => t('Enter a valid e-mail.') })),
  phone,
  unitId: z.string(),
}

export const newPersonSchema = z.object({
  ...newPersonFields,
  role: z.string(),
  kind: z.string(),
})

/** A person added to a unit: who they are and how they relate to it. */
export const unitPersonSchema = z.object({ name: newPersonFields.name, email: newPersonFields.email, phone, kind: z.string() })

export type UnitPersonForm = z.infer<typeof unitPersonSchema>

/** What is corrected of a person from the page of a unit. The name is not: the account is theirs in other buildings too. */
export const unitPersonChangeSchema = z.object({ email: newPersonFields.email, phone, kind: z.string() })

export type UnitPersonChangeForm = z.infer<typeof unitPersonChangeSchema>

export const newEmployeeSchema = z.object({
  ...newPersonFields,
  jobFunction: z.enum(employeeFunctions, { error: () => t('Choose an option.') }),
  showContact: z.boolean(),
})

export type NewEmployeeForm = z.input<typeof newEmployeeSchema>

export const newCondoSchema = z.object({
  condoName: z.string().trim()
    .min(1, { error: () => t('Enter the name of the building.') })
    .max(120, { error: () => t('The name is too long.') }),
  managerName: z.string().trim()
    .min(1, { error: () => t('Enter the name.') })
    .max(120, { error: () => t('The name is too long.') }),
  managerEmail: z.string().trim()
    .min(1, { error: () => t('Enter the e-mail.') })
    .pipe(z.email({ error: () => t('Enter a valid e-mail.') })),
})
export type NewCondoForm = z.infer<typeof newCondoSchema>

const message = z.string().trim()
  .min(1, { error: () => t('Write the message.') })
  .max(4000, { error: () => t('The message is too long.') })

export const newTicketSchema = z.object({
  subject: z.string().trim()
    .min(1, { error: () => t('Enter the subject.') })
    .max(120, { error: () => t('The subject is too long.') }),
  category: z.enum(['Maintenance', 'Billing', 'Neighbors', 'CommonAreas', 'Documents', 'Other']),
  body: message,
})

export const messageSchema = z.object({ body: message })

const amount = z.string()
  .refine((text) => (parseMoney(text) ?? 0) > 0, { error: () => t('Enter an amount greater than zero, such as 1.234,56.') })
  .refine((text) => (parseMoney(text) ?? 0) <= maxCents, { error: () => t('The amount is too large.') })

const supplier = z.string().trim().max(120, { error: () => t('The supplier name is too long.') })

export const newEntrySchema = z.object({
  account: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: () => t('Enter the date.') }),
  description: z.string().trim()
    .min(1, { error: () => t('Enter the description.') })
    .max(160, { error: () => t('The description is too long.') }),
  category: z.string(),
  amount,
  supplier,
})

export const reasonSchema = z.object({
  reason: z.string().trim()
    .min(1, { error: () => t('Enter the reason.') })
    .max(500, { error: () => t('The reason is too long.') }),
})

export const newProcurementSchema = z.object({
  title: z.string().trim()
    .min(1, { error: () => t('Enter the title.') })
    .max(120, { error: () => t('The title is too long.') }),
  description: z.string().trim().max(2000, { error: () => t('The description is too long.') }),
})

export const newQuoteSchema = z.object({
  supplier: supplier.min(1, { error: () => t('Enter the supplier.') }),
  amount,
  notes: z.string().trim().max(500, { error: () => t('The notes are too long.') }),
})

const title = z.string().trim()
  .min(1, { error: () => t('Enter the title.') })
  .max(120, { error: () => t('The title is too long.') })

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: () => t('Enter the date.') })

export const newObligationSchema = z.object({
  title,
  category: z.string(),
  dueDate: date,
  recurrenceMonths: z.string(),
  leadDays: z.string().trim().regex(/^\d{1,3}$/, { error: () => t('The notice is a number of days from 0 to 180.') })
    .refine((value) => Number(value) <= 180, { error: () => t('The notice is a number of days from 0 to 180.') }),
  notes: z.string().trim().max(1000, { error: () => t('The notes are too long.') }),
})

/** A record that a deadline was done: the day, never after today, who did the service and what was done. */
export const recordSchema = z.object({
  doneOn: date.refine((value) => value <= todayISO(), { error: () => t('Choose a day up to today.') }),
  company: z.string().trim()
    .min(1, { error: () => t('Tell who did the service.') })
    .max(120, { error: () => t('The name of the company takes at most 120 characters.') }),
  note: z.string().trim().max(500, { error: () => t('The notes are too long.') }),
})

export const newNoticeSchema = z.object({
  title,
  body: z.string().trim()
    .min(1, { error: () => t('Write the notice.') })
    .max(4000, { error: () => t('The notice is too long.') }),
})

export const newDocumentSchema = z.object({ title, category: z.string() })

/** The limits of a poll, the same the API checks: an option fits a row of a WhatsApp list. */
export const pollLimits = { question: 120, explanation: 300, option: 24, minOptions: 2, maxOptions: 10 } as const

export const newPollSchema = z.object({
  question: z.string().trim()
    .min(1, { error: () => t('Write the question.') })
    .max(pollLimits.question, { error: () => t('The question is too long.') }),
  explanation: z.string().trim().max(pollLimits.explanation, { error: () => t('The explanation is too long.') }),
  options: z.array(z.object({
    text: z.string().trim()
      .min(1, { error: () => t('Write the option or remove it.') })
      .max(pollLimits.option, { error: () => t('Up to {{max}} letters.', { max: pollLimits.option }) }),
  })).refine((options) => {
    const written = options.map((o) => o.text.trim().toLocaleLowerCase()).filter((text) => text !== '');
    return new Set(written).size === written.length;
  }, {
    error: () => t('Two options are the same.'),
  }),
  counting: z.enum(['Unit', 'Person']),
  ownersOnly: z.boolean(),
  lastDay: date,
})

export const lastDaySchema = z.object({ lastDay: date })

export type NewPollForm = z.infer<typeof newPollSchema>
export type LastDayForm = z.infer<typeof lastDaySchema>

export type NewObligationForm = z.infer<typeof newObligationSchema>
export type RecordForm = z.infer<typeof recordSchema>
export type NewNoticeForm = z.infer<typeof newNoticeSchema>
export type NewDocumentForm = z.infer<typeof newDocumentSchema>
export type NewEntryForm = z.infer<typeof newEntrySchema>
export type ReasonForm = z.infer<typeof reasonSchema>
export type NewProcurementForm = z.infer<typeof newProcurementSchema>
export type NewQuoteForm = z.infer<typeof newQuoteSchema>
export type EmailForm = z.infer<typeof emailSchema>
export type PasswordSignInForm = z.infer<typeof passwordSignInSchema>
export type CodeForm = z.infer<typeof codeSchema>
export type NewUnitsForm = z.infer<typeof newUnitsSchema>
export type NewPersonForm = z.infer<typeof newPersonSchema>
export type NewTicketForm = z.infer<typeof newTicketSchema>
export type MessageForm = z.infer<typeof messageSchema>

export const newVisitSchema = z.object({
  date,
  notes: z.string().trim()
    .min(1, { error: () => t('Write what was seen in the visit.') })
    .max(2000, { error: () => t('The text is too long.') }),
})

export const newSurveySchema = z.object({ title })

export const answerSchema = z.object({
  comment: z.string().trim().max(1000, { error: () => t('The comment is too long.') }),
})

const whole = (max: number) => {
  const error = () => t('Enter a number from 1 to {{max}}.', { max })
  return z.number({ error }).int({ error }).min(1, { error }).max(max, { error })
}

export const contractSchema = z.object({
  responseEnabled: z.boolean(),
  responseHours: whole(72),
  visitsEnabled: z.boolean(),
  visitsCount: whole(31),
  visitsPeriod: z.enum(['Week', 'Month']),
  receiptsEnabled: z.boolean(),
  quotesEnabled: z.boolean(),
  requiredQuotes: whole(5),
  obligationsEnabled: z.boolean(),
  custom: z.array(z.object({
    id: z.string().optional(),
    text: z.string().trim().min(1, { error: () => t('Write the commitment.') }).max(200, { error: () => t('The commitment is too long.') }),
  })).max(10),
}).refine((c) => c.visitsPeriod === 'Month' || c.visitsCount <= 7, { path: ['visitsCount'], error: () => t('Enter a number from 1 to {{max}}.', { max: 7 }) })
export type ContractForm = z.infer<typeof contractSchema>

export type NewVisitForm = z.infer<typeof newVisitSchema>
export type NewSurveyForm = z.infer<typeof newSurveySchema>
export type AnswerForm = z.infer<typeof answerSchema>
