import MuiList from '@mui/material/List'
import type { ListProps as MuiListProps } from '@mui/material/List'
import type { ReactElement } from 'react'

export type ListProps = Pick<MuiListProps, 'children' | 'aria-label' | 'aria-labelledby'> & {
  ordered?: boolean
  /**
   * Items one under the other with a line between them and no space around the list, as the lists inside a card.
   * Each item is then a block, and its content lays itself out.
   */
  dividers?: boolean
  /** With dividers, lays the items side by side on a wide screen, each under its own line; on a phone they stay one under the other. */
  columns?: 2 | 3
}

/** The look of a list with dividers, set on its items. */
const divided = {
  '& > li': { display: 'block', px: 0, py: 1.5 },
  '& > li:first-of-type': { pt: 0 },
  '& > li:last-of-type': { pb: 0 },
  '& > li + li': { borderTop: 1, borderColor: 'divider' },
  // A ListRow is one place to touch from line to line, so it brings its own space.
  '& > li[data-list-row]': { py: 0 },
} as const

export function List({ ordered = false, dividers = false, columns, ...props }: ListProps): ReactElement {
  const sideBySide = columns && {
    display: { md: 'grid' }, gridTemplateColumns: { md: `repeat(${columns}, minmax(0, 1fr))` }, columnGap: { md: 3 },
    '& > li:first-of-type': { pt: 0, borderTop: { xs: 0, md: 1 }, borderTopColor: { xs: 'divider', md: 'divider' } },
  }
  return <MuiList {...props} component={ordered ? 'ol' : 'ul'} role="list" disablePadding={dividers} sx={dividers ? { ...divided, ...sideBySide } : undefined} />
}
