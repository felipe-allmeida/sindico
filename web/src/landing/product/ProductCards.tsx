import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import { ThemeProvider } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { useState, type MouseEvent, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { theme } from '../../theme/theme'
import { productFeatures, type ProductFeature } from './features'
import { FeatureWindow } from './FeatureWindow'
import { CardScene } from './scenes'

/** The only shadow of the site: it lifts the card pointed at. */
const lifted = '0 20px 44px -14px color-mix(in srgb, var(--mui-palette-text-primary) 34%, transparent)'

/** What the product does, as cards with a drawing; each one opens a window with more detail. */
export function ProductCards({ salesUrl }: { salesUrl: string | null }): ReactElement {
  const [open, setOpen] = useState<number | null>(null)
  const features = productFeatures()
  return (
    // Hydrated on its own, so it brings the theme the page was drawn with.
    <ThemeProvider theme={theme} colorSchemeNode={null} storageManager={null} disableStyleSheetGeneration>
      <Box component="ul" role="list" sx={{
        display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
      }}>
        {features.map((feature, index) => <FeatureCard key={feature.id} feature={feature} onOpen={() => setOpen(index)} />)}
      </Box>
      <FeatureWindow feature={open === null ? null : features[open]!} salesUrl={salesUrl} onClose={() => setOpen(null)}
        onNext={() => setOpen(((open ?? 0) + 1) % features.length)} />
    </ThemeProvider>
  )
}

/** One card. All of it opens the window; the button in the corner serves the keyboard and screen readers. */
function FeatureCard({ feature: { id, title, text, wide, lead, points, highlight }, onOpen }: { feature: ProductFeature; onOpen: () => void }): ReactElement {
  const { t } = useTranslation()

  function openFromCard(event: MouseEvent<HTMLElement>): void {
    if ((event.target as Element).closest('[data-feature-ignore]')) return
    // The window gives the focus back to what had it, so it goes to the button first.
    event.currentTarget.querySelector<HTMLElement>('[data-feature-open]')?.focus({ preventScroll: true })
    onOpen()
  }

  return (
    <Box component="li" onClick={openFromCard} sx={{
      // In two columns the last card would leave a hole beside it.
      '&:last-of-type': { gridColumn: { md: 'span 2', lg: 'auto' } },
      position: 'relative', isolation: 'isolate', overflow: 'hidden', display: 'flex', flexDirection: 'column', cursor: 'pointer',
      gridColumn: { md: wide ? 'span 2' : 'auto' }, bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2,
      transition: 'border-color 150ms, box-shadow 200ms', '&:hover': { borderColor: 'primary.main' },
      '@media (hover: hover)': { '&:hover': { boxShadow: lifted } }, '&:has(:focus-visible)': { boxShadow: lifted },
      '&:hover [data-feature-open]': { bgcolor: 'primary.main', color: 'primary.contrastText' },
      '&::before': {
        content: '""', position: 'absolute', zIndex: -1, inset: '30% 0 0',
        background: 'url(/app/landing/facade.webp) 80% 100% / cover no-repeat', maskImage: 'linear-gradient(transparent, black 45%)',
      },
    }}>
      <Box sx={{ pt: { xs: 3, md: 3.75 }, pl: { xs: 2.75, md: 3.75 }, pr: 10 }}>
        <Typography variant="headline" component="h3" sx={{ fontWeight: 400, maxWidth: '18em' }}>{title}</Typography>
        {text && <Typography color="text.secondary" sx={{ mt: 1 }}>{text}</Typography>}
      </Box>
      <IconButton type="button" data-feature-open aria-haspopup="dialog" aria-label={t('Learn more: {{title}}', { title })} sx={{
        position: 'absolute', top: { xs: 18, md: 24 }, right: { xs: 18, md: 24 }, width: 44, height: 44, borderRadius: 1, bgcolor: 'primary.soft', color: 'primary.main',
      }}>
        <Icon name="Expand" size={18} />
      </IconButton>
      {/* What the window tells, kept in the page for search engines and AI assistants, which do not open it. */}
      <Box hidden>
        <p>{lead}</p>
        <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul>
        <p>{highlight.value} {highlight.text}</p>
      </Box>
      <Box sx={{ flex: 1, display: 'grid', alignItems: 'end', pt: 3.5, px: { xs: 2, md: 3.75 }, pb: { xs: 2.5, md: 4.25 } }}>
        <CardScene id={id} />
      </Box>
    </Box>
  )
}
