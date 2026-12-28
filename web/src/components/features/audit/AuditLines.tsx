import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import type { Theme } from '@mui/material/styles'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { DataTable } from '../../design-system/data-table/DataTable'
import { Icon } from '../../design-system/icon/Icon'
import { List } from '../../design-system/list/List'
import { byDay, dayHeading, dayOf, hourOf, type AuditLine } from './auditLine'

export type AuditLinesProps<T extends AuditLine> = {
  /** What the lines are, for a screen reader: "Changes in the building". */
  caption: string
  lines: readonly T[]
  /** The names of the columns after who: what was done, and what it shows of it. */
  did: string
  shows: string
  /** What the last column shows of a line: the values that changed, or the data seen. */
  render: (line: T) => ReactNode
}

/** What was done to what, the thing in bold. */
function Deed({ line }: { line: AuditLine }): ReactElement {
  return <>{line.phrase}{line.item && <> <Box component="b" sx={{ fontWeight: 600 }}>{line.item}</Box></>}</>
}

/** The arrow that opens the screen of a line; nothing for what can no longer be opened. */
function Open({ line }: { line: AuditLine }): ReactElement | null {
  const { t } = useTranslation()
  if (!line.to) return null
  return (
    <Button to={line.to} variant="text" color="inherit" aria-label={t('Open in {{screen}}', { screen: line.opens })}>
      <Icon name="Chevron" size={20} />
    </Button>
  )
}

/**
 * The lines of a page of the audit, divided by day. On a wide screen they are one table: the hour, who, what was done
 * and what it shows. On a phone each day is a list, with who and when under each line.
 */
export function AuditLines<T extends AuditLine>({ caption, lines, did, shows, render }: AuditLinesProps<T>): ReactElement {
  const { t } = useTranslation()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })

  if (wide) {
    return (
      <Card>
        <DataTable caption={caption} rows={lines} getRowId={(line) => line.id} group={(line) => dayHeading(dayOf(line.at))} columns={[
          { id: 'hour', header: t('Hour'), renderCell: (line) => <Box component="span" sx={{ whiteSpace: 'nowrap', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{hourOf(line.at)}</Box> },
          { id: 'who', header: t('Who'), rowHeader: true, renderCell: (line) => (
            <>
              <Box component="b" sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{line.who}</Box>
              {line.role && <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{line.role}</Typography>}
            </>
          ) },
          { id: 'did', header: did, renderCell: (line) => (
            <>
              <Box component="span" sx={{ display: 'block', overflowWrap: 'anywhere' }}><Deed line={line} /></Box>
              {line.under && <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{line.under}</Typography>}
            </>
          ) },
          { id: 'shows', header: shows, renderCell: render },
          { id: 'open', header: t('Open'), hideHeader: true, align: 'right', renderCell: (line) => <Open line={line} /> },
        ]} />
      </Card>
    )
  }

  return (
    <Stack sx={{ gap: 2.5 }}>
      {byDay(lines).map(({ day, lines: ofDay }) => (
        <Box key={day} component="section" aria-label={dayHeading(day)}>
          <Typography component="h2" variant="body2" sx={{ mb: 1, fontWeight: 600, color: 'text.secondary' }}>{dayHeading(day)}</Typography>
          <Card>
            <List dividers aria-label={`${caption}, ${dayHeading(day)}`}>
              {ofDay.map((line) => (
                <li key={line.id}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography component="p" sx={{ overflowWrap: 'anywhere' }}><Deed line={line} /></Typography>
                      <Typography component="div" variant="body2" sx={{ color: 'text.secondary' }}>{render(line)}</Typography>
                      <Typography component="p" variant="caption" sx={{ mt: 0.25, color: 'text.secondary' }}>
                        {[line.who, line.role.charAt(0).toLowerCase() + line.role.slice(1)].filter(Boolean).join(', ')}. {hourOf(line.at)}{line.under && ` · ${line.under}`}
                      </Typography>
                    </Box>
                    <Box sx={{ flex: 'none', mr: -1 }}><Open line={line} /></Box>
                  </Box>
                </li>
              ))}
            </List>
          </Card>
        </Box>
      ))}
    </Stack>
  )
}
