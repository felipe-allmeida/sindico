import Box from '@mui/material/Box'
import { keyframes } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { company } from '../../components/design-system/brand/company'
import { Icon, type IconName } from '../../components/design-system/icon/Icon'
import { StatusTag, type Tone } from '../../components/design-system/status-tag/StatusTag'
import { phoneCorner, type AccentName } from '../../theme/theme'
import { Person, type PersonLook } from '../Person'
import { PhoneMessage, WhatsAppMark } from '../product/drawings'
import { waveBox } from '../wave/styles'
import { Wave } from '../wave/Wave'
import { LandingSection } from './LandingSection'

/** The middle of a piece of the map: across, as a share of the width, and down, in pixels. */
type Place = { x: number; y: number }
/** Where a piece goes on a narrow screen and on a wide one. */
type Places = { narrow: Place; wide: Place }

const mapHeight = { narrow: 984, wide: 760 }
const places = {
  resident: { narrow: { x: 50, y: 146 }, wide: { x: 50, y: 126 } },
  whatsApp: { narrow: { x: 26, y: 338 }, wide: { x: 35, y: 308 } },
  assistant: { narrow: { x: 76, y: 338 }, wide: { x: 65, y: 308 } },
  hub: { narrow: { x: 50, y: 442 }, wide: { x: 50, y: 430 } },
  documents: { narrow: { x: 25, y: 544 }, wide: { x: 30, y: 430 } },
  files: { narrow: { x: 25, y: 688 }, wide: { x: 10, y: 430 } },
  history: { narrow: { x: 76, y: 544 }, wide: { x: 70, y: 430 } },
  report: { narrow: { x: 76, y: 688 }, wide: { x: 91, y: 430 } },
  panel: { narrow: { x: 50, y: 826 }, wide: { x: 50, y: 562 } },
  people: { narrow: { x: 50, y: 924 }, wide: { x: 50, y: 688 } },
} satisfies Record<string, Places>

type Line = { from: Place; to: Place; /** Goes down or up first and turns at the end, instead of straight on. */ turn?: boolean }

/** The lines between the pieces, each in the direction the information goes. */
function lines(size: keyof Places): Line[] {
  const at = (name: keyof typeof places): Place => places[name][size]
  const below = (name: keyof typeof places): Place => ({ x: at(name).x, y: at('resident').y })
  // The lines that turn reach the middle above and under its centre, so they never run over each other.
  const hubAt = (shift: number): Place => ({ x: at('hub').x, y: at('hub').y + shift })
  const straight = size === 'wide'
  return [
    { from: below('whatsApp'), to: at('whatsApp') },
    { from: below('assistant'), to: at('assistant') },
    { from: at('whatsApp'), to: hubAt(straight ? -40 : -24), turn: true },
    { from: at('assistant'), to: hubAt(straight ? -40 : -24), turn: true },
    { from: straight ? { x: at('files').x + 8, y: at('files').y } : { x: at('files').x, y: at('files').y - 90 }, to: at('documents') },
    { from: at('documents'), to: hubAt(straight ? 0 : 24), turn: !straight },
    { from: hubAt(straight ? 0 : 24), to: at('history'), turn: !straight },
    { from: at('history'), to: at('report') },
    { from: at('hub'), to: at('panel') },
    { from: at('panel'), to: at('people') },
  ]
}

/** The line as a path; one that turns leaves or reaches the middle of the map from the side. */
function path({ from, to, turn }: Line): string {
  if (!turn) return `M${from.x} ${from.y}L${to.x} ${to.y}`
  return from.x === 50 ? `M${from.x} ${from.y}L${to.x} ${from.y}L${to.x} ${to.y}` : `M${from.x} ${from.y}L${from.x} ${to.y}L${to.x} ${to.y}`
}

const motion = '@media (prefers-reduced-motion: no-preference)'
const travel = keyframes({ from: { strokeDashoffset: 18 }, '60%, to': { strokeDashoffset: -420 } })

/** How long each conversation stays on the phone, and all of them. */
const talkTime = 5
const talks = 4
const show = keyframes({ from: { opacity: 0 }, '2%, 23%': { opacity: 1 }, '25%, to': { opacity: 0 } })
const answer = keyframes({ 'from, 6%': { opacity: 0, transform: 'translateY(6px)' }, '8%, to': { opacity: 1, transform: 'none' } })
const inTurn = (animation: string, talk: number): string => `${animation} ${talkTime * talks}s ${talk * talkTime}s ease-out infinite backwards`

/** Lights a step while the conversations that go through it are on the phone. */
function lit(turns: number[]): string {
  const frames = Object.fromEntries(turns.flatMap((talk) => {
    const start = talk * 100 / talks
    return [[`${start + 5}%, ${start + 24}%`, { outlineColor: 'transparent' }], [`${start + 8}%, ${start + 21}%`, { outlineColor: 'var(--mui-palette-accent-cyan-glow)' }]]
  }))
  return `${keyframes({ 'from, to': { outlineColor: 'transparent' }, ...frames })} ${talkTime * talks}s linear infinite`
}

/** Lifts a sheet while the conversation answered from it is on the phone. */
const lift = keyframes({ 'from, 5%': { transform: 'none' }, '8%, 21%': { transform: 'translateY(-6px) scale(1.06)' }, '24%, to': { transform: 'none' } })

const small = { xs: 'block', lg: 'none' } as const
const large = { xs: 'none', lg: 'block' } as const

/**
 * What the product joins, as a map: the resident talks to the building at the top, the documents at the left, and what the team
 * and the board follow goes out at the right and at the bottom. The steps a conversation goes through light up with it.
 */
export function ConnectionsSection(): ReactElement {
  const { t } = useTranslation()
  const files: Sheet[] = [
    { icon: 'Building', accent: 'blue', name: t('Convention'), tilt: -4 },
    { icon: 'Checklist', accent: 'cyan', name: t('House rules'), tilt: 3, talk: 0 },
    { icon: 'Folder', accent: 'violet', name: t('Minutes'), tilt: 2, talk: 3 },
    { icon: 'Bell', accent: 'blue', name: t('Notices'), tilt: -3 },
  ]
  const people: { name: string; look: PersonLook }[] = [
    { name: t('Building manager'), look: { shirt: 'violet', skin: 8, hair: 'short', beard: true } },
    { name: t('Board'), look: { shirt: 'cyan', skin: 62, hair: 'curly' } },
    { name: t('Administration'), look: { shirt: 'blue', skin: 26, hair: 'grey', jacket: true } },
  ]
  return (
    <LandingSection dark id="connections" title={t('Everything in the building goes through one place.')}
      aside={t('The resident writes on WhatsApp, the assistant answers from the documents and the team follows it all in the panel.')}>
      <Box sx={{
        position: 'relative', isolation: 'isolate', height: { xs: mapHeight.narrow, lg: mapHeight.wide }, maxWidth: { xs: 560, lg: 1240 }, width: '100%', mx: 'auto',
        '&::before': {
          content: '""', position: 'absolute', inset: 0, zIndex: -2, opacity: 0.7,
          background: 'radial-gradient(circle, var(--mui-palette-rail-soft) 1px, transparent 1.5px) 0 0 / 15px 15px',
          maskImage: 'radial-gradient(closest-side, black 55%, transparent)',
        },
      }}>
        <Lines size="narrow" />
        <Lines size="wide" />
        <Piece at={places.resident}><ResidentWithPhone /></Piece>
        <Piece at={places.whatsApp}><Step icon="WhatsApp">{t('WhatsApp of the building')}</Step></Piece>
        <Piece at={places.assistant}><Step icon="ChatBubble">{t('AI assistant')}</Step></Piece>
        <Piece at={places.hub}><Hub /></Piece>
        <Piece at={places.documents}><Step icon="Folder" turns={[0, 3]}>{t('Documents')}</Step></Piece>
        <Piece at={places.files}>
          <Box component="ul" role="list" sx={{ display: 'grid', gap: { xs: 1, lg: 1.5 }, gridTemplateColumns: { xs: 'repeat(2, 78px)', lg: 'repeat(2, 84px)' } }}>
            {files.map((file) => <DocumentSheet key={file.name} {...file} />)}
          </Box>
        </Piece>
        <Piece at={places.history}><Step icon="Check" turns={[1, 2]}>{t('Deadlines and history')}</Step></Piece>
        <Piece at={places.report}>
          <ReportSheet />
        </Piece>
        <Piece at={places.panel}><Step icon="Home" turns={[1, 2]}>{t('Panel of the team')}</Step></Piece>
        <Piece at={places.people}>
          <Tray>
            <Box component="ul" role="list" sx={{ display: 'flex', gap: 1 }}>
              {people.map(({ name, look }) => (
                <Box key={name} component="li" sx={{ display: 'grid', justifyItems: 'center', gap: 0.5, width: { xs: 92, lg: 116 }, py: 0.75 }}>
                  <Person look={look} />
                  <Typography variant="caption" component="span" sx={{ fontWeight: 600 }}>{name}</Typography>
                </Box>
              ))}
            </Box>
          </Tray>
        </Piece>
      </Box>
    </LandingSection>
  )
}

/** The resident with a phone in the hand and, beside, what is on its screen: one conversation after the other. */
function ResidentWithPhone(): ReactElement {
  const { t } = useTranslation()
  const conversations: { ask: string; reply: string; status: string; tone: Tone }[] = [
    { ask: t('Can I have work done on Saturday?'), reply: t('By the internal rules, work is allowed on Saturdays from 9 to 12.'), status: t('Question answered'), tone: 'good' },
    { ask: t('I want the party room on the 19th'), reply: t('It is free! Your request went to the team.'), status: t('Booking asked for'), tone: 'wait' },
    { ask: t('There is a leak in the 5th floor hallway'), reply: t('Request opened, with a deadline for the team to answer.'), status: t('Request opened'), tone: 'wait' },
    { ask: t('Send me the minutes of the assembly'), reply: t('Here are the minutes of the latest assembly.'), status: t('Document sent'), tone: 'good' },
  ]
  return (
    <Box sx={{
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: { xs: 1, lg: 2.5 }, width: { xs: 328, lg: 440 }, height: { xs: 292, lg: 256 }, pt: 2, px: { xs: 1, lg: 3 },
      overflow: 'hidden', borderRadius: 2, border: 1, borderColor: 'rail.soft', bgcolor: 'rail.line',
    }}>
      <Box sx={{ display: 'grid', justifyItems: 'center', gap: 1 }}>
        <Typography variant="caption" component="p" sx={{ px: 1.25, py: 0.25, borderRadius: 999, fontWeight: 600, bgcolor: 'rail.soft' }}>{t('Resident')}</Typography>
        <Person phone look={{ shirt: 'blue', skin: 34, hair: 'long' }} />
      </Box>
      {/* The phone goes on below the box, which cuts it. */}
      <Box sx={{ alignSelf: 'flex-start', flex: 'none', width: { xs: 204, lg: 232 }, height: 300, border: 8, borderTopWidth: 14, borderColor: 'common.black', borderRadius: phoneCorner, bgcolor: 'background.paper', color: 'text.primary', overflow: 'hidden' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.25, py: 1, borderBottom: 1, borderColor: 'divider' }}>
          <WhatsAppMark />
          <Typography variant="caption" component="p" noWrap sx={{ fontWeight: 600 }}>{t('Jacaranda Building')}</Typography>
        </Box>
        <Box component="ul" role="list" sx={{ position: 'relative' }}>
          {conversations.map(({ ask, reply, status, tone }, talk) => (
            <Box key={ask} component="li" sx={{
              position: 'absolute', inset: '0 0 auto', display: 'flex', flexDirection: 'column', gap: 0.75, p: 1, opacity: talk === 0 ? 1 : 0,
              [motion]: { animation: inTurn(String(show), talk) },
            }}>
              <PhoneMessage from="resident">{ask}</PhoneMessage>
              <Box sx={{ display: 'grid', justifyItems: 'start', gap: 0.75, [motion]: { animation: inTurn(String(answer), talk) } }}>
                <PhoneMessage from="assistant">{reply}</PhoneMessage>
                <StatusTag tone={tone}>{status}</StatusTag>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  )
}

/** The middle of the map: the product, in a frame of the colours of the wave, saying what it does for the conversation on the phone. */
function Hub(): ReactElement {
  const { t } = useTranslation()
  const doing = [t('Reading the house rules'), t('Telling the team'), t('Opening the request'), t('Finding the minutes')]
  const colours = (['cyan', 'blue', 'violet'] as const).map((accent) => `var(--mui-palette-accent-${accent}-glow)`).join(', ')
  return (
    <Box sx={{
      position: 'relative', isolation: 'isolate', p: 0.5, borderRadius: 2, background: `linear-gradient(135deg, ${colours})`,
      '&::before': {
        content: '""', position: 'absolute', inset: { xs: -36, lg: -64 }, zIndex: -1, opacity: 0.45, pointerEvents: 'none',
        background: 'radial-gradient(closest-side, var(--mui-palette-accent-blue-glow), transparent)',
      },
    }}>
      <Box sx={{
        ...waveBox, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: { xs: 142, lg: 188 }, height: { xs: 130, lg: 164 },
        p: { xs: 1, lg: 1.5 }, borderRadius: 1.5, bgcolor: 'background.paper', color: 'primary.main',
      }}>
        <Wave name="hub" />
        <Box>
          <Typography component="p" sx={{ typography: { xs: 'title', lg: 'heading' }, whiteSpace: 'nowrap' }}>{company}</Typography>
          <Typography variant="caption" component="p" sx={{ color: 'text.primary', whiteSpace: 'nowrap' }}>{t('Gestao Inteligente')}</Typography>
        </Box>
        <Box component="ul" role="list" sx={{ display: 'grid', alignItems: 'end' }}>
          {doing.map((what, talk) => (
            <Typography key={what} component="li" variant="caption" sx={{
              gridArea: '1 / 1', justifySelf: 'start', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 0.75, px: { xs: 0.75, lg: 1 }, py: 0.5, borderRadius: 999, lineHeight: 1.25, fontWeight: 600,
              bgcolor: 'background.paper', color: 'text.primary', opacity: talk === 0 ? 1 : 0, [motion]: { animation: inTurn(String(show), talk) },
            }}>
              <Box component="span" aria-hidden sx={{ display: { xs: 'none', lg: 'block' }, flex: 'none', width: 8, height: 8, borderRadius: 999, bgcolor: 'success.main' }} />
              {what}
            </Typography>
          ))}
        </Box>
      </Box>
    </Box>
  )
}

/** Puts a piece of the map in its place. */
function Piece({ at: { narrow, wide }, children }: { at: Places; children: ReactNode }): ReactElement {
  return (
    <Box sx={{
      position: 'absolute', transform: 'translate(-50%, -50%)', width: 'max-content',
      left: { xs: `${narrow.x}%`, lg: `${wide.x}%` }, top: { xs: narrow.y, lg: wide.y },
    }}>
      {children}
    </Box>
  )
}

/** The dotted lines of the map, with a light that goes along each one. */
function Lines({ size }: { size: keyof Places }): ReactElement {
  return (
    <Box component="svg" aria-hidden viewBox={`0 0 100 ${mapHeight[size]}`} preserveAspectRatio="none" sx={{
      display: size === 'narrow' ? small : large, position: 'absolute', inset: 0, zIndex: -1, width: '100%', height: '100%', fill: 'none',
      '& path': { vectorEffect: 'non-scaling-stroke', strokeWidth: 1.5, stroke: 'var(--mui-palette-accent-blue-glow)', strokeDasharray: '2 4', opacity: 0.8 },
      '& [data-light]': { strokeWidth: 2.5, strokeLinecap: 'round', stroke: 'var(--mui-palette-accent-cyan-glow)', strokeDasharray: '18 600', strokeDashoffset: 18, opacity: 1 },
    }}>
      {lines(size).map((line, index) => (
        <g key={path(line)}>
          <path d={path(line)} />
          <Box component="path" data-light d={path(line)} sx={{ [motion]: { animation: `${travel} 4s ${(index * 0.7) % 4}s linear infinite` } }} />
        </g>
      ))}
    </Box>
  )
}

/** A step the information goes through, lit during the conversations given in `turns`. */
function Step({ icon, turns, children }: { icon: IconName; turns?: number[]; children: string }): ReactElement {
  return (
    <Typography variant="body2" component="p" sx={{
      display: 'flex', alignItems: 'center', gap: 0.75, px: { xs: 1.25, lg: 1.75 }, py: 1, borderRadius: 1, fontWeight: 600, whiteSpace: 'nowrap', bgcolor: 'accent.blue.main', color: 'common.white',
      outline: '2px solid transparent', outlineOffset: 3, ...(turns && { [motion]: { animation: lit(turns) } }),
    }}>
      <Box component="span" sx={{ display: 'flex', '@media (max-width: 379px)': { display: 'none' } }}><Icon name={icon} size={16} /></Box>
      {children}
    </Typography>
  )
}

/** The darker box that holds a group of pieces. */
function Tray({ children }: { children: ReactNode }): ReactElement {
  return <Box sx={{ p: 1, borderRadius: 1.5, border: 1, borderColor: 'rail.soft', bgcolor: 'rail.line' }}>{children}</Box>
}

/** The report of the month as a small sheet of paper, over the sheets of the months before. */
function ReportSheet(): ReactElement {
  const { t } = useTranslation()
  const months: { accent: AccentName; height: number }[] = [
    { accent: 'cyan', height: 45 }, { accent: 'violet', height: 62 }, { accent: 'cyan', height: 54 }, { accent: 'violet', height: 78 }, { accent: 'blue', height: 100 },
  ]
  const sheet = { borderRadius: 1, bgcolor: 'background.paper' } as const
  return (
    <Box sx={{ position: 'relative', isolation: 'isolate', width: { xs: 134, lg: 160 } }}>
      <Box aria-hidden sx={{ ...sheet, position: 'absolute', inset: 0, zIndex: -1, opacity: 0.35, transform: 'rotate(6deg)' }} />
      <Box aria-hidden sx={{ ...sheet, position: 'absolute', inset: 0, zIndex: -1, opacity: 0.35, transform: 'rotate(-4deg)' }} />
      <Box sx={{ ...sheet, color: 'text.primary', overflow: 'hidden' }}>
        <Box aria-hidden sx={{ height: 6, background: `linear-gradient(90deg, ${months.map(({ accent }) => `var(--mui-palette-accent-${accent}-glow)`).join(', ')})` }} />
        <Box sx={{ display: 'grid', gap: 1, p: { xs: 1, lg: 1.5 } }}>
          <Box aria-hidden sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'grid', placeItems: 'center', width: 24, height: 24, borderRadius: 0.75, bgcolor: 'primary.main', color: 'primary.contrastText' }}><Icon name="Building" size={16} /></Box>
            <Typography variant="caption" component="span" sx={{ px: 0.75, borderRadius: 0.75, fontWeight: 700, bgcolor: 'error.soft', color: 'error.main' }}>PDF</Typography>
          </Box>
          <Typography variant="caption" component="p" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{t('Report of the month')}</Typography>
          <Box aria-hidden sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.75, height: 44, borderBottom: 1, borderColor: 'divider' }}>
            {months.map(({ accent, height }) => <Box key={height} sx={{ flex: 1, height: `${height}%`, bgcolor: `accent.${accent}.glow` }} />)}
          </Box>
          <Box component="ul" role="list" sx={{ display: 'grid', gap: 0.25 }}>
            {[t('Requests'), t('Accounts'), t('Deadlines')].map((name) => (
              <Typography key={name} component="li" variant="caption" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                {name}
                <Box component="span" sx={{ display: 'flex', color: 'success.main' }}><Icon name="Check" size={16} /></Box>
              </Typography>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

type Sheet = {
  icon: IconName
  accent: AccentName
  name: string
  /** How much the sheet leans, in degrees. */
  tilt: number
  /** The conversation that is answered from it. */
  talk?: number
}

/** One document of the building as a small sheet of paper, with a folded corner and lines of writing. */
function DocumentSheet({ icon, accent, name, tilt, talk }: Sheet): ReactElement {
  const fold = 16
  return (
    <Box component="li" sx={{ rotate: `${tilt}deg`, ...(talk !== undefined && { [motion]: { animation: inTurn(String(lift), talk) } }) }}>
      <Box sx={{
        position: 'relative', display: 'grid', gap: 0.75, px: { xs: 0.75, lg: 1 }, pb: 1, pt: 1.25, borderRadius: 1, bgcolor: 'background.paper', color: `accent.${accent}.main`,
        clipPath: `polygon(0 0, calc(100% - ${fold}px) 0, 100% ${fold}px, 100% 100%, 0 100%)`,
        '&::before': { content: '""', position: 'absolute', top: 0, left: 0, right: 0, height: 4, bgcolor: `accent.${accent}.glow` },
        '&::after': { content: '""', position: 'absolute', top: 0, right: 0, width: fold, height: fold, borderBottomLeftRadius: 4, bgcolor: `accent.${accent}.glow` },
      }}>
        <Icon name={icon} size={20} />
        <Typography variant="caption" component="span" sx={{ color: 'text.primary', fontWeight: { xs: 500, lg: 600 }, lineHeight: 1.2 }}>{name}</Typography>
        <Box aria-hidden sx={{ display: 'grid', gap: 0.5 }}>
          {[100, 86, 58].map((width) => <Box key={width} sx={{ width: `${width}%`, height: 3, borderRadius: 999, bgcolor: 'divider' }} />)}
        </Box>
      </Box>
    </Box>
  )
}
