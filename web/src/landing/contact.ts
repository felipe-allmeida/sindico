import { t } from '../i18n'
import { company } from '../components/design-system/brand/company'
import type { LandingPageId } from './pages'

/**
 * The WhatsApp number people write to about the service: digits only, with the country and area codes (55 51 ...).
 * @remarks Empty leaves the landing pages without links that start a conversation.
 */
export const salesWhatsApp = '5551991635191'

/**
 * The address where people book a meeting with the sales team (a calendar page), shown beside WhatsApp.
 * @remarks Empty hides the meeting buttons. While developing, SINDICO_MEETING_URL fills it to preview them.
 */
export const salesMeeting = ''

/** The company that provides the service, as search engines and AI assistants read it. */
export const provider = { name: company, url: 'https://pampadevs.com/', taxId: '61.102.377/0001-46' } as const

/** How people reach the sales team: the WhatsApp number and the meeting address, either one empty when there is none. */
export type SalesContact = { whatsApp: string; meeting: string }

export const defaultContact: SalesContact = { whatsApp: salesWhatsApp, meeting: salesMeeting }

/** The first message of a conversation started from each page, so the team knows who is writing. */
function firstMessage(page: LandingPageId): string {
  switch (page) {
    case 'companies': return t('Hello! I run a professional management company and would like to know about the pilot of Gestao Inteligente.')
    case 'condos': return t('Hello! I would like to know about Gestao Inteligente for my condominium.')
    case 'management': return t('Hello! I would like to know more about the building management service.')
    case 'home': return t('Hello! I would like to know more about Gestao Inteligente.')
  }
}

/** The address that opens a WhatsApp conversation with the number, with the first message of the page already written. */
export function salesContactUrl(number: string, page: LandingPageId = 'management'): string | null {
  if (number === '') return null
  return `https://wa.me/${number}?text=${encodeURIComponent(firstMessage(page))}`
}

/** The address of the meeting page, or null when there is none. */
export function meetingUrl(address: string): string | null {
  return address === '' ? null : address
}
