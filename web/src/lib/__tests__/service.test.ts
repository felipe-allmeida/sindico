import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { fitWithin, maxPhotoSide, shrinkPhoto } from '../images'
import { averageLabel, scoreLabel, percentTone, scores, weekLabel, weekStateLabel, weekTone } from '../labels'
import { answerSchema, newSurveySchema, newVisitSchema } from '../schemas'

describe('service labels', () => {
  it('colours a share by how much was kept', () => {
    expect([null, 0, 69, 70, 89, 90, 100].map(percentTone)).toEqual(['off', 'bad', 'bad', 'wait', 'wait', 'good', 'good'])
  })

  it('never calls a larger share worse', () => {
    const rank = { bad: 0, wait: 1, good: 2, off: -1 }
    fc.assert(fc.property(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (a, b) => {
      const [low, high] = a <= b ? [a, b] : [b, a]
      return rank[percentTone(low)] <= rank[percentTone(high)]
    }))
  })

  it('names a week by its first and last day', () => {
    expect(weekLabel({ start: '2026-12-07', end: '2026-12-13' })).toBe('07/12 a 13/12')
    expect(weekLabel({ start: '2026-12-28', end: '2027-01-03' })).toBe('28/12 a 03/01')
  })

  it('says how each week stands', () => {
    const states = ['Kept', 'Missed', 'Running', 'Upcoming', 'NotCounted'] as const
    expect(states.map(weekStateLabel)).toEqual(['Visitado', 'Sem visita', 'Semana atual, ainda sem visita', 'Ainda não começou', 'Antes da primeira visita'])
    expect(states.map(weekTone)).toEqual(['good', 'bad', 'wait', 'off', 'off'])
  })

  it('names the five scores', () => {
    expect(scores.map(scoreLabel)).toEqual(['Muito insatisfeito', 'Insatisfeito', 'Neutro', 'Satisfeito', 'Muito satisfeito'])
    expect(scoreLabel(9)).toBe('9')
  })

  it('shows the average with one decimal, or a dash without answers', () => {
    expect(averageLabel({ averageTenths: 43 })).toBe('4,3')
    expect(averageLabel({ averageTenths: 40 })).toBe('4,0')
    expect(averageLabel({ averageTenths: 10 })).toBe('1,0')
    expect(averageLabel({ averageTenths: null })).toBe('—')
  })

  it('for any average, the text is a digit from 1 to 5, a comma and one decimal', () => {
    fc.assert(fc.property(fc.integer({ min: 10, max: 50 }), (tenths) => /^[1-5],\d$/.test(averageLabel({ averageTenths: tenths }))))
  })
})

describe('photos', () => {
  it('keeps a small picture and brings a large one down to the limit', () => {
    expect(maxPhotoSide).toBe(1600)
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
    expect(fitWithin(1600, 1200)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 })
    expect(fitWithin(8000, 10)).toEqual({ width: 1600, height: 2 })
    expect(fitWithin(0, 0)).toEqual({ width: 0, height: 0 })
  })

  it('for any picture, the result fits in the limit, never grows and keeps the proportion', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 12_000 }), fc.integer({ min: 1, max: 12_000 }), (width, height) => {
      const fit = fitWithin(width, height)
      const kept = Math.abs(fit.width * height - fit.height * width) <= Math.max(width, height)
      return fit.width >= 1 && fit.height >= 1 && fit.width <= maxPhotoSide && fit.height <= maxPhotoSide
        && fit.width <= width && fit.height <= height && kept
    }))
  })

  it('sends the photo as it is when the browser cannot make it smaller', async () => {
    const photo = new File(['not really a picture'], 'portao.png', { type: 'image/png' })

    expect(await shrinkPhoto(photo)).toBe(photo)
  })
})

describe('service forms', () => {
  const first = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues[0]?.message

  it('validates a visit', () => {
    expect(newVisitSchema.safeParse({ date: '2026-12-07', notes: ' Ronda completa. ' }).data).toEqual({ date: '2026-12-07', notes: 'Ronda completa.' })
    expect(first(newVisitSchema.safeParse({ date: '', notes: 'x' }))).toBe('Informe a data.')
    expect(first(newVisitSchema.safeParse({ date: '2026-12-07', notes: ' \n ' }))).toBe('Escreva o que foi visto na visita.')
    expect(first(newVisitSchema.safeParse({ date: '2026-12-07', notes: 'x'.repeat(2001) }))).toBe('O texto está longo demais.')
    expect(newVisitSchema.safeParse({ date: '2026-12-07', notes: 'x'.repeat(2000) }).success).toBe(true)
  })

  it('validates a survey and an answer', () => {
    expect(first(newSurveySchema.safeParse({ title: ' ' }))).toBe('Informe o título.')
    expect(newSurveySchema.safeParse({ title: ' Pesquisa de dezembro ' }).data).toEqual({ title: 'Pesquisa de dezembro' })
    expect(answerSchema.safeParse({ comment: ' Melhorou. ' }).data).toEqual({ comment: 'Melhorou.' })
    expect(answerSchema.safeParse({ comment: '' }).success).toBe(true)
    expect(first(answerSchema.safeParse({ comment: 'x'.repeat(1001) }))).toBe('O comentário está longo demais.')
  })
})
