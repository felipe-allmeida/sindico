import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { Column, type ColumnProps } from '../../design-system/column/Column'

export type TotalProps = Pick<ColumnProps, 'sm' | 'xl'> & {
  label: string
  value: string
  negative?: boolean
  /** What the number is about, in a few words under it. */
  note?: string
}

/** One number of the accounts with its name. It sits inside a description list. */
export function Total({ label, value, negative, note, sm, xl }: TotalProps): ReactElement {
  return (
    <Column sm={sm} xl={xl} sx={{ borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2 }}>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{label}</Typography>
      <Typography component="dd" variant="headline" sx={{ m: 0, mt: 0.5, overflowWrap: 'anywhere', fontWeight: 700, lineHeight: 1.25, color: negative ? 'error.main' : undefined }}>
        {value}
      </Typography>
      {note && <Typography component="dd" variant="caption" sx={{ display: 'block', m: 0, mt: 0.5, color: 'text.secondary' }}>{note}</Typography>}
    </Column>
  )
}
