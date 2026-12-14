import type { Theme } from '@mui/material/styles'

/** A block of the screen: a surface with a line around it and the corners of a card. */
export const box = { borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2.5 }

/** The name of a block, at the size of the text and in the font of the headings. */
export const blockName = { fontFamily: (theme: Theme) => theme.typography.title.fontFamily, fontWeight: 600, color: 'text.secondary' }

/** A link to another screen under a block, underlined a little below the text. */
export const linkSx = { textUnderlineOffset: 4 }
