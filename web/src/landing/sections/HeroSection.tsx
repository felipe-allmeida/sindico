import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { ConversationFlow } from '../hero/ConversationFlow'
import { landingContainer, landingHeaderHeight } from '../LandingLayout'
import { stillWave, textOverWave } from '../wave/styles'

type HeroSectionProps = {
  title: ReactElement
  /** The sentence under the title. */
  lead?: string
  /** A short note above the title, such as the offer of the page. */
  badge?: string
  /** The ways to start a conversation. */
  actions?: ReactNode
}

/** The opening of a page: its title, what it offers and loose messages that become a list, over a wave of colour that starts behind the header. */
export function HeroSection({ title, lead, badge, actions }: HeroSectionProps): ReactElement {
  return (
    <Box component="section" data-landing-opening sx={{
      position: 'relative', isolation: 'isolate', bgcolor: 'background.paper', overflow: 'clip', pb: { xs: 6, md: 8, lg: 9 },
      mt: { xs: `-${landingHeaderHeight.xs}px`, lg: `-${landingHeaderHeight.lg}px` },
      pt: { xs: `${landingHeaderHeight.xs + 40}px`, md: `${landingHeaderHeight.xs + 64}px`, lg: `${landingHeaderHeight.lg + 64}px` },
    }}>
      <Box aria-hidden sx={{
        position: 'absolute', inset: 0, zIndex: -1,
        background: stillWave, backgroundSize: '100% 60%',
        '&:has([data-mist-ready])': { backgroundImage: 'none' },
      }}>
        <Box component="canvas" data-landing-mist sx={{ display: 'block', width: '100%', height: '100%', '&[hidden]': { display: 'none' } }} />
      </Box>
      <Container maxWidth={false} sx={{
        ...landingContainer, display: 'grid', alignItems: 'center', gap: { xs: 5, lg: 7 },
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.12fr) minmax(0, 0.88fr)' },
      }}>
        <Stack spacing={4} sx={{ alignItems: { sm: 'flex-start' } }}>
          {badge && (
            <Typography component="p" variant="body2" data-landing-badge sx={{
              px: 1.5, py: 0.5, borderRadius: 0.75, bgcolor: 'primary.soft', color: 'primary.dark', fontWeight: 600, alignSelf: 'flex-start',
            }}>
              {badge}
            </Typography>
          )}
          {title}
          {lead && <Typography variant="title" component="p" sx={{ maxWidth: '46ch', fontWeight: 400, color: { xs: textOverWave(65), lg: 'text.secondary' } }}>{lead}</Typography>}
          {actions}
        </Stack>
        <Box sx={{ position: 'relative', minWidth: 0 }}>
          <ConversationFlow />
          <PauseButton />
        </Box>
      </Container>
    </Box>
  )
}

/** The button that pauses the drawings of the opening. Their script shows it, because without the script nothing moves. */
function PauseButton(): ReactElement {
  const { t } = useTranslation()
  return (
    <IconButton type="button" hidden data-landing-pause aria-pressed="false" aria-label={t('Pause the animation')} sx={{
      position: 'absolute', top: '100%', right: 0, width: 44, height: 44, color: 'text.primary',
      '&[hidden]': { display: 'none' },
      '& [data-when="paused"], &[aria-pressed="true"] [data-when="moving"]': { display: 'none' },
      '&[aria-pressed="true"] [data-when="paused"]': { display: 'flex' },
    }}>
      <Box component="span" data-when="moving" sx={{ display: 'flex' }}><Icon name="Pause" size={20} /></Box>
      <Box component="span" data-when="paused"><Icon name="Play" size={20} /></Box>
    </IconButton>
  )
}
