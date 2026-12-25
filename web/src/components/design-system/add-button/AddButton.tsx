import MuiButton from '@mui/material/Button'
import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'
import { noPrint, visuallyHidden } from '../../../theme/theme'
import { Icon } from '../icon/Icon'

/** The attribute that marks the button on the page, so the frame of the panel leaves room for it under the last item of a list. */
export const addButtonMark = 'data-add-button'

export type AddButtonProps = {
  /** What it creates, in full, such as "Add deadline": the text of the button on a wide screen and its name for a screen reader on a phone. */
  label: string
  /** True while a form or an item is open: the round button leaves the phone, and the wide screen keeps its button. */
  hiddenOnPhone?: boolean
} & ({ onClick: () => void; to?: never } | { to: string; onClick?: never })

/**
 * The action that creates something on a screen. On a wide screen it is the button with its text; on a phone it is a round
 * "+" in the lower right corner, above the bar of the menu.
 * @remarks One for each screen, and only when the screen creates something. The bar of the menu on a phone is 68px high, and
 * the button floats 16px above it.
 */
export function AddButton({ label, hiddenOnPhone = false, to, onClick }: AddButtonProps): ReactElement {
  const link = to !== undefined ? { component: RouterLink, to } : { onClick }
  return (
    <MuiButton {...link} variant="contained" {...{ [addButtonMark]: hiddenOnPhone ? 'hidden' : 'shown' }} sx={(theme) => ({
      [theme.breakpoints.down('md')]: {
        display: hiddenOnPhone ? 'none' : 'grid', placeItems: 'center', position: 'fixed', zIndex: 15,
        right: 13, bottom: 'calc(81px + env(safe-area-inset-bottom, 0px))', width: 62, height: 62, minWidth: 0, p: 0, borderRadius: '50%',
        // A ring in the colour of the page sets the button apart from what passes under it, in place of a shadow.
        border: 3, borderColor: 'background.default',
        ...noPrint,
      },
    })}>
      <Box component="span" sx={{ display: { xs: 'grid', md: 'none' } }}><Icon name="Add" size={28} /></Box>
      <Box component="span" sx={(theme) => ({ [theme.breakpoints.down('md')]: visuallyHidden })}>{label}</Box>
    </MuiButton>
  )
}
