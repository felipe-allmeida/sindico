import { describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { infoTopics } from './infoTopics'

describe('the topics every building has', () => {
  it('uses the keys the API accepts, in the order they are shown', () => {
    // BuildingInfo.Topics on the API; a key it does not know is refused when the team saves the answer.
    expect(infoTopics.map((topic) => topic.key)).toEqual([
      'internet', 'gas', 'water_power', 'trash_room', 'recycling', 'front_desk', 'visitors', 'deliveries', 'contractors',
      'quiet_hours', 'pets', 'renovations', 'moving', 'parking', 'bicycles', 'ev_charging', 'manager', 'caretaker',
      'administrator', 'emergencies',
    ])
  })

  it('keeps the topics of a group together, so each group is shown once', () => {
    const groups = infoTopics.map((topic) => topic.group)
    const order = groups.filter((group, i) => group !== groups[i - 1])
    expect(order).toEqual(['Services', 'Trash', 'Access', 'Living together', 'Moving', 'Garage', 'Contacts'])
  })

  it('has every text of every topic in the catalog of translations', () => {
    const missing = infoTopics.flatMap((topic) =>
      [topic.group, topic.title, topic.question, topic.example].filter((text) => !text || !i18n.exists(text)))
    expect(missing).toEqual([])
  })

  it('gives every topic its own title, question and example', () => {
    for (const field of ['title', 'question', 'example'] as const) {
      expect(new Set(infoTopics.map((topic) => topic[field])).size).toBe(infoTopics.length)
    }
  })
})
