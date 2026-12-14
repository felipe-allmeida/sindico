/**
 * The WhatsApp number people write to about the service: digits only, with the country and area codes (55 51 ...).
 * @remarks Empty leaves the landing page without the buttons that start a conversation; only Sign in remains.
 */
export const salesWhatsApp = '5551991635191'

/** The address that opens a WhatsApp conversation with the number, with the first message already written. */
export function whatsAppLink(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}
