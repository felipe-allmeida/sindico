import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import { useId, useRef, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { AddButton } from '../add-button/AddButton'
import { BottomSheet } from '../bottom-sheet/BottomSheet'
import { Icon, type IconName } from '../icon/Icon'

export type AddMenuItem = {
  label: string
  /** One line on what the way does, under its name. */
  detail?: string
  icon?: IconName
  to: string
}

export type AddMenuProps = {
  /** What it creates, in full, such as "Add units": the text of the button and the title of the sheet. */
  label: string
  items: AddMenuItem[]
  /** True while a form or an item is open: the round button leaves the phone, and the wide screen keeps its button. */
  hiddenOnPhone?: boolean
}

/** One way of the menu: its icon, its name and the line that explains it. */
function Way({ item }: { item: AddMenuItem }): ReactElement {
  return (
    <Box component="span" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, minWidth: 0, textAlign: 'left' }}>
      {item.icon && <Box component="span" sx={{ display: 'grid', color: 'primary.main', pt: 0.25 }}><Icon name={item.icon} size={22} /></Box>}
      <Box component="span" sx={{ minWidth: 0 }}>
        <Box component="b" sx={{ display: 'block', typography: 'body1', fontWeight: 600 }}>{item.label}</Box>
        {item.detail && <Box component="span" sx={{ display: 'block', typography: 'body2', color: 'text.secondary', whiteSpace: 'normal' }}>{item.detail}</Box>}
      </Box>
    </Box>
  )
}

/**
 * The action that creates something when there is more than one way to do it: one AddButton that opens the ways, each
 * with a line on what it does.
 * @remarks On a wide screen the ways open in a menu under the button; on a phone, in a sheet from below. Each way leads
 * to its own screen. With a single way, use AddButton.
 */
export function AddMenu({ label, items, hiddenOnPhone = false }: AddMenuProps): ReactElement {
  const wide = useMediaQuery(useTheme().breakpoints.up('md'), { noSsr: true })
  const navigate = useNavigate()
  const anchor = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)
  const id = useId()

  function go(to: string) {
    setOpen(false)
    void navigate(to)
  }

  return (
    <>
      <Box component="span" ref={anchor} sx={{ display: 'inline-flex' }}>
        <AddButton label={label} hiddenOnPhone={hiddenOnPhone} onClick={() => setOpen(true)} />
      </Box>
      {wide ? (
        <Menu id={id} anchorEl={anchor.current} open={open} onClose={() => setOpen(false)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{ paper: { sx: { width: 360, mt: 0.5, borderRadius: 1.5, border: 1, borderColor: 'divider' } }, list: { 'aria-label': label } }}>
          {items.map((item) => (
            <MenuItem key={item.to} onClick={() => go(item.to)} sx={{ py: 1.25 }}><Way item={item} /></MenuItem>
          ))}
        </Menu>
      ) : (
        <BottomSheet open={open} onClose={() => setOpen(false)} label={label} title={label}>
          <Box sx={{ display: 'grid', gap: 0.5 }}>
            {items.map((item) => (
              <ButtonBase key={item.to} onClick={() => go(item.to)} sx={{ justifyContent: 'flex-start', minHeight: 56, px: 1, py: 1.25, borderRadius: 1 }}>
                <Way item={item} />
              </ButtonBase>
            ))}
          </Box>
        </BottomSheet>
      )}
    </>
  )
}
