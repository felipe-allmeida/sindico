import Box from '@mui/material/Box'
import { keyframes } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { StatusTag, type Tone } from '../../components/design-system/status-tag/StatusTag'
import { DrawnLines, PhoneMessage } from '../product/drawings'
import { drawnBuildings } from '../product/features'
import { comesIn, lightsUp, moving } from '../turns'
import { LandingSection } from './LandingSection'

const colours = (['violet', 'blue', 'cyan', 'orange'] as const).map((accent) => `var(--mui-palette-accent-${accent}-glow)`).join(', ')
const across = keyframes({ from: { left: '0%' }, to: { left: '100%' } })
const down = keyframes({ from: { top: '0%' }, to: { top: '100%' } })

type Hour = { time: string; where: string; ask: string; reply: string; status: string; tone: Tone }

/** A night of the portfolio, hour by hour: what the assistant answers while the team sleeps, and what waits for the morning. */
export function NightSection(): ReactElement {
  const { t } = useTranslation()
  const [first, second, third] = drawnBuildings()
  const hours: Hour[] = [
    { time: '21:30', where: third, ask: t('What are the pool hours?'), reply: t('By the internal rules, from 8 to 22.'), status: t('Question answered'), tone: 'good' },
    { time: '23:12', where: second, ask: t('Send me the minutes of the assembly'), reply: t('Here are the minutes of the latest assembly.'), status: t('Document sent'), tone: 'good' },
    { time: '02:40', where: first, ask: t('There is a smell of gas in the garage'), reply: t('If there is danger right now, call 193 (fire department) or 190 (police).'), status: t('Urgent, first in the list'), tone: 'bad' },
  ]
  return (
    <LandingSection dark id="night" title={t('The condominium does not close at 6 p.m.')}
      aside={t('The assistant takes the night, and your team starts the day knowing what needs them.')}>
      <Box sx={{ position: 'relative', pt: { md: 5 }, pl: { xs: 4, md: 0 } }}>
        <Box aria-hidden sx={{
          position: 'absolute', top: { xs: 0, md: 6 }, bottom: { xs: 0, md: 'auto' }, left: { xs: 6, md: 0 }, right: { md: 0 }, width: { xs: 4, md: 'auto' }, height: { md: 4 }, borderRadius: 999,
          background: { xs: `linear-gradient(180deg, ${colours})`, md: `linear-gradient(90deg, ${colours})` },
        }}>
          <Box sx={{
            position: 'absolute', width: 20, height: 20, ml: { xs: '-8px', md: '-10px' }, mt: { xs: '-10px', md: '-8px' }, borderRadius: 999, bgcolor: 'common.white', border: 4, borderColor: 'accent.cyan.glow',
            ...moving(`${down} 14s linear infinite`), '@media (prefers-reduced-motion: no-preference) and (min-width: 768px)': { animationName: String(across) },
          }} />
          {/* Keeps the frames of the wide screen in the styles of the page, where only their name is used. */}
          <Box sx={{ display: 'none', animation: `${across} 1s` }} />
        </Box>
        <Box component="ol" role="list" sx={{ display: 'grid', gap: { xs: 4, md: 2 }, gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' } }}>
          {hours.map(({ time, where, ask, reply, status, tone }, turn) => (
            <Box key={time} component="li" sx={{ display: 'flex', flexDirection: 'column' }}>
              <Typography variant="hero" component="p" sx={{ fontWeight: 500 }}>{time}</Typography>
              <Typography variant="body2" component="p" sx={{ mb: 1.5, color: 'rail.muted' }}>{where}</Typography>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1, minHeight: { md: 220 }, p: 2, borderRadius: 2, bgcolor: 'background.paper', color: 'text.primary', ...lightsUp(turn, 4) }}>
                <PhoneMessage from="resident">{ask}</PhoneMessage>
                <Box sx={comesIn(turn, 4, 0.8)}><PhoneMessage from="assistant">{reply}</PhoneMessage></Box>
                <Box sx={{ mt: 'auto', pt: 1, ...comesIn(turn, 4, 1.6) }}><StatusTag tone={tone}>{status}</StatusTag></Box>
              </Box>
            </Box>
          ))}
          <Box component="li" sx={{ display: 'flex', flexDirection: 'column' }}>
            <Typography variant="hero" component="p" sx={{ fontWeight: 500, color: 'accent.orange.glow' }}>08:00</Typography>
            <Typography variant="body2" component="p" sx={{ mb: 1.5, color: 'rail.muted' }}>{t('Your team opens the panel')}</Typography>
            <Box sx={{ flex: 1, p: 2, borderRadius: 2, bgcolor: 'background.paper', color: 'text.primary', ...lightsUp(3, 4) }}>
              <DrawnLines lines={[
                { name: t('Smell of gas in the garage'), detail: first, status: t('Urgent'), tone: 'bad' },
                { name: t('What are the pool hours?'), detail: third, status: t('Answered'), tone: 'good' },
                { name: t('Minutes of the assembly'), detail: second, status: t('Sent'), tone: 'good' },
              ]} />
            </Box>
          </Box>
        </Box>
      </Box>
    </LandingSection>
  )
}
