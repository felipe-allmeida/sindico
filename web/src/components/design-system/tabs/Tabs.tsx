import Tab from '@mui/material/Tab'
import MuiTabs from '@mui/material/Tabs'
import { useId, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

type TabItem = {
  value: string
  label: string
  content: ReactNode
  disabled?: boolean
}

export type TabsProps = {
  label: string
  items: readonly TabItem[]
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
}

export function Tabs({ label, items, value, defaultValue, onChange }: TabsProps): ReactElement | null {
  const id = useId()
  const [internalValue, setInternalValue] = useState(defaultValue)
  if (items.length === 0) return null

  const requestedValue = value ?? internalValue
  const selectedItem = items.find((item) => !item.disabled && item.value === requestedValue)
    ?? items.find((item) => !item.disabled)
  const tabs = items.map((item, index) => ({ ...item, tabId: `${id}-tab-${index}`, panelId: `${id}-panel-${index}` }))

  return (
    <>
      <MuiTabs
        aria-label={label}
        value={selectedItem?.value ?? false}
        variant="scrollable"
        onChange={(_event, nextValue: string) => {
          if (value === undefined) setInternalValue(nextValue)
          onChange?.(nextValue)
        }}
      >
        {tabs.map((tab) => (
          <Tab
            key={tab.value}
            value={tab.value}
            label={tab.label}
            id={tab.tabId}
            aria-controls={tab.panelId}
            disabled={tab.disabled}
          />
        ))}
      </MuiTabs>
      {tabs.map((tab) => (
        <div
          key={tab.value}
          role="tabpanel"
          id={tab.panelId}
          aria-labelledby={tab.tabId}
          hidden={tab.value !== selectedItem?.value}
          tabIndex={0}
        >
          {tab.content}
        </div>
      ))}
    </>
  )
}
