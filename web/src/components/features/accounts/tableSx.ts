/** The head of a table of the accounts: small capitals on the raised colour, as the other tables of the site. */
export const headSx = {
  '& th': { typography: 'caption', fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em', bgcolor: 'background.raised', whiteSpace: 'nowrap' },
} as const

/** A number in a table: its digits aligned with the ones above and never broken over two lines. */
export const amountSx = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const
