/** Whether the server can normalize a Brazilian or international phone number. */
export function isPhone(text: string): boolean {
  if (!/^[\d ()+.-]+$/.test(text)) return false
  const digits = text.replace(/\D/g, '')
  if (text.trimStart().startsWith('+')) return digits.length >= 8 && digits.length <= 15
  const national = digits.replace(/^0+/, '')
  return national.length >= 10 && national.length <= 15
}

/** Shows a stored phone (digits with the country code) the way people write it in Brazil. */
export function phoneLabel(phone: string): string {
  const brazilian = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(phone)
  return brazilian ? `(${brazilian[1]}) ${brazilian[2]}-${brazilian[3]}` : `+${phone}`
}
