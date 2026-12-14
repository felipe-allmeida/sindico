import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCheckRoster, useReadRoster, useSaveRoster } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Roster, type RosterEntry, type RosterOutcome } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { toEntry } from '../../lib/roster'
import { Saved } from '../../components/features/import/Saved'
import { ChooseFile } from '../../components/features/import/ChooseFile'
import { Preview } from '../../components/features/import/Preview'

/** The screen read from top to bottom, no wider than a line is comfortable to read. */
const readingSx = { maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 2.5 } as const

/**
 * Brings the units and the people of a building from a spreadsheet or a PDF: the file is read, the team looks at
 * what was understood, corrects what is wrong, and only then the list is saved.
 */
export function ImportPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const read = useReadRoster()
  const check = useCheckRoster()
  const save = useSaveRoster()
  const [roster, setRoster] = useState<Roster | null>(null)
  const [outcome, setOutcome] = useState<RosterOutcome | null>(null)

  if (!me.can(Permission.UnitsWrite) || !me.can(Permission.MembersManage)) {
    return (
      <Box sx={readingSx}>
        <DetailHeader back="/units" backLabel={t('Units')} title={t('Import units and people')} />
        <EmptyState>{t('Only the management team imports units and people.')}</EmptyState>
      </Box>
    )
  }

  /** Sends the lines to be checked again and shows the answer; on failure the list stays as it was. */
  async function recheck(lines: RosterEntry[]) {
    const checked = await check.mutateAsync(lines).catch(() => null)
    if (checked && roster) setRoster({ source: roster.source, lines: checked.lines })
    return checked !== null
  }

  function startOver() {
    setRoster(null)
    setOutcome(null)
    for (const call of [read, check, save]) call.reset()
  }

  return (
    <Box sx={readingSx}>
      <DetailHeader back="/units" backLabel={t('Units')} title={t('Import units and people')}>
        <Typography sx={{ color: 'text.secondary' }}>{t('Send the list of the building. You check what was understood before anything is saved.')}</Typography>
      </DetailHeader>

      {outcome && <Saved outcome={outcome} onAgain={startOver} />}

      {!outcome && !roster && (
        <ChooseFile pending={read.isPending} error={read.isError ? errorMessage(read.error) : null}
          onRead={async (file, part) => {
            const result = await read.mutateAsync({ file, part }).catch(() => null)
            if (result) setRoster(result)
          }} />
      )}

      {!outcome && roster && (
        <Preview roster={roster} checking={check.isPending} saving={save.isPending}
          error={check.isError ? errorMessage(check.error) : save.isError ? errorMessage(save.error) : null}
          onChange={recheck} onDiscard={startOver}
          onSave={async () => {
            const result = await save.mutateAsync(roster.lines.map(toEntry)).catch(() => null)
            if (result) setOutcome(result)
          }} />
      )}
    </Box>
  )
}
