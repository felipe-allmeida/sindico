import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { StatusTag, type Tone } from '../../components/design-system/status-tag/StatusTag'
import { Person, type PersonLook } from '../Person'
import { WhatsAppMark } from '../product/drawings'
import { comesIn } from '../turns'

type Floor = { unit: string; look: PersonLook; ask: string; status: string; tone: Tone }

const glass = 'color-mix(in srgb, var(--mui-palette-accent-cyan-glow) 38%, white)'
const frame = 'color-mix(in srgb, var(--mui-palette-accent-blue-glow) 45%, white)'

/** The opening for one condominium: the building by day, with the residents at the windows and the assistant answering each one. */
export function BuildingScene(): ReactElement {
  const { t } = useTranslation()
  const floors: Floor[] = [
    { unit: '503', look: { shirt: 'violet', skin: 62, hair: 'curly' }, ask: t('There is a leak in the 5th floor hallway'), status: t('Request opened'), tone: 'wait' },
    { unit: '41', look: { shirt: 'cyan', skin: 12, hair: 'bob' }, ask: t('Are dogs allowed in the building?'), status: t('Question answered'), tone: 'good' },
    { unit: '302', look: { shirt: 'orange', skin: 30, hair: 'grey' }, ask: t('Send me the minutes of the assembly'), status: t('Document sent'), tone: 'good' },
    { unit: '21', look: { shirt: 'blue', skin: 85, hair: 'short', beard: true }, ask: t('I want the party room on the 19th'), status: t('Booking asked for'), tone: 'wait' },
  ]
  return (
    <Box component="figure" data-hero-scene="building" sx={{ m: 0, mx: 'auto', maxWidth: 500 }}>
      <Box aria-hidden sx={{ width: '30%', height: 20, mx: 'auto', bgcolor: 'primary.main' }} />
      <Box aria-hidden sx={{ height: 14, mx: -1, bgcolor: 'primary.main' }} />
      <Box sx={{ bgcolor: 'background.paper', borderLeft: 1, borderRight: 1, borderColor: 'divider' }}>
        <Box component="ul" role="list" sx={{ '& > li': { borderBottom: 6, borderColor: 'background.raised' } }}>
          {floors.map((floor, turn) => <FloorRow key={floor.unit} floor={floor} turn={turn} turns={floors.length} />)}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5 }}>
          <WhatsAppMark />
          <Box sx={{ flex: 1 }}>
            <Typography variant="title" component="p">{t('Jacaranda Building')}</Typography>
            <Typography variant="caption" component="p" color="text.secondary">{t('WhatsApp of the building')}</Typography>
          </Box>
          <Box aria-hidden sx={{ alignSelf: 'flex-end', display: 'grid', gridTemplateColumns: '28px 28px', gap: 0.25, p: 0.5, pb: 0, mb: -1.5, bgcolor: 'primary.dark' }}>
            <Leaf handle="right" /><Leaf handle="left" />
          </Box>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mx: -1, px: 2, py: 1.25, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
        <Icon name="Person" size={20} />
        <Typography variant="body2" component="p" sx={{ fontWeight: 600 }}>{t('To the manager, only what needs a person.')}</Typography>
      </Box>
    </Box>
  )
}

/** One side of the glass door of the entrance. */
function Leaf({ handle }: { handle: 'left' | 'right' }): ReactElement {
  return (
    <Box sx={{ position: 'relative', height: 56, border: 3, borderColor: 'primary.main', bgcolor: glass }}>
      <Box sx={{ position: 'absolute', top: 20, [handle]: 3, width: 3, height: 14, bgcolor: 'primary.dark' }} />
    </Box>
  )
}

/** One floor: the resident at a window and, over the other windows, what they ask and how it stands. Floors alternate sides. */
function FloorRow({ floor: { unit, look, ask, status, tone }, turn, turns }: { floor: Floor; turn: number; turns: number }): ReactElement {
  const right = turn % 2 === 1
  return (
    <Box component="li" sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5, px: { xs: 1.5, sm: 2 }, py: 1.25 }}>
      {[0, 1, 2].map((column) => (
        <Box key={column} aria-hidden sx={{ height: 92, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ position: 'relative', flex: 1, minHeight: 0, border: 3, borderColor: frame, bgcolor: glass, display: 'flex', justifyContent: 'center', overflow: 'hidden' }}>
            {column === (right ? 2 : 0) ? <Box sx={{ position: 'absolute', inset: '4px 0 0', display: 'flex', justifyContent: 'center' }}><Person bust look={look} /></Box> : <Box sx={{ width: 3, bgcolor: frame }} />}
          </Box>
          <Box sx={{ height: 5, mx: -0.5, bgcolor: frame }} />
        </Box>
      ))}
      <Box sx={{
        position: 'absolute', top: 18, bottom: 22, width: 'calc(66% - 28px)', ...(right ? { left: { xs: 12, sm: 16 } } : { right: { xs: 12, sm: 16 } }),
        display: 'grid', alignContent: 'center', justifyItems: 'start', gap: 0.5, px: 1.5, borderRadius: 1.5, border: 1, borderColor: 'primary.main', bgcolor: 'background.paper', ...comesIn(turn, turns),
      }}>
        <Typography variant="caption" component="p" sx={{ lineHeight: 1.25 }}><Box component="b" sx={{ fontWeight: 700 }}>{unit}</Box> {ask}</Typography>
        <Box sx={comesIn(turn, turns, 1.1)}><StatusTag tone={tone}>{status}</StatusTag></Box>
      </Box>
    </Box>
  )
}
