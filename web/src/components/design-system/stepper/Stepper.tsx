import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'

export type StepperProps = {
  steps: readonly { title: string; text: string }[]
}

const markerSize = 32
const lineWidth = 2
const centerLine = (markerSize - lineWidth) / 2
const stepGap = 2.5

/** A vertical sequence with numbered markers and a line joining each pair of steps. */
export function Stepper({ steps }: StepperProps): ReactElement {
  return (
    <Box component="ol" role="list" sx={{ display: 'grid', gridAutoRows: '1fr', rowGap: stepGap, maxWidth: 820 }}>
      {steps.map(({ title, text }, index) => (
        <Box component="li" key={title} sx={(theme) => ({
          position: 'relative', display: 'grid',
          gridTemplateColumns: `${markerSize}px minmax(0, 1fr)`, gap: 2,
          '&:not(:last-child)::after': {
            content: '""', position: 'absolute', bgcolor: 'divider',
            top: markerSize, bottom: theme.spacing(-stepGap), left: centerLine, width: lineWidth,
          },
        })}>
          <Box component="span" aria-hidden="true" sx={{
            display: 'grid', placeItems: 'center', width: markerSize, height: markerSize,
            borderRadius: 999, bgcolor: 'primary.main', color: 'primary.contrastText', typography: 'body2', fontWeight: 700,
          }}>
            {index + 1}
          </Box>
          <Stack spacing={0.5}>
            <Typography variant="title" component="h3">{title}</Typography>
            <Typography color="text.secondary">{text}</Typography>
          </Stack>
        </Box>
      ))}
    </Box>
  )
}
