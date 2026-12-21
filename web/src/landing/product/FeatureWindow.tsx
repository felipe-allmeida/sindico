import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import { keyframes } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, type MouseEvent, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import type { AccentName } from '../../theme/theme'
import type { ProductFeature } from './features'
import { DetailScene, WindowScene } from './scenes'
import { Sheet } from './drawings'

const titleId = 'product-feature-title'
const withMotion = '@media (prefers-reduced-motion: no-preference)'
const rise = keyframes({ from: { opacity: 0, transform: 'translateY(16px)' } })
const drifts = [
  keyframes({ from: { transform: 'translate(-6%, 8%) scale(0.92)' }, to: { transform: 'translate(14%, -10%) scale(1.12)' } }),
  keyframes({ from: { transform: 'translate(8%, -10%) scale(1.1)' }, to: { transform: 'translate(-14%, 8%) scale(0.94)' } }),
] as const

type FeatureWindowProps = {
  /** The feature shown, or null while the window is closed. */
  feature: ProductFeature | null
  salesUrl: string | null
  onNext: () => void
  onClose: () => void
}

/**
 * The window a card opens, with what the feature does in more detail. It covers the page with a mist of two colours:
 * the brand blue and the colour of the feature.
 * @remarks A native dialog: it keeps the focus inside, closes with Escape and gives the focus back to the card.
 */
export function FeatureWindow({ feature, salesUrl, onNext, onClose }: FeatureWindowProps): ReactElement {
  const dialog = useRef<HTMLDialogElement>(null)
  /** Whether the press began outside the sheet: a text selected in it may end outside. */
  const pressedOutside = useRef(false)
  const id = feature?.id

  useEffect(() => {
    const element = dialog.current!
    if (!id) {
      if (element.open) element.close()
      return
    }
    if (!element.open) element.showModal()
    element.scrollTop = 0
  }, [id])

  const outside = (event: MouseEvent): boolean => !(event.target as Element).closest('[data-feature-sheet]')

  function closeOutside(event: MouseEvent): void {
    if (pressedOutside.current && outside(event)) onClose()
  }

  return (
    <Box component="dialog" ref={dialog} aria-labelledby={titleId} onClose={onClose}
      onMouseDown={(event) => { pressedOutside.current = outside(event) }} onClick={closeOutside} sx={{
      position: 'fixed', inset: 0, width: '100%', height: '100%', maxWidth: 'none', maxHeight: 'none', m: 0, px: { xs: 1, sm: 2 }, py: { xs: 1.5, sm: 3 },
      border: 0, bgcolor: 'transparent', color: 'text.primary', overflow: 'auto', overscrollBehavior: 'contain',
      '&::backdrop': { background: 'none' },
    }}>
      {feature && (
        <>
          <Mist accent={feature.accent} page />
          <Box data-feature-sheet sx={{
            position: 'relative', maxWidth: 1080, mx: 'auto', bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2,
            [withMotion]: { animation: `${rise} 300ms ease-out` },
          }}>
            <CloseButton onClose={onClose} />
            <FeatureHead feature={feature} salesUrl={salesUrl} onNext={onNext} />
            <FeatureBody key={feature.id} feature={feature} />
          </Box>
        </>
      )}
    </Box>
  )
}

function CloseButton({ onClose }: { onClose: () => void }): ReactElement {
  const { t } = useTranslation()
  return (
    <IconButton type="button" aria-label={t('Close')} onClick={onClose} sx={{
      position: 'sticky', float: 'right', top: 16, zIndex: 2, width: 44, height: 44, mt: 2, mr: 2, mb: '-60px',
      border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.paper', '&:hover': { bgcolor: 'primary.soft' },
    }}>
      <Icon name="Close" size={20} />
    </IconButton>
  )
}

type FeatureHeadProps = { feature: ProductFeature; salesUrl: string | null; onNext: () => void }

function FeatureHead({ feature: { title, lead, points }, salesUrl, onNext }: FeatureHeadProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Box sx={{ display: 'grid', gap: { xs: 3.5, md: 6 }, gridTemplateColumns: { md: '1.3fr 1fr' }, px: { xs: 2, sm: 3, md: 6.5 }, pr: { md: 9.5 }, pt: { xs: 4, md: 6.5 }, pb: { xs: 3.5, md: 4.5 } }}>
      <Box>
        <Typography id={titleId} variant="headline" component="h2" sx={{ pr: { xs: 7, md: 0 }, fontWeight: 500 }}>{title}</Typography>
        <Typography variant="title" component="p" color="text.secondary" sx={{ mt: 1.5, fontWeight: 400 }}>{lead}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 3 }}>
          {salesUrl && <Button href={salesUrl} variant="contained" size="large">{t('Talk to the sales team')}</Button>}
          <Button type="button" variant="outlined" color="inherit" size="large" onClick={onNext}>{t('Next feature')}</Button>
        </Stack>
      </Box>
      <Stack component="ul" role="list" spacing={1.5}>
        {points.map((point) => (
          <Box component="li" key={point} sx={{ display: 'grid', gridTemplateColumns: '22px 1fr', gap: 1.25 }}>
            <Box aria-hidden sx={{ color: 'primary.main', pt: 0.25 }}><Icon name="Check" size={20} /></Box>
            <Typography>{point}</Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  )
}

function FeatureBody({ feature: { id, highlight, accent } }: { feature: ProductFeature }): ReactElement {
  const wide = id === 'bookings'
  const tile = { position: 'relative', isolation: 'isolate', overflow: 'hidden', border: 1, borderColor: 'divider', borderRadius: 1.5 } as const
  return (
    <Box sx={{
      display: 'grid', gap: 2, px: { xs: 2, sm: 3, md: 6.5 }, pb: { xs: 3.5, md: 6.5 },
      gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: wide ? 'minmax(0, 1fr) minmax(0, 1.55fr)' : 'minmax(0, 1.55fr) minmax(0, 1fr)' },
      gridTemplateRows: { md: wide ? 'auto' : '1fr auto' },
    }}>
      <Box sx={{
        ...tile, display: 'grid', placeItems: 'center', gridColumn: { md: wide ? '1 / -1' : 'auto' }, gridRow: { md: wide ? 'auto' : 'span 2' },
        minHeight: { md: 440 }, px: { xs: 1.5, sm: 4 }, py: { xs: 2.5, sm: 4 },
      }}>
        <Mist accent={accent} />
        <WindowScene id={id} />
      </Box>
      <Stack sx={{ ...tile, justifyContent: 'flex-end', p: 3.5, bgcolor: 'background.default' }}>
        <Typography variant="hero" sx={{ color: `accent.${accent}.main`, fontWeight: 500 }}>{highlight.value}</Typography>
        <Typography sx={{ mt: 1 }}>{highlight.text}</Typography>
      </Stack>
      <Box sx={{ ...tile, display: 'grid', alignItems: 'center', p: { xs: 1.5, sm: 2.75 } }}>
        <Mist accent={accent} />
        <Sheet><DetailScene id={id} /></Sheet>
      </Box>
    </Box>
  )
}

/** Two soft shapes that rise from the bottom corners: the brand blue at the left, the colour of the feature at the right. */
function Mist({ accent, page }: { accent: AccentName; page?: boolean }): ReactElement {
  const shape = {
    position: 'absolute', bottom: '-46%', width: page ? 'min(70vw, 130vh)' : '86%', aspectRatio: '1', borderRadius: 999,
    // The shape is drawn in the colour of its text, which is what changes softly from one feature to the next.
    transition: 'color 700ms',
    background: 'radial-gradient(closest-side, color-mix(in srgb, currentColor 90%, transparent), color-mix(in srgb, currentColor 60%, transparent) 34%, color-mix(in srgb, currentColor 20%, transparent) 66%, transparent)',
  } as const
  return (
    <Box aria-hidden sx={{
      position: page ? 'fixed' : 'absolute', inset: 0, zIndex: page ? 0 : -1, overflow: 'hidden',
      bgcolor: `color-mix(in srgb, var(--mui-palette-primary-soft) ${page ? 60 : 30}%, var(--mui-palette-background-paper))`,
    }}>
      <Box sx={{ ...shape, left: '-32%', color: 'accent.blue.glow', [withMotion]: { animation: `${drifts[0]} 13s ease-in-out infinite alternate` } }} />
      <Box sx={{ ...shape, right: '-34%', color: `accent.${accent}.glow`, [withMotion]: { animation: `${drifts[1]} 11s ease-in-out infinite alternate` } }} />
    </Box>
  )
}
