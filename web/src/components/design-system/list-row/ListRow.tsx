import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { useId, useState, type ReactElement, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { Icon, type IconName } from '../icon/Icon'

/** A day at the start of a row, such as 17 over "dez". */
export type ListRowDate = { day: string; month: string }

export type ListRowProps = {
  title: string
  /** A line over the title, such as the question the title answers in the summary of the month. */
  overline?: string
  /** What it is and how it stands, under the title. */
  detail?: string
  /** The part of the detail in red, for what is urgent or overdue. */
  alert?: string
  /** What opens the row: an icon of the site, by name, or a date. */
  start?: IconName | ListRowDate
  /** Lets the title run to a second line instead of being cut. */
  wrap?: boolean
  /** A few words at the end of the line of the detail, such as when it happened. With it, a long detail is cut in one line. */
  meta?: string
  /** Marks the row of the item open beside the list. */
  current?: boolean
} & (
  | { /** The address the row opens. */ to: string; children?: never; defaultOpen?: never }
  | { to?: never; /** What the row opens right below itself, in the list. */ children: ReactNode; defaultOpen?: boolean }
)

/** The whole row is one place to touch, never lower than a finger needs. */
const touch = {
  width: '100%', minHeight: 54, px: 1, py: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1.5,
  borderRadius: 1, typography: 'body1', color: 'text.primary', textAlign: 'left', textDecoration: 'none',
  '&:hover, &[aria-current="true"]': { bgcolor: 'primary.soft' },
} as const

/**
 * A line of a list that opens something: another screen, or what it holds, right below it. It is an item of a `List`
 * with dividers, with the same arrow at the end in every list; the arrow turns down while the row is open. Beside the item
 * it opens, as in a list with the item at its side, the row of that item stays lit.
 */
export function ListRow({ title, overline, detail, alert, start, wrap = false, meta, current = false, to, children, defaultOpen = false }: ListRowProps): ReactElement {
  const [open, setOpen] = useState(defaultOpen)
  const panel = `list-row-${useId()}`

  const content = (
    <>
      {typeof start === 'string' && <Box component="span" sx={{ display: 'flex', flex: 'none', color: 'text.secondary' }}><Icon name={start} size={20} /></Box>}
      {typeof start === 'object' && (
        <Box component="span" sx={{ flex: 'none', minWidth: 36, textAlign: 'center' }}>
          <Typography component="span" variant="title" sx={{ display: 'block', fontWeight: 600, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums' }}>{start.day}</Typography>
          <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{start.month}</Typography>
        </Box>
      )}
      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
        {overline && <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{overline}</Typography>}
        <Typography component="span" noWrap={!wrap} sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{title}</Typography>
        {(detail || alert || meta) && (
          <Box component="span" sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5 }}>
            <Typography component="span" variant="caption" noWrap={!!meta} sx={{ display: 'block', flex: 1, minWidth: 0, color: 'text.secondary', overflowWrap: 'anywhere' }}>
              {detail}{detail && alert && ' · '}
              {/* The words say it is urgent or late; the colour only repeats them. */}
              {alert && <Box component="strong" sx={{ color: 'error.main', fontWeight: 600 }}>{alert}</Box>}
            </Typography>
            {meta && <Typography component="span" variant="caption" sx={{ flex: 'none', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{meta}</Typography>}
          </Box>
        )}
      </Box>
      <Box component="span" sx={{
        display: 'flex', flex: 'none', color: 'text.secondary', transform: open ? 'rotate(90deg)' : undefined,
        '@media (prefers-reduced-motion: no-preference)': { transition: 'transform 150ms' },
      }}>
        <Icon name="Chevron" size={18} />
      </Box>
    </>
  )

  return (
    <Box component="li" data-list-row sx={{ display: 'block', listStyle: 'none' }}>
      {/* The lit area passes the text a little on each side, so the text stays in line with what is around the list. */}
      <Box sx={{ mx: -1 }}>
        {to !== undefined
          ? <Box component={RouterLink} to={to} aria-current={current ? 'true' : undefined} sx={touch}>{content}</Box>
          : <ButtonBase type="button" aria-expanded={open} aria-controls={open ? panel : undefined} onClick={() => setOpen(!open)} sx={touch}>{content}</ButtonBase>}
      </Box>
      {to === undefined && open && <Box id={panel} role="region" aria-label={title} sx={{ pt: 0.5, pb: 1.5 }}>{children}</Box>}
    </Box>
  )
}
