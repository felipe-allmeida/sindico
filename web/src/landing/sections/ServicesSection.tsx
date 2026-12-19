import Box from '@mui/material/Box'
import { cardContentClasses } from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/design-system/card/Card'
import { Icon } from '../../components/design-system/icon/Icon'
import { services } from '../content'
import { LandingSection } from './LandingSection'

/** The work the manager takes on and the scope that stays with the administrator. */
export function ServicesSection(): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="services" title={t('What our manager does')}>
      <Box component="ul" role="list" sx={(theme) => ({
        display: 'grid',
        gap: { xs: 2, md: 4 },
        gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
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
        {services().map(({ icon, title, text }) => (
          <Box key={title} component="li">
            <Card>
              <Stack spacing={1.5}>
                <Stack direction={{ xs: 'row', md: 'column' }} spacing={1.5} sx={{ alignItems: { xs: 'center', md: 'flex-start' } }}>
                  <Box sx={{ display: 'grid', placeItems: 'center', width: 44, height: 44, flexShrink: 0, borderRadius: 1.5, bgcolor: 'primary.soft', color: 'primary.main' }}>
                    <Icon name={icon} size={24} />
                  </Box>
                  <Typography variant="title" component="h3">{title}</Typography>
                </Stack>
                <Typography color="text.secondary">{text}</Typography>
              </Stack>
            </Card>
          </Box>
        ))}
      </Box>
    </LandingSection>
  )
}
