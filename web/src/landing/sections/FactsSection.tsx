import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { landingContainer } from '../LandingLayout'

/** A band of short facts under the opening. It has no heading of its own, so it is not a section of the page. */
export function FactsSection(): ReactElement {
  const { t } = useTranslation()
  const facts = [
    { value: t('3 buildings'), text: t('can enter the pilot') },
    { value: t('24 hours'), text: t('a day, the assistant answers') },
    { value: t('Zero'), text: t('apps for the resident to install') },
  ]
  return (
    <Box sx={{ bgcolor: 'background.paper', borderTop: 1, borderBottom: 1, borderColor: 'divider' }}>
      <Container maxWidth={false} sx={landingContainer}>
        <Box component="ul" role="list" sx={{
          display: 'grid', gridTemplateColumns: { sm: 'repeat(3, minmax(0, 1fr))' }, borderLeft: 1, borderColor: 'divider',
          '& > li': { px: 2.5, py: { xs: 2, sm: 3 }, borderRight: 1, borderColor: 'divider' },
          '& > li + li': { borderTopStyle: 'solid', borderTopColor: 'divider', borderTopWidth: { xs: '1px', sm: 0 } },
        }}>
          {facts.map(({ value, text }) => (
            <Box component="li" key={value}>
              <Typography variant="headline" component="p" sx={{ fontWeight: 500 }}>{value}</Typography>
              <Typography variant="body2" color="text.secondary">{text}</Typography>
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  )
}
