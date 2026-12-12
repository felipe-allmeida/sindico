import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from '../../lib/cx'
import { setTheme, themes, useTheme, type Theme } from '../../lib/theme'
import { Select } from '../base/Select'

export type ThemePickerProps = { className?: string }

/** The choice between the look of the system, light and dark. It applies at once and stays on this device. */
export function ThemePicker({ className }: ThemePickerProps): ReactElement {
  const { t } = useTranslation()
  const theme = useTheme()
  const label: Record<Theme, string> = { system: t('System'), light: t('Light'), dark: t('Dark') }
  return (
    <Select aria-label={t('Theme')} value={theme} onChange={(e) => setTheme(e.target.value as Theme)} className={cx('w-auto', className)}>
      {themes.map((option) => <option key={option} value={option}>{label[option]}</option>)}
    </Select>
  )
}
