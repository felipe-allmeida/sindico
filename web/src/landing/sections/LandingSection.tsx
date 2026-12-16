import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { landingContainer } from '../LandingLayout'

type LandingSectionProps = { id: string; title: string; children: ReactElement }

/** A part of the page with its heading and a surface that alternates with its neighbors. */
export function LandingSection({ id, title, children }: LandingSectionProps): ReactElement {
  return (
    <Box component="section" id={id} sx={{
      py: { xs: 5, md: 7 }, bgcolor: 'background.default',
      '&:nth-of-type(odd)': { bgcolor: 'background.paper' },
    }}>
      <Container maxWidth={false} sx={landingContainer}>
        <Stack spacing={3}>
          <Typography variant="headline" component="h2">{title}</Typography>
          {children}
        </Stack>
      </Container>
    </Box>
  )
}
