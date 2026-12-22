import Box from '@mui/material/Box'
import { keyframes, ThemeProvider } from '@mui/material/styles'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/design-system/card/Card'
import { Icon } from '../../components/design-system/icon/Icon'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Segmented } from '../../components/design-system/segmented/Segmented'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { theme } from '../../theme/theme'
import { panelBuildings, type PanelView } from '../content'

/** How long each screen of the panel stays before the next one, in milliseconds. */
export const panelTourStep = 4000

const visibilityThreshold = 0.25
const fadeIn = keyframes({ from: { opacity: 0, transform: 'translateY(6px)' }, to: { opacity: 1, transform: 'none' } })
const fill = keyframes({ from: { transform: 'scaleX(0)' }, to: { transform: 'scaleX(1)' } })

/**
 * The illustration of the panel: requests, conversations and deadlines, one after another once it comes into view,
 * and then those of the next building of the portfolio.
 * @remarks A click on a screen or a building stops the tour there; with reduced motion asked for, it never starts.
 */
export function PanelTour(): ReactElement {
  const { t } = useTranslation()
  const buildings = panelBuildings()
  const figure = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(0)
  const [current, setCurrent] = useState<PanelView['value']>('requests')
  const building = buildings[open]!
  const { views } = building
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const element = figure.current
    if (!element || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    if (typeof IntersectionObserver === 'undefined') {
      setPlaying(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry || entry.intersectionRatio < visibilityThreshold) return
      observer.disconnect()
      setPlaying(true)
    }, { threshold: visibilityThreshold })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      const index = views.findIndex(({ value }) => value === current)
      const next = views[index + 1]
      setCurrent((next ?? views[0]!).value)
      if (!next) setOpen((open + 1) % buildings.length)
    }, panelTourStep)
    return () => window.clearTimeout(timer)
  }, [playing, current, open, views, buildings.length])

  const view = views.find(({ value }) => value === current) ?? views[0]!
  return (
    // Hydrated on its own, so it brings the theme the page was drawn with.
    <ThemeProvider theme={theme} colorSchemeNode={null} storageManager={null} disableStyleSheetGeneration>
      <Box component="figure" ref={figure} sx={{
        m: 0, mx: 'auto', width: '100%', maxWidth: 760, border: 1, borderColor: 'divider',
        borderRadius: 2, overflow: 'hidden', bgcolor: 'primary.soft',
      }}>
        <Box sx={{
          display: 'flex', gap: 1, alignItems: 'center', bgcolor: 'background.raised', borderBottom: 1, borderColor: 'divider',
          px: { xs: 1.5, sm: 2.5 }, py: 2,
        }}>
          <Icon name="Building" size={24} />
          <Typography component="p" variant="heading" sx={{ flex: 1 }}>{building.name}</Typography>
          <Icon name="Switch" size={20} />
        </Box>
        <Box sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.5, bgcolor: 'background.paper' }}>
          <Segmented label={t('Buildings of the portfolio')} value={building.name}
            options={buildings.map(({ name }) => ({ value: name, label: name }))}
            onChange={(name) => { setPlaying(false); setOpen(buildings.findIndex((b) => b.name === name)) }} />
        </Box>
        <Box sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
          <Tabs value={current} variant="fullWidth" aria-label={t('Screens of the panel')}
            onChange={(_event, value: PanelView['value']) => { setPlaying(false); setCurrent(value) }}>
            {views.map(({ value, label }) => (
              <Tab key={value} value={value} label={label} id={`panel-tour-tab-${value}`} aria-controls="panel-tour-screen" />
            ))}
          </Tabs>
          <Box aria-hidden sx={{ height: 3, bgcolor: 'divider' }}>
            {playing && (
              <Box key={`${open}-${current}`} sx={{
                height: '100%', bgcolor: 'primary.main', transformOrigin: 'left',
                animation: `${fill} ${panelTourStep}ms linear both`,
              }} />
            )}
          </Box>
        </Box>
        <Box id="panel-tour-screen" role="tabpanel" aria-labelledby={`panel-tour-tab-${view.value}`}
          sx={{ p: { xs: 1.5, sm: 2.5 }, minHeight: 300 }}>
          <Box key={`${open}-${view.value}`} sx={{ '@media (prefers-reduced-motion: no-preference)': { animation: `${fadeIn} 400ms ease-out both` } }}>
            <Card>
              <List dividers>
                {view.rows.map((row) => (
                  <ListItem key={row.name}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: 1, rowGap: 0.5, flexWrap: 'wrap' }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.name}</Typography>
                        <Typography variant="caption" component="p" color="text.secondary">{row.detail}</Typography>
                      </Box>
                      <StatusTag tone={row.tone}>{row.status}</StatusTag>
                    </Box>
                  </ListItem>
                ))}
              </List>
            </Card>
          </Box>
        </Box>
        <Typography component="figcaption" variant="caption" color="text.primary" sx={{ textAlign: 'center', px: 1.5, pb: 1.5 }}>
          {t('Illustration of the panel with made-up data.')}
        </Typography>
      </Box>
    </ThemeProvider>
  )
}
