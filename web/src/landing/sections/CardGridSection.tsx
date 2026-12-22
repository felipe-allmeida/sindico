import Box from '@mui/material/Box'
import { cardContentClasses } from '@mui/material/CardContent'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { Card } from '../../components/design-system/card/Card'
import { Icon } from '../../components/design-system/icon/Icon'
import type { AccentName } from '../../theme/theme'
import type { TopicWithIcon } from '../content'
import { LandingSection } from './LandingSection'

/** The colours of the wave, one for the icon of each card in turn. */
const accents: AccentName[] = ['blue', 'cyan', 'violet']

/** A card of the grid; with a path, it ends in a link to another page of the site. */
export type GridItem = TopicWithIcon & { path?: string; action?: string }

type CardGridSectionProps = {
  id: string
  title: string
  lead?: string
  items: GridItem[]
  /** How many cards a row holds on a wide screen. */
  columns?: 2 | 3 | 4
}

/** A part of the page told as a grid of cards, each with its icon, heading and text. */
export function CardGridSection({ id, title, lead, items, columns = 3 }: CardGridSectionProps): ReactElement {
  return (
    <LandingSection id={id} title={title} lead={lead}>
      <Box component="ul" role="list" sx={(theme) => ({
        display: 'grid',
        gap: { xs: 2, md: 4 },
        gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))', md: `repeat(${columns}, minmax(0, 1fr))` },
        '& > li': {
          display: 'grid',
          position: 'relative',
          [`& > section > .${cardContentClasses.root}:last-child`]: { py: 2 },
          transition: theme.transitions.create('transform', { duration: theme.transitions.duration.shortest }),
          '&:focus-within': { transform: 'scale(1.1)', zIndex: 1 },
          '@media (hover: hover) and (pointer: fine)': {
            '& > section': {
              transition: theme.transitions.create(['border-color', 'background-color'], { duration: theme.transitions.duration.shortest }),
            },
            '&:hover': {
              transform: 'scale(1.1)',
              zIndex: 1,
              '& > section': {
                borderColor: 'primary.main',
                bgcolor: 'color-mix(in srgb, var(--mui-palette-background-paper), var(--mui-palette-primary-main) 8%)',
              },
            },
          },
          '@media (prefers-reduced-motion: reduce)': {
            transition: 'none',
            '& > section': { transition: 'none' },
          },
        },
      })}>
        {items.map(({ icon, title: heading, text, path, action }, index) => (
          <Box key={heading} component="li">
            <Card>
              <Stack spacing={1.5} sx={{ height: '100%' }}>
                <Stack direction={{ xs: 'row', md: 'column' }} spacing={1.5} sx={{ alignItems: { xs: 'center', md: 'flex-start' } }}>
                  <Box sx={{
                    display: 'grid', placeItems: 'center', width: 44, height: 44, flexShrink: 0, borderRadius: 1.5, color: `accent.${accents[index % accents.length]!}.main`,
                    bgcolor: `color-mix(in srgb, var(--mui-palette-accent-${accents[index % accents.length]!}-glow) 24%, var(--mui-palette-background-paper))`,
                  }}>
                    <Icon name={icon} size={24} />
                  </Box>
                  <Typography variant="title" component="h3">{heading}</Typography>
                </Stack>
                <Typography color="text.secondary">{text}</Typography>
                {path && action && (
                  <Link href={path} underline="hover" sx={{
                    display: 'inline-flex', alignItems: 'center', gap: 0.5, pt: 0.5, mt: 'auto', fontWeight: 600,
                    '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 3 },
                  }}>
                    {action}
                    <Icon name="Chevron" size={18} />
                  </Link>
                )}
              </Stack>
            </Card>
          </Box>
        ))}
      </Box>
    </LandingSection>
  )
}
