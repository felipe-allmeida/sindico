import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Column } from '../../../components/design-system/column/Column'
import { Row as LayoutRow } from '../../../components/design-system/row/Row'
import type { DesignPlace } from '../../../components/features/design/design'
import { Piece } from '../../../components/features/design/Piece'

/** The value a colour has now, which changes with the theme. */
function colourValue(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--mui-palette-${name.replaceAll('.', '-')}`).trim()
}

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'foundations', order: 10, wide: true }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const colours = [
    [t('Surfaces'), ['background.default', 'background.paper', 'divider', 'rail.main', 'rail.glow']],
    [t('Text'), ['text.primary', 'text.secondary']],
    [t('Accent'), ['primary.main', 'primary.soft']],
    [t('Right'), ['success.main', 'success.soft']],
    [t('Attention'), ['warning.main', 'warning.dark', 'warning.soft']],
    [t('Failure'), ['error.main', 'error.soft']],
    [t('WhatsApp'), ['whatsapp.main', 'whatsapp.contrastText']],
    [t('Drawings of the public pages'), ['accent.blue.main', 'accent.orange.main', 'accent.cyan.main', 'accent.violet.main', 'accent.black.main']],
    [t('Mist of the public pages'), ['accent.blue.glow', 'accent.orange.glow', 'accent.cyan.glow', 'accent.violet.glow', 'accent.black.glow']],
  ] as const
  return (
    <Piece names={t('Colours')} use={t('Colours have names and change by themselves in the dark theme. Green is right, yellow is attention, red is failure. The accent is never a status.')}>
      <LayoutRow columnSpacing={3} rowSpacing={2.5}>
        {colours.map(([family, names]) => (
          <Column key={family} sm={6} xl={4}>
            <Stack spacing={1}>
              <Typography component="b" variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>{family}</Typography>
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', overflow: 'hidden', borderRadius: 1.5, border: 1, borderColor: 'divider' }}>
                {names.map((name) => <Box component="li" key={name} sx={{ height: 56, flex: 1, bgcolor: name }} />)}
              </Box>
              <Stack component="ul" spacing={0.25} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {names.map((name) => (
                  <Box component="li" key={name} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, typography: 'caption' }}>
                    <code>{name}</code>
                    <Box component="code" sx={{ color: 'text.secondary' }}>{colourValue(name)}</Box>
                  </Box>
                ))}
              </Stack>
            </Stack>
          </Column>
        ))}
      </LayoutRow>
    </Piece>
  )
}
