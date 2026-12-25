import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Divider from '@mui/material/Divider'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import MenuList from '@mui/material/MenuList'
import Paper from '@mui/material/Paper'
import Popper from '@mui/material/Popper'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { Fragment, useId, useRef, useState, type KeyboardEvent, type ReactElement } from 'react'
import { visuallyHidden } from '../../../theme/theme'
import { BottomSheet } from '../bottom-sheet/BottomSheet'
import { Icon, type IconName } from '../icon/Icon'

/** A filter that is on or off, marked right in the menu. */
export type FilterMenuToggle = {
  kind: 'toggle'
  id: string
  label: string
  icon?: IconName
  checked: boolean
  onChange: (checked: boolean) => void
}

/** A filter with choices of its own, which open beside the menu on a wide screen and in place on a phone. */
export type FilterMenuChoice = {
  kind: 'choice'
  id: string
  label: string
  icon?: IconName
  options: { value: string; label: string }[]
  /** The choices picked; at most one unless `multiple`. */
  value: string[]
  /** Lets more than one choice be picked. */
  multiple?: boolean
  /** Keeps one choice always picked, as an order has to be. */
  required?: boolean
  /** Draws a line above it, to set what orders the list apart from what narrows it. */
  separated?: boolean
  onChange: (value: string[]) => void
}

export type FilterMenuProps = {
  /** The name of the button, of the menu and of the sheet, such as "Filters". */
  label: string
  /** How many filters are on, shown on the button; zero shows none. */
  active: number
  items: (FilterMenuToggle | FilterMenuChoice)[]
  /** The name of the last line, which turns every filter off, such as "Clear filters". */
  clearLabel: string
  onClear: () => void
}

const line = { minHeight: 44, gap: 1.25, typography: 'body2' } as const

/** The square that says a line is marked, drawn beside its name; the role of the line says the same to a screen reader. */
function Mark({ checked, round = false }: { checked: boolean; round?: boolean }): ReactElement {
  return (
    <Box component="span" aria-hidden sx={{
      ml: 'auto', flex: 'none', width: 18, height: 18, display: 'grid', placeItems: 'center', borderRadius: round ? 999 : 0.75,
      border: 1, borderColor: checked ? 'primary.main' : 'text.secondary', bgcolor: checked ? 'primary.main' : 'transparent', color: 'primary.contrastText',
    }}>
      {checked && <Icon name="Check" size={14} />}
    </Box>
  )
}

function next(item: FilterMenuChoice, value: string): string[] {
  const on = item.value.includes(value)
  if (item.multiple) return on ? item.value.filter((v) => v !== value) : [...item.value, value]
  return on && !item.required ? [] : [value]
}

/**
 * The filters of a list in a menu, behind a button beside the search that shows how many are on. A filter that is on
 * or off is marked right there; one with choices opens them beside the menu, on hover, on a click or with the arrow
 * keys. Each change takes effect at once and the menu stays open. On a phone the menu comes up from below and the
 * choices open in place.
 * @remarks For a narrow list, where a row of fields does not fit. A list with room for the fields uses `Filters`.
 */
export function FilterMenu({ label, active, items, clearLabel, onClear }: FilterMenuProps): ReactElement {
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true })
  const id = useId()
  const button = useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const [sub, setSub] = useState<{ id: string; anchor: HTMLElement | null; focus: boolean } | null>(null)
  const close = () => { setOpen(false); setSub(null) }
  const choice = items.find((item): item is FilterMenuChoice => item.kind === 'choice' && item.id === sub?.id)

  const trigger = (
    <ButtonBase ref={button} aria-haspopup={phone ? 'dialog' : 'menu'} aria-expanded={open} aria-controls={open && !phone ? id : undefined}
      onClick={() => setOpen(true)} sx={{
        position: 'relative', flex: 'none', width: { xs: 44, md: 40 }, height: { xs: 44, md: 40 }, borderRadius: 1, border: 1,
        borderColor: active > 0 || open ? 'primary.main' : 'divider', bgcolor: 'background.paper', color: active > 0 ? 'primary.main' : 'text.primary',
      }}>
      <Icon name="Filter" size={22} />
      <Box component="span" sx={visuallyHidden}>{label}</Box>
      {active > 0 && (
        <Box component="span" sx={{
          position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, px: 0.5, borderRadius: 999, display: 'grid', placeItems: 'center',
          typography: 'caption', fontWeight: 700, lineHeight: 1, bgcolor: 'primary.main', color: 'primary.contrastText',
        }}>{active}</Box>
      )}
    </ButtonBase>
  )

  if (phone) return (
    <>
      {trigger}
      <BottomSheet open={open} onClose={close} label={label} title={label}>
        <Box sx={{ display: 'grid' }}>
          {items.map((item) => item.kind === 'toggle' ? (
            <ButtonBase key={item.id} role="checkbox" aria-checked={item.checked} onClick={() => item.onChange(!item.checked)}
              sx={{ ...line, px: 1, justifyContent: 'flex-start', textAlign: 'left', borderRadius: 1 }}>
              {item.icon && <Icon name={item.icon} size={18} />}{item.label}<Mark checked={item.checked} />
            </ButtonBase>
          ) : (
            <Fragment key={item.id}>
              {item.separated && <Divider sx={{ my: 1 }} />}
              <ButtonBase aria-expanded={sub?.id === item.id} onClick={() => setSub(sub?.id === item.id ? null : { id: item.id, anchor: null, focus: false })}
                sx={{ ...line, px: 1, justifyContent: 'flex-start', textAlign: 'left', borderRadius: 1 }}>
                {item.icon && <Icon name={item.icon} size={18} />}{item.label}
                <Box component="span" sx={{ ml: 'auto', display: 'flex', color: 'text.secondary', transform: sub?.id === item.id ? 'rotate(90deg)' : undefined }}><Icon name="Chevron" size={18} /></Box>
              </ButtonBase>
              {sub?.id === item.id && (
                <Box role="group" aria-label={item.label} sx={{ display: 'grid', pl: 3.5 }}>
                  {item.options.map((option) => (
                    <ButtonBase key={option.value} role={item.multiple ? 'checkbox' : 'radio'} aria-checked={item.value.includes(option.value)}
                      onClick={() => item.onChange(next(item, option.value))}
                      sx={{ ...line, px: 1, justifyContent: 'flex-start', textAlign: 'left', borderRadius: 1 }}>
                      {option.label}<Mark checked={item.value.includes(option.value)} round={!item.multiple} />
                    </ButtonBase>
                  ))}
                </Box>
              )}
            </Fragment>
          ))}
          <Divider sx={{ my: 1 }} />
          {/* It stays reachable while it has nothing to clear, so the focus is not lost when the last filter goes. */}
          <ButtonBase aria-disabled={active === 0} onClick={() => { if (active > 0) onClear() }}
            sx={{ ...line, px: 1, justifyContent: 'flex-start', borderRadius: 1, color: active === 0 ? 'text.disabled' : 'primary.main', fontWeight: 600 }}>
            {clearLabel}
          </ButtonBase>
        </Box>
      </BottomSheet>
    </>
  )

  const openSub = (itemId: string, anchor: HTMLElement, focus: boolean) => setSub({ id: itemId, anchor, focus })
  const backToMenu = () => { sub?.anchor?.focus(); setSub(null) }

  return (
    <>
      {trigger}
      <Menu id={id} anchorEl={button.current} open={open} onClose={close} disableEnforceFocus
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }} transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { minWidth: 224, mt: 0.5, borderRadius: 1.5, border: 1, borderColor: 'divider' } }, list: { 'aria-label': label } }}>
        {items.flatMap((item) => item.kind === 'toggle' ? [
          <MenuItem key={item.id} role="menuitemcheckbox" aria-checked={item.checked} onMouseEnter={() => setSub(null)}
            onClick={() => item.onChange(!item.checked)} sx={line}>
            {item.icon && <Icon name={item.icon} size={18} />}{item.label}<Mark checked={item.checked} />
          </MenuItem>,
        ] : [
          ...(item.separated ? [<Divider key={`${item.id}-line`} component="li" />] : []),
          <MenuItem key={item.id} aria-haspopup="menu" aria-expanded={sub?.id === item.id} selected={sub?.id === item.id}
            onMouseEnter={(event) => { if (sub?.id !== item.id) openSub(item.id, event.currentTarget, false) }}
            onClick={(event) => openSub(item.id, event.currentTarget, true)}
            onKeyDown={(event: KeyboardEvent<HTMLLIElement>) => { if (event.key === 'ArrowRight') { event.preventDefault(); openSub(item.id, event.currentTarget, true) } }}
            sx={line}>
            {item.icon && <Icon name={item.icon} size={18} />}{item.label}
            <Box component="span" sx={{ ml: 'auto', display: 'flex', color: 'text.secondary' }}><Icon name="Chevron" size={18} /></Box>
          </MenuItem>,
        ])}
        <Divider component="li" />
        <MenuItem disabled={active === 0} onMouseEnter={() => setSub(null)} onClick={onClear} sx={line}>{clearLabel}</MenuItem>
      </Menu>
      {/* The choices open beside the line without a veil of their own, so the pointer still reaches the other lines and the menu is still read. */}
      {choice && sub?.anchor && (
        <Popper open anchorEl={sub.anchor} placement="right-start" sx={{ zIndex: 'modal' }}>
          <Paper elevation={0} sx={{ minWidth: 200, ml: 0.5, borderRadius: 1.5, border: 1, borderColor: 'divider' }}>
            <MenuList key={`${choice.id}-${sub.focus}`} aria-label={choice.label} autoFocusItem={sub.focus}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft' || event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); backToMenu() }
                if (event.key === 'Tab') { event.preventDefault(); backToMenu() }
              }}>
              {choice.options.map((option) => (
                <MenuItem key={option.value} role={choice.multiple ? 'menuitemcheckbox' : 'menuitemradio'} aria-checked={choice.value.includes(option.value)}
                  onClick={() => choice.onChange(next(choice, option.value))} sx={line}>
                  {option.label}<Mark checked={choice.value.includes(option.value)} round={!choice.multiple} />
                </MenuItem>
              ))}
            </MenuList>
          </Paper>
        </Popper>
      )}
    </>
  )
}

export type FilterTagsProps = {
  /** What the tags are, said to a screen reader, such as "Filters on". */
  label: string
  tags: { id: string; label: string; onRemove: () => void }[]
  /** What a tag says to a screen reader, given the name of its filter, such as "Remove the filter Urgent". */
  removeLabel: (name: string) => string
  /** The name of the link that turns every filter off. */
  clearLabel: string
  onClear: () => void
}

/**
 * The filters that are on, each in a tag that one touch takes away, with a way to take all of them away at the end.
 * Nothing is drawn while no filter is on.
 */
export function FilterTags({ label, tags, removeLabel, clearLabel, onClear }: FilterTagsProps): ReactElement | null {
  if (tags.length === 0) return null
  return (
    <Box role="group" aria-label={label} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 0.75 }}>
      {tags.map((tag) => (
        <ButtonBase key={tag.id} aria-label={removeLabel(tag.label)} onClick={tag.onRemove} sx={{
          gap: 0.5, minHeight: { xs: 36, md: 28 }, pl: 1, pr: 0.75, borderRadius: 0.75, typography: 'caption', fontWeight: 600,
          bgcolor: 'primary.soft', color: 'primary.main', '&:hover': { color: 'text.primary' },
        }}>
          {tag.label}<Icon name="Close" size={14} />
        </ButtonBase>
      ))}
      <ButtonBase onClick={onClear} sx={{ minHeight: { xs: 36, md: 28 }, px: 0.75, borderRadius: 0.75, typography: 'caption', fontWeight: 600, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}>
        {clearLabel}
      </ButtonBase>
    </Box>
  )
}
