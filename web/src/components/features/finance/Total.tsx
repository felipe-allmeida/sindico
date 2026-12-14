import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'

export type TotalProps = {
  label: string
  value: string
  negative?: boolean
  /** What the number is about, in a few words under it. */
  note?: string
}

/** One number of the accounts with its name. It sits inside a description list. */
export function Total({ label, value, negative, note }: TotalProps): ReactElement {
  return (
    <Box sx={{ borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2 }}>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{label}</Typography>
      <Typography component="dd" variant="headline" sx={{ m: 0, mt: 0.5, overflowWrap: 'anywhere', fontWeight: 700, lineHeight: 1.25, color: negative ? 'error.main' : undefined }}>
        {value}
      </Typography>
      {note && <Typography component="dd" variant="caption" sx={{ display: 'block', m: 0, mt: 0.5, color: 'text.secondary' }}>{note}</Typography>}
    </Box>
  )
}
