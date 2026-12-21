import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import { keyframes } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { calendarWeeks } from '../../lib/dates'
import { DrawnLines, DrawnTitle, Phone, PhoneMessage, phoneWidth, SiteWindow } from './drawings'

/** What each stage shows, in order; a stage keeps what the ones before it brought. */
const stage = { asked: 1, answered: 2, arrived: 3, pressed: 4, confirmed: 5, notified: 6, told: 7 } as const
/** How long each stage waits before it comes, in milliseconds, from the first. */
export const bookingDelays = [400, 1300, 1900, 1900, 600, 1300, 2400] as const
const lastStage = bookingDelays.length

const visibilityThreshold = 0.45
const month = '2026-12'
const day = '2026-12-19'
const taken = ['2026-12-05', '2026-12-12', '2026-12-20']
const across = keyframes({ from: { left: 0 }, to: { left: 'calc(100% - 12px)' } })
const down = keyframes({ from: { top: 0 }, to: { top: 'calc(100% - 12px)' } })
/** Side by side when the drawing has room, whatever the width of the page. */
const roomy = '@container (min-width: 640px)'
const withMotion = '@media (prefers-reduced-motion: no-preference)'

/**
 * A booking from the WhatsApp of the resident to the site of the team and back, played once it comes into view.
 * @remarks The button stops it, goes on and plays it again. With reduced motion asked for, it shows the end at once.
 */
export function BookingFlow(): ReactElement {
  const { t } = useTranslation()
  const drawing = useRef<HTMLDivElement>(null)
  const [current, setCurrent] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCurrent(lastStage)
      return
    }
    if (typeof IntersectionObserver === 'undefined') {
      setPlaying(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry || entry.intersectionRatio < visibilityThreshold) return
      observer.disconnect()
      setPlaying(true)
    }, { threshold: visibilityThreshold })
    observer.observe(drawing.current!)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!playing) return
    if (current === lastStage) {
      setPlaying(false)
      return
    }
    const timer = window.setTimeout(() => setCurrent(current + 1), bookingDelays[current])
    return () => window.clearTimeout(timer)
  }, [playing, current])

  function toggle(): void {
    if (!playing && current === lastStage) setCurrent(0)
    setPlaying(!playing)
  }

  function buttonLabel(): string {
    if (playing) return t('Pause')
    if (current === lastStage) return t('Watch again')
    return current === 0 ? t('Watch the animation') : t('Go on')
  }

  const reached = (at: number): boolean => current >= at
  const part = reached(stage.confirmed) ? 2 : reached(stage.arrived) ? 1 : 0
  return (
    <Box ref={drawing} sx={{ containerType: 'inline-size', width: '100%' }}>
      <Box component="ol" role="list" sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
        {[t('The resident asks'), t('The team confirms'), t('The notice arrives')].map((step, index) => (
          <Typography key={step} component="li" variant="body2" aria-current={index === part ? 'step' : undefined} sx={{
            pt: 1, borderTop: 3, borderColor: index === part ? 'accent.amber.glow' : index < part ? 'primary.main' : 'divider',
            color: index === part ? 'text.primary' : 'text.secondary', fontWeight: index === part ? 600 : 400,
          }}>
            {step}
          </Typography>
        ))}
      </Box>
      <Box sx={{
        display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'center', justifyItems: 'center', py: 3,
        [roomy]: { gridTemplateColumns: `${phoneWidth}px 44px minmax(0, 1fr)`, justifyItems: 'stretch' },
      }}>
        <Phone notice={<PushNotice shown={current === stage.notified} />}>
          <Appears shown={reached(stage.asked)} end>
            <PhoneMessage from="resident" time="14:02">{t('I want to book the party room on the 19th')}</PhoneMessage>
          </Appears>
          <Appears shown={reached(stage.answered)}>
            <PhoneMessage from="assistant" time="14:02">
              {t('I asked to book the party room for Saturday, 19/12/2026. The administration confirms it and I tell you here.')}
            </PhoneMessage>
          </Appears>
          <Appears shown={reached(stage.told)}>
            <PhoneMessage from="assistant" time="14:09">{t('Your booking of the party room for 19/12/2026 was confirmed.')}</PhoneMessage>
          </Appears>
        </Phone>
        <Wire moving={current === stage.answered || current === stage.confirmed} back={reached(stage.confirmed)} />
        <SiteWindow name={t('Bookings')}>
          <DrawnTitle>{t('Booking requests')}</DrawnTitle>
          <Box sx={{ display: 'grid', '& > *': { gridArea: '1 / 1' } }}>
            <Appears shown={!reached(stage.arrived)}>
              <Typography variant="caption" color="text.secondary">{t('No booking is waiting.')}</Typography>
            </Appears>
            <Appears shown={reached(stage.arrived)}>
              <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
                <DrawnLines lines={[{ name: t('Party room, Saturday, 19/12'), detail: t('Ana Souza, unit 302') }]} />
                <Box sx={{ mt: 1.25, minHeight: 36, display: 'flex', alignItems: 'center' }}>
                  {reached(stage.confirmed) ? <StatusTag tone="good">{t('Confirmed')}</StatusTag> : <Choice pressed={current === stage.pressed} />}
                </Box>
              </Box>
            </Appears>
          </Box>
          <Month asked={reached(stage.arrived)} booked={reached(stage.confirmed)} />
        </SiteWindow>
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="button" variant="outlined" color="inherit" data-feature-ignore onClick={toggle}>{buttonLabel()}</Button>
      </Box>
    </Box>
  )
}

type AppearsProps = { shown: boolean; end?: boolean; children: ReactNode }

/** What comes at a stage: it keeps its place from the start, so nothing jumps when it shows. */
function Appears({ shown, end, children }: AppearsProps): ReactElement {
  return (
    <Box sx={{
      display: 'flex', flexDirection: 'column', alignItems: end ? 'flex-end' : 'stretch',
      visibility: shown ? 'visible' : 'hidden', opacity: shown ? 1 : 0,
      [withMotion]: { transition: 'opacity 350ms, transform 350ms, visibility 350ms', transform: shown ? 'none' : 'translateY(8px)' },
    }}>
      {children}
    </Box>
  )
}

/** The notification that comes over the screen of the phone. */
function PushNotice({ shown }: { shown: boolean }): ReactElement {
  const { t } = useTranslation()
  return (
    <Box sx={{ position: 'absolute', zIndex: 1, top: 6, left: 6, right: 6 }}>
      <Appears shown={shown}>
        <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'accent.amber.glow', borderRadius: 1.5, px: 1.5, py: 1.25 }}>
          <Typography variant="caption" component="p" sx={{ fontWeight: 600 }}>{t('Jacaranda Building')}</Typography>
          <Typography variant="caption" component="p">{t('Your booking of the party room was confirmed.')}</Typography>
        </Box>
      </Appears>
    </Box>
  )
}

/** The two answers of the team, drawn: they are not controls of the page. */
function Choice({ pressed }: { pressed: boolean }): ReactElement {
  const { t } = useTranslation()
  return (
    <Box aria-hidden sx={{
      display: 'flex', gap: 1, width: '100%',
      '& > *': { flex: 1, textAlign: 'center', py: 0.75, borderRadius: 1, border: 1, borderColor: 'divider', typography: 'caption', fontWeight: 600 },
    }}>
      <Box sx={{
        bgcolor: 'primary.main', color: 'primary.contrastText', transition: 'transform 200ms',
        ...(pressed && { transform: 'scale(0.95)', outline: '3px solid', outlineColor: 'accent.amber.glow', outlineOffset: 2 }),
      }}>
        {t('Confirm')}
      </Box>
      <Box>{t('Refuse')}</Box>
    </Box>
  )
}

/** The line between the phone and the site, with a dot that goes from one to the other. */
function Wire({ moving, back }: { moving: boolean; back: boolean }): ReactElement {
  const move = (path: typeof across): string => `${path} 900ms ease-in-out both ${back ? 'reverse' : 'normal'}`
  return (
    <Box aria-hidden sx={{
      position: 'relative', width: 2, height: 36, bgcolor: 'accent.amber.glow', opacity: moving ? 1 : 0, transition: 'opacity 300ms',
      [roomy]: { width: '100%', height: 2 },
    }}>
      {moving && (
        <Box sx={{
          position: 'absolute', top: 0, left: -5, width: 12, height: 12, borderRadius: 999, bgcolor: 'accent.amber.glow',
          [withMotion]: { animation: move(down) },
          [roomy]: { top: -5, left: 0, [withMotion]: { animation: move(across) } },
        }} />
      )}
    </Box>
  )
}

/** The month of the booking: the days taken, and the day asked for, whose colour changes as the request goes on. */
function Month({ asked, booked }: { asked: boolean; booked: boolean }): ReactElement {
  return (
    <Box aria-hidden sx={{ display: 'none', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, mt: 2, textAlign: 'center', [roomy]: { display: 'grid' } }}>
      {calendarWeeks(month).flat().map((date, index) => (
        <Box key={index} sx={{
          display: 'grid', placeItems: 'center', height: 28, borderRadius: 1, typography: 'caption',
          transition: 'background-color 300ms, color 300ms', visibility: date ? 'inherit' : 'hidden',
          ...(taken.includes(date) && { bgcolor: 'background.raised', color: 'text.secondary', textDecoration: 'line-through' }),
          ...(date === day && asked && { bgcolor: 'warning.soft', color: 'warning.dark', fontWeight: 700 }),
          ...(date === day && booked && { bgcolor: 'primary.main', color: 'primary.contrastText' }),
        }}>
          {date && Number(date.slice(8))}
        </Box>
      ))}
    </Box>
  )
}
