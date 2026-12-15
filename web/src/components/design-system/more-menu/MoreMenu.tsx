import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import { useId, useState, type ReactElement } from 'react'
import { Icon } from '../icon/Icon'

export type MoreMenuItem = {
  label: string
  onClick: () => void
}

export type MoreMenuProps = {
  /** What the button says to a screen reader, such as "More actions". */
  label: string
  items: MoreMenuItem[]
}

/**
 * The actions of an item that are not used every time, behind a button with three dots in the corner. An action that
 * is not taken back still asks with Confirm, in the screen, after it is picked here.
 */
export function MoreMenu({ label, items }: MoreMenuProps): ReactElement {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const id = useId()

  return (
    <>
      <IconButton aria-label={label} aria-haspopup="menu" aria-expanded={anchor !== null} aria-controls={anchor ? id : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ width: { xs: 44, md: 32 }, height: { xs: 44, md: 32 }, borderRadius: 1, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}>
        <Icon name="More" size={20} />
      </IconButton>
      <Menu id={id} anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { minWidth: 200, mt: 0.5, borderRadius: 1.5, border: 1, borderColor: 'divider' } } }}>
        {items.map((item) => (
          <MenuItem key={item.label} onClick={() => { setAnchor(null); item.onClick() }} sx={{ minHeight: 44, typography: 'body2' }}>{item.label}</MenuItem>
        ))}
      </Menu>
    </>
  )
}
