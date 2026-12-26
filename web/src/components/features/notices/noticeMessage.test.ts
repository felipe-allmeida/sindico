import { describe, expect, it } from 'vitest'
import { announcedBody, announcedBodyLength, leftOnPanel } from './noticeMessage'

describe('the text of a notice in the WhatsApp message', () => {
  it('goes whole up to the limit, without the spaces around it', () => {
    expect(announcedBody('  Quinta, das 9h às 12h.\n')).toEqual({ text: 'Quinta, das 9h às 12h.', cut: false })
    expect(announcedBody('a'.repeat(announcedBodyLength))).toEqual({ text: 'a'.repeat(announcedBodyLength), cut: false })
  })

  it('is cut after the limit, with an ellipsis and no space before it', () => {
    expect(announcedBody('a'.repeat(announcedBodyLength + 1))).toEqual({ text: `${'a'.repeat(announcedBodyLength)}…`, cut: true })
    expect(announcedBody(`${'a'.repeat(announcedBodyLength - 2)}  bcd`)).toEqual({ text: `${'a'.repeat(announcedBodyLength - 2)}…`, cut: true })
  })

  it('never splits a letter made of two code units', () => {
    expect(announcedBody(`${'a'.repeat(announcedBodyLength - 1)}😀 fim`)).toEqual({ text: `${'a'.repeat(announcedBodyLength - 1)}…`, cut: true })
    expect(announcedBody(`${'a'.repeat(announcedBodyLength - 2)}😀 fim`)).toEqual({ text: `${'a'.repeat(announcedBodyLength - 2)}😀…`, cut: true })
  })

  it('says what is left on the panel', () => {
    expect(leftOnPanel(false, 0)).toBeNull()
    expect(leftOnPanel(false, 1)).toBeNull()
    expect(leftOnPanel(false, 2)).toBe('files')
    expect(leftOnPanel(true, 1)).toBe('text')
    expect(leftOnPanel(true, 2)).toBe('both')
  })
})
