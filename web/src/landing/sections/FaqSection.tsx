import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { ThemeProvider } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Accordion } from '../../components/design-system/accordion/Accordion'
import { theme } from '../../theme/theme'
import { questions } from '../content'
import { LandingSection } from './LandingSection'

const faqTheme = { ...theme, motion: { ...theme.motion, reducedMotion: 'system' as const } }

export function FaqSection(): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="faq" title={t('Frequent questions')}>
      <Box id="landing-faq-accordions">
        <FaqAccordions />
      </Box>
    </LandingSection>
  )
}

/** The part of the landing page that is hydrated for the MUI accordion controls. */
export function FaqAccordions(): ReactElement {
  return (
    <ThemeProvider theme={faqTheme} colorSchemeNode={null} storageManager={null} disableStyleSheetGeneration>
      <Stack spacing={1} sx={{
        width: '100%', maxWidth: 820,
        '& > .MuiAccordion-root': { borderRadius: 2, '&::before': { display: 'none' } },
        '& .MuiAccordionSummary-root': {
          px: 2, py: 1.5, minHeight: 0, typography: 'title', borderRadius: 2,
          '&:hover': { bgcolor: 'primary.soft' },
        },
        '& .MuiAccordionSummary-content': { m: 0 },
        '& .MuiAccordionDetails-root': { px: 2, pt: 0, pb: 2, color: 'text.secondary' },
      }}>
        {questions().map((q, index) => (
          <Accordion key={q.title} id={`landing-faq-${index + 1}`} title={q.title} variant="outlined" disableGutters>
            <Typography sx={{ pt: 1.5 }}>{q.text}</Typography>
          </Accordion>
        ))}
      </Stack>
    </ThemeProvider>
  )
}
