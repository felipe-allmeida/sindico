import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { Column, type ColumnProps } from '../../design-system/column/Column'

export type FigureProps = Pick<ColumnProps, 'xs' | 'sm' | 'md' | 'xl'> & {
  label: string
  /** The amount in a few characters, so that it never leaves its box. */
  value: string
  /** The amount in full, for who rests the pointer on it. */
  full?: string
  negative?: boolean
  /** A number that asks for attention, in the colour of a warning. */
  warn?: boolean
  /** The number the screen is about, larger and with a line in the colour of the brand. */
  main?: boolean
  note?: ReactNode
}

/** One number of the accounts in a box, with its name above and what it refers to below. It sits inside a description list. */
export function Figure({ label, value, full, negative, warn, main, note, xs = 6, sm, md = 3, xl }: FigureProps): ReactElement {
  return (
    <Column xs={xs} sm={sm} md={md} xl={xl}
      sx={{ minWidth: 0, borderRadius: 2, border: 1, borderColor: main ? 'primary.main' : 'divider', bgcolor: negative && main ? 'error.soft' : 'background.paper', p: { xs: 1.5, sm: 2 } }}>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{label}</Typography>
      <Typography component="dd" title={full}
        sx={{
          m: 0, mt: 0.5, typography: main ? { xs: 'heading', lg: 'headline' } : { xs: 'title', lg: 'heading' },
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontVariantNumeric: 'tabular-nums',
          color: negative ? 'error.main' : warn ? 'warning.dark' : undefined,
        }}>
        {value}
      </Typography>
      {note && <Typography component="dd" variant="caption" sx={{ display: 'block', m: 0, mt: 0.5, color: 'text.secondary' }}>{note}</Typography>}
    </Column>
  )
}
