import Box from '@mui/material/Box'
import { keyframes } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { StatusTag, type Tone } from '../../components/design-system/status-tag/StatusTag'
import { WhatsAppMark } from '../product/drawings'
import { drawnBuildings } from '../product/features'
import { comesIn, lightsUp, moving } from '../turns'

const night = 'color-mix(in srgb, var(--mui-palette-accent-violet-main) 42%, black)'
const dim = 'color-mix(in srgb, var(--mui-palette-accent-violet-main) 72%, black)'
const sill = 'color-mix(in srgb, var(--mui-palette-accent-violet-main) 60%, white)'
const lamp = 'color-mix(in srgb, var(--mui-palette-accent-orange-glow) 45%, white)'
const flicker = keyframes({ 'from, 46%, to': { opacity: 0 }, '50%, 96%': { opacity: 1 } })
const rise = keyframes({ from: { transform: 'translateY(0)', opacity: 0 }, '15%, 80%': { opacity: 1 }, to: { transform: 'translateY(-72px)', opacity: 0 } })

type DrawnTower = { name: string; floors: number; columns: number; ask: string; status: string; tone: Tone }

/** The opening for who runs many buildings: a portfolio at night, each building asking and being answered, under one login. */
export function PortfolioScene(): ReactElement {
  const { t } = useTranslation()
  const [first, second, third] = drawnBuildings()
  const towers: DrawnTower[] = [
    { name: first, floors: 5, columns: 3, ask: t('What day can I move in?'), status: t('Answered'), tone: 'good' },
    { name: second, floors: 7, columns: 3, ask: t('I want the party room on the 19th'), status: t('Booking asked for'), tone: 'wait' },
    { name: third, floors: 4, columns: 4, ask: t('The staircase light burned out'), status: t('Request opened'), tone: 'wait' },
  ]
  return (
    <Box component="figure" data-hero-scene="portfolio" sx={{ m: 0 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, px: 2, py: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'grid', placeItems: 'center', width: 36, height: 36, flex: 'none', borderRadius: 1, bgcolor: 'primary.main', color: 'primary.contrastText' }}><Icon name="Building" size={20} /></Box>
        <Box>
          <Typography variant="title" component="p">{t('Your portfolio')}</Typography>
          <Typography variant="caption" component="p" color="text.secondary">{t('One login, a WhatsApp for each building')}</Typography>
        </Box>
      </Box>
      <Box component="ul" role="list" sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', columnGap: { xs: 1, sm: 2 } }}>
        {towers.map((tower, turn) => <Tower key={tower.name} tower={tower} turn={turn} turns={towers.length} />)}
      </Box>
    </Box>
  )
}

function Tower({ tower: { name, floors, columns, ask, status, tone }, turn, turns }: { tower: DrawnTower; turn: number; turns: number }): ReactElement {
  return (
    <Box component="li" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 0 }}>
      <Box aria-hidden sx={{ position: 'relative', width: 2, height: 24, bgcolor: 'background.paper' }}>
        <Box sx={{ position: 'absolute', bottom: -40, left: -4, width: 10, height: 10, borderRadius: 999, bgcolor: 'accent.cyan.glow', opacity: 0, ...moving(`${rise} 3.5s ${turn * 0.9}s ease-in infinite`) }} />
      </Box>
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%', display: 'grid', gap: 0.75, justifyItems: 'center' }}>
        <Box sx={{ width: '100%', minHeight: { xs: 78, sm: 60 }, px: 1.25, py: 1, border: 1, borderColor: 'divider', borderRadius: 1.5, borderBottomLeftRadius: 0, bgcolor: 'background.paper', ...comesIn(turn, turns) }}>
          <Typography variant="caption" component="p" sx={{ fontWeight: 500 }}>{ask}</Typography>
        </Box>
        <Box sx={{ zoom: { xs: 0.85, sm: 1 }, ...comesIn(turn, turns, 1.1) }}><StatusTag tone={tone}>{status}</StatusTag></Box>
      </Box>
      <Box sx={{ flex: 1, minHeight: 12 }} />
      <Box aria-hidden sx={{ width: '34%', height: 10, bgcolor: night }} />
      <Box sx={{ width: '100%', px: { xs: 1, sm: 1.5 }, pt: { xs: 1, sm: 1.5 }, bgcolor: night, ...lightsUp(turn, turns) }}>
        <Box aria-hidden sx={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: { xs: 0.5, sm: 1 } }}>
          {Array.from({ length: floors * columns }, (_, index) => {
            // A fixed scatter: some windows are always lit, some come and go and the others stay dark.
            const kind = (index * 7 + turn * 3) % 5
            return (
              <Box key={index} sx={{ position: 'relative', height: { xs: 18, sm: 28 }, bgcolor: dim, borderBottom: 3, borderColor: sill }}>
                {kind < 3 && <Box sx={{ position: 'absolute', inset: 0, bgcolor: lamp, ...(kind > 0 && moving(`${flicker} ${7 + kind * 2}s ${-index * 1.3}s ease-in-out infinite`)) }} />}
                <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: 'calc(50% - 1px)', width: 2, bgcolor: night }} />
              </Box>
            )
          })}
        </Box>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'center', justifyContent: 'center', gap: 0.75, mt: 1.5, minHeight: { xs: 70, sm: 40 }, color: 'common.white' }}>
          <WhatsAppMark />
          <Typography variant="caption" component="p" sx={{ fontWeight: 600, lineHeight: 1.2, textAlign: { xs: 'center', sm: 'left' } }}>{name}</Typography>
        </Box>
        <Door />
      </Box>
    </Box>
  )
}

/** The entrance of a building at night: a lit glass door of two leaves under a canopy. */
function Door(): ReactElement {
  return (
    <Box aria-hidden sx={{ display: 'grid', justifyItems: 'center', mt: 1 }}>
      <Box sx={{ width: { xs: 52, sm: 68 }, height: 5, bgcolor: sill }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0.25, width: { xs: 40, sm: 52 }, height: { xs: 34, sm: 42 }, p: 0.25, pb: 0, bgcolor: sill }}>
        {(['right', 'left'] as const).map((handle) => (
          <Box key={handle} sx={{ position: 'relative', bgcolor: lamp }}>
            <Box sx={{ position: 'absolute', top: '45%', [handle]: 3, width: 2, height: 10, bgcolor: night }} />
          </Box>
        ))}
      </Box>
    </Box>
  )
}
