import { useColorScheme } from '@mui/material/styles'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Select } from '../base/Select'

type Mode = 'system' | 'light' | 'dark'
const modes: readonly Mode[] = ['system', 'light', 'dark']

export type ThemePickerProps = { sx?: SxProps<Theme> }

/** The choice between the look of the system, light and dark. It applies at once and stays on this device. */
export function ThemePicker({ sx }: ThemePickerProps): ReactElement {
  const { t } = useTranslation()
  const { mode, setMode } = useColorScheme()
  const label: Record<Mode, string> = { system: t('System'), light: t('Light'), dark: t('Dark') }
  return (
    <Select aria-label={t('Theme')} value={mode ?? 'system'} onChange={(e) => setMode(e.target.value as Mode)} sx={[{ width: 'auto' }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {modes.map((option) => <option key={option} value={option}>{label[option]}</option>)}
    </Select>
  )
}
