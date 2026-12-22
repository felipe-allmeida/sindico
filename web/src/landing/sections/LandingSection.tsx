import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { landingContainer, landingWideScreen } from '../LandingLayout'

type LandingSectionProps = {
  id: string
  title: string
  /** Goes on from the title, in the same size and a softer colour. */
  aside?: string
  lead?: string
  /** Draws the part as a dark band. */
  dark?: boolean
  children: ReactElement
}

/** A part of the page with its heading, an optional opening text and a surface that alternates with its neighbors. */
export function LandingSection({ id, title, aside, lead, dark, children }: LandingSectionProps): ReactElement {
  return (
    <Box component="section" id={id} sx={{
      py: { xs: 5, md: 7 }, bgcolor: 'background.default',
      '&:nth-of-type(odd)': { bgcolor: 'background.paper' },
      ...(dark && { '&&': { bgcolor: 'rail.main', color: 'rail.contrastText' } }),
    }}>
      <Container maxWidth={false} sx={landingContainer}>
        <Stack spacing={3}>
          {lead ? (
            <Stack spacing={1}>
              <Typography variant="headline" component="h2">{title}</Typography>
              <Typography color="text.secondary" sx={{ maxWidth: '68ch' }}>{lead}</Typography>
            </Stack>
          ) : (
            <Typography variant="headline" component="h2" sx={aside ? { maxWidth: '30em', [landingWideScreen]: { typography: 'display' }, '&&': { fontWeight: 500 } } : undefined}>
              {title}
              {aside && <> <Box component="span" sx={{ color: dark ? 'rail.muted' : 'text.secondary' }}>{aside}</Box></>}
            </Typography>
          )}
          {children}
        </Stack>
      </Container>
    </Box>
  )
}
