import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'

export type AssistantSwitchProps = {
  label: string
  /** What being on or off means now, under the label. */
  detail?: ReactNode
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

/** A setting that is on or off, said in a line with the switch at its end; the whole line turns it. */
export function AssistantSwitch({ label, detail, checked, disabled, onChange }: AssistantSwitchProps): ReactElement {
  return (
    <FormControlLabel labelPlacement="start" disabled={disabled}
      control={<Switch checked={checked} onChange={(_, on) => onChange(on)} slotProps={{ input: { 'aria-label': label } }} />}
      label={(
        <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
          <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>{label}</Typography>
          {detail}
        </Box>
      )}
      sx={{ m: 0, width: '100%', justifyContent: 'space-between', alignItems: 'center', gap: 2 }} />
  )
}
