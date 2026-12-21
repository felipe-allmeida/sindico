import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { ConversationFlow } from '../hero/ConversationFlow'
import { landingContainer } from '../LandingLayout'

type HeroSectionProps = {
  title: ReactElement
  /** The sentence under the title. */
  lead?: string
  /** A short note above the title, such as the offer of the page. */
  badge?: string
  /** The ways to start a conversation. */
  actions?: ReactNode
}

/** A soft shape of a colour of the drawings, for the mist drawn without a script. */
const glow = (colour: string, at: string): string => `radial-gradient(circle at ${at}, color-mix(in srgb, var(--mui-palette-accent-${colour}-glow) 45%, transparent), transparent 42%)`

/** The opening of a page: its title, what it offers and loose messages that become a list, over a coloured mist. */
export function HeroSection({ title, lead, badge, actions }: HeroSectionProps): ReactElement {
  return (
    <Box component="section" sx={{ position: 'relative', isolation: 'isolate', bgcolor: 'background.paper', overflow: 'clip', py: { xs: 6, md: 8, lg: 9 } }}>
      <Box aria-hidden sx={{
        position: 'absolute', inset: 0, zIndex: -1,
        maskImage: { xs: 'linear-gradient(transparent 40%, black 62%)', lg: 'none' },
        backgroundImage: [glow('blue', '92% 78%'), glow('amber', '84% 14%'), glow('red', '66% 62%')].join(', '),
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
              px: 1.5, py: 0.5, borderRadius: 0.75, bgcolor: 'primary.soft', color: 'primary.main', fontWeight: 600, alignSelf: 'flex-start',
            }}>
              {badge}
            </Typography>
          )}
          {title}
          {lead && <Typography variant="title" component="p" color="text.secondary" sx={{ maxWidth: '46ch', fontWeight: 400 }}>{lead}</Typography>}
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
