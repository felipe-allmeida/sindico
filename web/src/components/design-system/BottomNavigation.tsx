import MuiBottomNavigation from '@mui/material/BottomNavigation'
import BottomNavigationAction from '@mui/material/BottomNavigationAction'
import type { ReactElement, ReactNode } from 'react'

type BottomNavigationItem = {
  value: string
  label: string
  icon?: ReactNode
  href?: string
  disabled?: boolean
}

export type BottomNavigationProps = {
  label: string
  items: readonly BottomNavigationItem[]
  value: string
  onChange?: (value: string) => void
}

export function BottomNavigation({ label, items, value, onChange }: BottomNavigationProps): ReactElement {
  return (
    <MuiBottomNavigation
      component="nav"
      aria-label={label}
      value={value}
      showLabels
      onChange={(_event, nextValue: string) => onChange?.(nextValue)}
    >
      {items.map((item) => {
        const isLink = item.href !== undefined
        const isSelected = item.value === value
        return (
          <BottomNavigationAction
            key={item.value}
            component={isLink ? 'a' : 'button'}
            value={item.value}
            label={item.label}
            icon={item.icon}
            href={item.href}
            disabled={item.disabled}
            aria-label={item.label}
            aria-current={isLink && isSelected ? 'page' : undefined}
            aria-pressed={isLink ? undefined : isSelected}
          />
        )
      })}
    </MuiBottomNavigation>
  )
}
