/** Whether the text can be a phone: only digits and the usual punctuation, with ten to fifteen digits. */
export function isPhone(text: string): boolean {
  if (!/^[\d\s()+.-]+$/.test(text)) return false
  const digits = text.replace(/\D/g, '').length
  return digits >= 10 && digits <= 15
}

/** Shows a stored phone (digits with the country code) the way people write it in Brazil. */
export function phoneLabel(phone: string): string {
  const brazilian = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(phone)
  return brazilian ? `(${brazilian[1]}) ${brazilian[2]}-${brazilian[3]}` : `+${phone}`
}
