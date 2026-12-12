import { describe, expect, it } from 'vitest'
import { codeSchema, emailSchema, newPersonSchema, newUnitsSchema } from '../schemas'

const first = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message

describe('forms', () => {
  it('validates the e-mail', () => {
    expect(emailSchema.safeParse({ email: ' ana@predio.com ' }).data).toEqual({ email: 'ana@predio.com' })
    expect(first(emailSchema.safeParse({ email: '' }))).toBe('Informe seu e-mail.')
    expect(first(emailSchema.safeParse({ email: 'ana' }))).toBe('Informe um e-mail válido.')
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
    expect(newPersonSchema.safeParse({ ...base, name: ' Ana ', email: ' ana@predio.com ' }).data).toMatchObject({ name: 'Ana', email: 'ana@predio.com' })
    const bad = newPersonSchema.safeParse({ ...base, name: '', email: '' })
    expect(bad.error?.issues.map((i) => i.message)).toEqual(['Informe o nome.', 'Informe o e-mail.'])
    expect(first(newPersonSchema.safeParse({ ...base, name: 'x'.repeat(121), email: 'a@b.co' }))).toBe('O nome está longo demais.')
    expect(newPersonSchema.safeParse({ ...base, name: 'x'.repeat(120), email: 'a@b.co' }).success).toBe(true)
    expect(first(newPersonSchema.safeParse({ ...base, name: 'Ana', email: 'ana' }))).toBe('Informe um e-mail válido.')
    expect(first(newPersonSchema.safeParse({ ...base, name: 'Ana', email: 'a@b.co', phone: '9999-0000' }))).toBe('Informe o celular com DDD, como (51) 99999-0000.')
    expect(newPersonSchema.safeParse({ ...base, name: 'Ana', email: 'a@b.co', phone: ' (51) 99999-0000 ' }).data).toMatchObject({ phone: '(51) 99999-0000' })
  })
})
