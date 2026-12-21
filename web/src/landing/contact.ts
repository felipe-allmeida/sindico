import { t } from '../i18n'

/**
 * The WhatsApp number people write to about the service: digits only, with the country and area codes (55 51 ...).
 * @remarks Empty leaves the landing page without links that start a conversation.
 */
export const salesWhatsApp = '5551991635191'

/** The company that provides the service, as search engines and AI assistants read it. */
export const provider = { name: 'PampaDevs', url: 'https://pampadevs.com/', taxId: '61.102.377/0001-46' } as const

/** The address that opens a WhatsApp conversation with the number, with the first message already written. */
export function salesContactUrl(number: string): string | null {
  if (number === '') return null
  const message = t('Hello! I would like to know more about the building management service.')
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}
