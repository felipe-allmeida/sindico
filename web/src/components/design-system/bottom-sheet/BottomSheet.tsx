import Box from '@mui/material/Box'
import Drawer from '@mui/material/Drawer'
import Typography from '@mui/material/Typography'
import { useId, type ReactElement, type ReactNode } from 'react'

export type BottomSheetProps = {
  open: boolean
  /** Called on a tap outside the sheet and on Escape. */
  onClose: () => void
  /** What the sheet is, said to a screen reader. With a title, the title says it. */
  label: string
  /** The name drawn at the top of the sheet. */
  title?: string
  /** The surface: paper for the content of a screen, rail for the menu. */
  tone?: 'paper' | 'rail'
  /** What stays at the foot while the content scrolls, such as the button that shows the results. */
  action?: ReactNode
  children: ReactNode
}

const tones = {
  paper: { bgcolor: 'background.paper', color: 'text.primary', grip: 'divider' },
  rail: { bgcolor: 'rail.main', color: 'rail.contrastText', grip: 'rail.line' },
} as const

/**
 * A sheet that comes up from the bottom of a phone, over the screen: the filters of a list, the choices of a period, the
 * whole menu. It closes on a tap outside it or on Escape, and the focus goes back to what opened it.
 */
export function BottomSheet({ open, onClose, label, title, tone = 'paper', action, children }: BottomSheetProps): ReactElement {
  const titleId = useId()
  const { grip, ...surface } = tones[tone]
  return (
    <Drawer anchor="bottom" open={open} onClose={onClose} elevation={0} slotProps={{
      paper: {
        role: 'dialog', 'aria-modal': true, ...(title ? { 'aria-labelledby': titleId } : { 'aria-label': label }),
        sx: { ...surface, backgroundImage: 'none', display: 'flex', flexDirection: 'column', borderTopLeftRadius: 2, borderTopRightRadius: 2, maxHeight: '88dvh', pt: 1 },
      },
    }}>
      <Box aria-hidden sx={{ width: 44, height: 5, borderRadius: 999, bgcolor: grip, mx: 'auto', mb: 1, flex: 'none' }} />
      {title && <Typography id={titleId} variant="title" component="h2" sx={{ px: 2, pb: 1, flex: 'none' }}>{title}</Typography>}
      <Box sx={{ overflowY: 'auto', minHeight: 0, px: 1.5, pb: action ? 1.5 : 'calc(20px + env(safe-area-inset-bottom, 0px))' }}>{children}</Box>
      {action && (
        <Box sx={{ flex: 'none', display: 'grid', px: 1.5, pt: 1.5, pb: 'calc(16px + env(safe-area-inset-bottom, 0px))', borderTop: 1, borderColor: grip }}>{action}</Box>
      )}
    </Drawer>
  )
}
