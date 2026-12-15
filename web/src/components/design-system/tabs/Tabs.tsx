import Box from '@mui/material/Box'
import Tab from '@mui/material/Tab'
import MuiTabs from '@mui/material/Tabs'
import { useId, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

/** How many things in a tab ask for something: red when one is late, yellow when one is only near. */
export type TabCount = {
  value: number
  tone: 'bad' | 'wait'
  /** The number in words, read instead of the number: "3 need attention". */
  label: string
}

type TabItem = {
  value: string
  label: string
  content: ReactNode
  disabled?: boolean
  /** Shown beside the name only when above zero. */
  count?: TabCount
}

/** The number beside the name of a tab, in the colour of its state; the tab reads it in words. */
function Count({ count }: { count: TabCount }): ReactElement {
  return (
    <Box component="span" aria-hidden data-tone={count.tone} sx={{
      ml: 0.75, px: 0.75, borderRadius: 999, typography: 'caption', fontWeight: 600, lineHeight: 1.6,
      bgcolor: count.tone === 'bad' ? 'error.soft' : 'warning.soft', color: count.tone === 'bad' ? 'error.main' : 'warning.dark',
    }}>{count.value}</Box>
  )
}

const counted = (item: TabItem): item is TabItem & { count: TabCount } => (item.count?.value ?? 0) > 0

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
            label={counted(tab) ? <span>{tab.label}<Count count={tab.count} /></span> : tab.label}
            aria-label={counted(tab) ? `${tab.label} (${tab.count.label})` : undefined}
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
