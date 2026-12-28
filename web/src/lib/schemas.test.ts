import { describe, expect, it } from 'vitest'
import { t } from '../i18n'
import {
  answerSchema, changePasswordSchema, codeSchema, contractSchema, emailSchema, messageSchema, newCondoSchema, newDocumentSchema, newEntrySchema,
  newNoticeSchema, newObligationSchema, newPersonSchema, newProcurementSchema, newQuoteSchema, newSurveySchema, newTicketSchema,
  newPasswordSchema, newUnitsSchema, newVisitSchema, passwordSignInSchema, phoneSchema, reasonSchema, recordSchema,
} from './schemas'

const first = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message

describe('forms', () => {
  it('validates the e-mail', () => {
    expect(emailSchema.safeParse({ email: ' ana@predio.test ' }).data).toEqual({ email: 'ana@predio.test' })
    expect(first(emailSchema.safeParse({ email: '' }))).toBe('Informe seu e-mail.')
    expect(first(emailSchema.safeParse({ email: 'ana' }))).toBe('Informe um e-mail válido.')
  })

  it('signs in with the e-mail as written and the password exactly as typed', () => {
    expect(passwordSignInSchema.safeParse({ email: ' ana@predio.test ', password: '  segredo  ' }).data).toEqual({ email: 'ana@predio.test', password: '  segredo  ' })
    expect(passwordSignInSchema.safeParse({ email: 'ana@predio.test', password: ' ' }).success).toBe(true)
    expect(first(passwordSignInSchema.safeParse({ email: 'ana@predio.test', password: '' }))).toBe('Informe sua senha.')
    expect(first(passwordSignInSchema.safeParse({ email: 'ana', password: 'x' }))).toBe('Informe um e-mail válido.')
  })

  it('changes the password with the current one only when the person has one, never trimmed', () => {
    const withCurrent = changePasswordSchema(true)
    expect(withCurrent.safeParse({ current: ' velha ', password: ' segredo novo ', repeat: ' segredo novo ' }).data)
      .toEqual({ current: ' velha ', password: ' segredo novo ', repeat: ' segredo novo ' })
    expect(withCurrent.safeParse({ current: ' ', password: 'segredo-novo', repeat: 'segredo-novo' }).success).toBe(true)
    expect(first(withCurrent.safeParse({ current: '', password: 'segredo-novo', repeat: 'segredo-novo' }))).toBe('Informe sua senha atual.')
    expect(first(withCurrent.safeParse({ current: 'velha', password: '1234567', repeat: '1234567' }))).toBe('A senha deve ter de 8 a 128 caracteres.')
    expect(first(withCurrent.safeParse({ current: 'velha', password: 'x'.repeat(129), repeat: 'x'.repeat(129) }))).toBe('A senha deve ter de 8 a 128 caracteres.')
    expect(withCurrent.safeParse({ current: 'velha', password: 'x'.repeat(128), repeat: 'x'.repeat(128) }).success).toBe(true)
    expect(withCurrent.safeParse({ current: 'velha', password: '12345678', repeat: '12345678' }).success).toBe(true)
    expect(first(withCurrent.safeParse({ current: 'velha', password: 'segredo-novo', repeat: 'segredo-nova' }))).toBe('As senhas não são iguais.')

    const without = changePasswordSchema(false)
    expect(without.safeParse({ current: '', password: 'segredo-novo', repeat: 'segredo-novo' }).success).toBe(true)
    expect(first(without.safeParse({ current: '', password: 'segredo-novo', repeat: 'segredo-nova' }))).toBe('As senhas não são iguais.')
  })

  it('shows two different new passwords under the repeated one', () => {
    const different = [{ message: 'As senhas não são iguais.', path: ['repeat'] }]
    expect(problem(newPasswordSchema, { password: 'segredo-novo', repeat: 'segredo-nova' })).toEqual(different)
    expect(problem(changePasswordSchema(true), { current: 'velha', password: 'segredo-novo', repeat: 'segredo-nova' })).toEqual(different)
    expect(problem(changePasswordSchema(false), { current: '', password: 'segredo-novo', repeat: 'segredo-nova' })).toEqual(different)
    expect(newPasswordSchema.safeParse({ password: ' segredo novo ', repeat: ' segredo novo ' }).data).toEqual({ password: ' segredo novo ', repeat: ' segredo novo ' })
  })

  it('requires a 6-digit code', () => {
    expect(codeSchema.safeParse({ code: ' 123456 ' }).success).toBe(true)
    expect(codeSchema.safeParse({ code: '12345' }).success).toBe(false)
    expect(codeSchema.safeParse({ code: '12a456' }).success).toBe(false)
  })

  it('validates new units', () => {
    expect(newUnitsSchema.safeParse({ part: ' Residencial ', block: ' a ', numbers: '101-104' }).data).toEqual({ part: 'Residencial', block: 'a', numbers: '101-104' })
    expect(first(newUnitsSchema.safeParse({ part: 'x'.repeat(21), block: '', numbers: '1' }))).toBe('A parte está longa demais.')
    expect(first(newUnitsSchema.safeParse({ part: '', block: '', numbers: ' , ' }))).toBe('Informe pelo menos um número de unidade.')
    expect(first(newUnitsSchema.safeParse({ part: '', block: 'x'.repeat(21), numbers: '1' }))).toBe('O bloco está longo demais.')
    expect(newUnitsSchema.safeParse({ part: '', block: 'x'.repeat(20), numbers: '1'.repeat(20) }).success).toBe(true)
    expect(first(newUnitsSchema.safeParse({ part: '', block: '', numbers: 'x'.repeat(21) }))).toBe('Um dos números de unidade está longo demais.')
    expect(newUnitsSchema.safeParse({ part: '', block: '', numbers: '1-200,201-400,401-500' }).success).toBe(true)
    expect(first(newUnitsSchema.safeParse({ part: '', block: '', numbers: '1-200,201-400,401-501' }))).toBe('Crie no máximo 500 unidades por vez.')
  })

  it('validates a new person', () => {
    const base = { role: 'Resident', phone: '', unitId: '', kind: 'Owner' }
    expect(newPersonSchema.safeParse({ ...base, name: ' Ana ', email: ' ana@predio.test ' }).data).toMatchObject({ name: 'Ana', email: 'ana@predio.test' })
    const bad = newPersonSchema.safeParse({ ...base, name: '', email: '' })
    expect(bad.error?.issues.map((i) => i.message)).toEqual(['Informe o nome.', 'Informe o e-mail.'])
    expect(first(newPersonSchema.safeParse({ ...base, name: 'x'.repeat(121), email: 'a@b.co' }))).toBe('O nome está longo demais.')
    expect(newPersonSchema.safeParse({ ...base, name: 'x'.repeat(120), email: 'a@b.co' }).success).toBe(true)
    expect(first(newPersonSchema.safeParse({ ...base, name: 'Ana', email: 'ana' }))).toBe('Informe um e-mail válido.')
    expect(first(newPersonSchema.safeParse({ ...base, name: 'Ana', email: 'a@b.co', phone: '9999-0000' }))).toBe('Informe o celular com DDD, como (51) 99999-0000.')
    expect(newPersonSchema.safeParse({ ...base, name: 'Ana', email: 'a@b.co', phone: ' (51) 99999-0000 ' }).data).toMatchObject({ phone: '(51) 99999-0000' })
  })
})

type Schema = { safeParse: (value: unknown) => { success: boolean; data?: unknown; error?: { issues: { message: string; path: PropertyKey[] }[] } } }

/** A field that is trimmed and has a longest length, and is required when `required` names its message. */
interface TextField { schema: Schema; valid: Record<string, unknown>; field: string; max: number; tooLong: string; required?: string }

const textFields: Record<string, TextField> = {
  'name of the building': { schema: newCondoSchema, valid: { condoName: 'Ed. Aurora', managerName: 'Ana', managerEmail: 'ana@predio.test' }, field: 'condoName', max: 120, tooLong: 'The name is too long.', required: 'Enter the name of the building.' },
  'name of the manager': { schema: newCondoSchema, valid: { condoName: 'Ed. Aurora', managerName: 'Ana', managerEmail: 'ana@predio.test' }, field: 'managerName', max: 120, tooLong: 'The name is too long.', required: 'Enter the name.' },
  'subject of a request': { schema: newTicketSchema, valid: { subject: 'Vazamento', category: 'Maintenance', body: 'Pinga no teto.' }, field: 'subject', max: 120, tooLong: 'The subject is too long.', required: 'Enter the subject.' },
  'text of a request': { schema: newTicketSchema, valid: { subject: 'Vazamento', category: 'Maintenance', body: 'Pinga no teto.' }, field: 'body', max: 4000, tooLong: 'The message is too long.', required: 'Write the message.' },
  'reply': { schema: messageSchema, valid: { body: 'Obrigado.' }, field: 'body', max: 4000, tooLong: 'The message is too long.', required: 'Write the message.' },
  'description of an entry': { schema: newEntrySchema, valid: { account: 'a1', date: '2026-12-14', description: 'Conta de luz', category: 'Power', amount: '120,50', supplier: '' }, field: 'description', max: 160, tooLong: 'The description is too long.', required: 'Enter the description.' },
  'supplier of an entry': { schema: newEntrySchema, valid: { account: 'a1', date: '2026-12-14', description: 'Conta de luz', category: 'Power', amount: '120,50', supplier: '' }, field: 'supplier', max: 120, tooLong: 'The supplier name is too long.' },
  'reason': { schema: reasonSchema, valid: { reason: 'Lançado em dobro.' }, field: 'reason', max: 500, tooLong: 'The reason is too long.', required: 'Enter the reason.' },
  'title of a purchase': { schema: newProcurementSchema, valid: { title: 'Pintura', description: '' }, field: 'title', max: 120, tooLong: 'The title is too long.', required: 'Enter the title.' },
  'description of a purchase': { schema: newProcurementSchema, valid: { title: 'Pintura', description: '' }, field: 'description', max: 2000, tooLong: 'The description is too long.' },
  'supplier of a quote': { schema: newQuoteSchema, valid: { supplier: 'Tintas Sul', amount: '1.500,00', notes: '' }, field: 'supplier', max: 120, tooLong: 'The supplier name is too long.', required: 'Enter the supplier.' },
  'notes of a quote': { schema: newQuoteSchema, valid: { supplier: 'Tintas Sul', amount: '1.500,00', notes: '' }, field: 'notes', max: 500, tooLong: 'The notes are too long.' },
  'title of an obligation': { schema: newObligationSchema, valid: { title: 'Extintores', category: 'Safety', dueDate: '2026-12-14', recurrenceMonths: '12', leadDays: '30', notes: '' }, field: 'title', max: 120, tooLong: 'The title is too long.', required: 'Enter the title.' },
  'notes of an obligation': { schema: newObligationSchema, valid: { title: 'Extintores', category: 'Safety', dueDate: '2026-12-14', recurrenceMonths: '12', leadDays: '30', notes: '' }, field: 'notes', max: 1000, tooLong: 'The notes are too long.' },
  'note of a completion': { schema: recordSchema, valid: { doneOn: '2026-12-14', company: 'Empresa Modelo', note: '' }, field: 'note', max: 500, tooLong: 'The notes are too long.' },
  'company of a completion': { schema: recordSchema, valid: { doneOn: '2026-12-14', company: 'Empresa Modelo', note: '' }, field: 'company', max: 120, tooLong: 'The name of the company takes at most 120 characters.', required: 'Tell who did the service.' },
  'title of a notice': { schema: newNoticeSchema, valid: { title: 'Água', body: 'Sem água das 9h às 12h.' }, field: 'title', max: 120, tooLong: 'The title is too long.', required: 'Enter the title.' },
  'text of a notice': { schema: newNoticeSchema, valid: { title: 'Água', body: 'Sem água das 9h às 12h.' }, field: 'body', max: 4000, tooLong: 'The notice is too long.', required: 'Write the notice.' },
  'title of a document': { schema: newDocumentSchema, valid: { title: 'Ata', category: 'Minutes' }, field: 'title', max: 120, tooLong: 'The title is too long.', required: 'Enter the title.' },
  'text of a visit': { schema: newVisitSchema, valid: { date: '2026-12-14', notes: 'Bombas ok.' }, field: 'notes', max: 2000, tooLong: 'The text is too long.', required: 'Write what was seen in the visit.' },
  'title of a survey': { schema: newSurveySchema, valid: { title: 'Pintura da fachada' }, field: 'title', max: 120, tooLong: 'The title is too long.', required: 'Enter the title.' },
  'comment of an answer': { schema: answerSchema, valid: { comment: '' }, field: 'comment', max: 1000, tooLong: 'The comment is too long.' },
}

/** The only problem of a form, as the message and the field it is shown under. */
const problem = (schema: Schema, value: unknown) => {
  const issues = schema.safeParse(value).error?.issues ?? []
  return issues.map((issue) => ({ message: issue.message, path: issue.path }))
}

describe('the text fields of the forms', () => {
  for (const [name, { schema, valid, field, max, tooLong, required }] of Object.entries(textFields)) {
    it(`takes the ${name} up to ${max} characters, without the spaces around it`, () => {
      const longest = 'x'.repeat(max)
      expect(schema.safeParse(valid).success).toBe(true)
      expect(schema.safeParse({ ...valid, [field]: `  ${longest}  ` }).data).toEqual({ ...valid, [field]: longest })
      expect(problem(schema, { ...valid, [field]: `${longest}x` })).toEqual([{ message: t(tooLong), path: [field] }])
    })

    it(required ? `requires the ${name}` : `leaves the ${name} optional`, () => {
      const blank = { ...valid, [field]: '   ' }
      if (required) expect(problem(schema, blank)).toEqual([{ message: t(required), path: [field] }])
      else expect(schema.safeParse(blank).data).toEqual({ ...valid, [field]: '' })
    })
  }
})

describe('the other fields of the forms', () => {
  const entry = textFields['description of an entry']!.valid
  const quote = textFields['supplier of a quote']!.valid
  const dateFields: [Schema, Record<string, unknown>, string][] = [
    [newEntrySchema, entry, 'date'],
    [newObligationSchema, textFields['title of an obligation']!.valid, 'dueDate'],
    [newVisitSchema, textFields['text of a visit']!.valid, 'date'],
  ]

  it('takes a date only as the date picker writes it', () => {
    for (const [schema, valid, field] of dateFields) {
      expect(schema.safeParse({ ...valid, [field]: '2026-01-31' }).success).toBe(true)
      for (const wrong of ['', '31/01/2026', '2026-1-31', 'x2026-01-31', '2026-01-31x', 'aaaa-bb-cc']) {
        expect(problem(schema, { ...valid, [field]: wrong })).toEqual([{ message: t('Enter the date.'), path: [field] }])
      }
    }
  })

  it('takes an amount from one cent to the largest the accounts accept', () => {
    for (const [schema, valid] of [[newEntrySchema, entry], [newQuoteSchema, quote]] as const) {
      expect(schema.safeParse({ ...valid, amount: '0,01' }).success).toBe(true)
      expect(schema.safeParse({ ...valid, amount: '10.000.000,00' }).success).toBe(true)
      for (const zero of ['0', '0,00', 'abc', '']) {
        expect(problem(schema, { ...valid, amount: zero })).toEqual([{ message: t('Enter an amount greater than zero, such as 1.234,56.'), path: ['amount'] }])
      }
      expect(problem(schema, { ...valid, amount: '10.000.000,01' })).toEqual([{ message: t('The amount is too large.'), path: ['amount'] }])
    }
  })

  it('takes only the categories of a request', () => {
    const valid = textFields['subject of a request']!.valid
    for (const category of ['Maintenance', 'Billing', 'Neighbors', 'CommonAreas', 'Documents', 'Other']) {
      expect(newTicketSchema.safeParse({ ...valid, category }).success).toBe(true)
    }
    expect(newTicketSchema.safeParse({ ...valid, category: 'Party' }).success).toBe(false)
  })

  it('requires the e-mail of the manager of a new building', () => {
    const valid = textFields['name of the building']!.valid
    expect(newCondoSchema.safeParse({ ...valid, managerEmail: ' ana@predio.test ' }).data).toEqual(valid)
    expect(problem(newCondoSchema, { ...valid, managerEmail: ' ' })).toEqual([{ message: t('Enter the e-mail.'), path: ['managerEmail'] }])
    expect(problem(newCondoSchema, { ...valid, managerEmail: 'ana' })).toEqual([{ message: t('Enter a valid e-mail.'), path: ['managerEmail'] }])
  })

  it('takes a phone with the area code, or none', () => {
    expect(phoneSchema.safeParse({ phone: '  ' }).data).toEqual({ phone: '' })
    expect(phoneSchema.safeParse({ phone: ' (51) 99999-0000 ' }).data).toEqual({ phone: '(51) 99999-0000' })
    expect(problem(phoneSchema, { phone: '99999-0000' })).toEqual([{ message: t('Enter the phone with the area code, such as (51) 99999-0000.'), path: ['phone'] }])
  })

  it('takes a code of exactly six digits', () => {
    expect(codeSchema.safeParse({ code: ' 123456 ' }).data).toEqual({ code: '123456' })
    for (const wrong of ['1234567', 'a123456', '123456a', '']) {
      expect(problem(codeSchema, { code: wrong })).toEqual([{ message: t('The code has 6 digits.'), path: ['code'] }])
    }
  })

  it('says when no unit number was typed', () => {
    expect(problem(newUnitsSchema, { part: '', block: '', numbers: '' })).toEqual([{ message: t('Enter at least one unit number.'), path: ['numbers'] }])
  })
})

describe('the contract of the building manager', () => {
  const contract = {
    responseEnabled: true, responseHours: 24, visitsEnabled: true, visitsCount: 2, visitsPeriod: 'Week',
    receiptsEnabled: true, quotesEnabled: true, requiredQuotes: 3, obligationsEnabled: false, custom: [],
  }
  const number = (field: string, max: number) => [{ message: t('Enter a number from 1 to {{max}}.', { max }), path: [field] }]

  it('keeps every promise as it was set', () => {
    expect(contractSchema.safeParse(contract).data).toEqual(contract)
  })

  it('takes whole numbers from 1 to the largest each promise allows', () => {
    for (const [field, max] of [['responseHours', 72], ['requiredQuotes', 5]] as const) {
      expect(contractSchema.safeParse({ ...contract, [field]: 1 }).success).toBe(true)
      expect(contractSchema.safeParse({ ...contract, [field]: max }).success).toBe(true)
      for (const wrong of [0, max + 1, 1.5, Number.NaN]) {
        expect(problem(contractSchema, { ...contract, [field]: wrong })).toEqual(number(field, max))
      }
    }
  })

  it('takes up to 7 visits a week and up to 31 a month', () => {
    expect(contractSchema.safeParse({ ...contract, visitsCount: 7 }).success).toBe(true)
    expect(problem(contractSchema, { ...contract, visitsCount: 8 })).toEqual(number('visitsCount', 7))
    expect(contractSchema.safeParse({ ...contract, visitsPeriod: 'Month', visitsCount: 31 }).success).toBe(true)
    expect(problem(contractSchema, { ...contract, visitsPeriod: 'Month', visitsCount: 32 })).toEqual(number('visitsCount', 31))
    expect(problem(contractSchema, { ...contract, visitsCount: 0 })).toEqual(number('visitsCount', 31))
  })

  it('takes up to 10 promises of its own, each written and up to 200 characters', () => {
    const own = (text: string) => ({ text })
    expect(contractSchema.safeParse({ ...contract, custom: [{ id: 'c1', text: '  Responder em 1 dia  ' }] }).data)
      .toEqual({ ...contract, custom: [{ id: 'c1', text: 'Responder em 1 dia' }] })
    expect(contractSchema.safeParse({ ...contract, custom: [own('x'.repeat(200))] }).success).toBe(true)
    expect(problem(contractSchema, { ...contract, custom: [own('x'.repeat(201))] })).toEqual([{ message: t('The commitment is too long.'), path: ['custom', 0, 'text'] }])
    expect(problem(contractSchema, { ...contract, custom: [own('ok'), own('  ')] })).toEqual([{ message: t('Write the commitment.'), path: ['custom', 1, 'text'] }])
    expect(contractSchema.safeParse({ ...contract, custom: Array.from({ length: 10 }, (_, i) => own(`p${i}`)) }).success).toBe(true)
    expect(contractSchema.safeParse({ ...contract, custom: Array.from({ length: 11 }, (_, i) => own(`p${i}`)) }).success).toBe(false)
  })
})
