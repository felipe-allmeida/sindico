import type { ReactElement, ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { AreaClosure } from '../../../api/types'
import { areaMessage, type AreaDraft } from '../../../lib/areas'
import { Card } from '../../design-system/card/Card'
import { muted } from '../areas/look'

type AreaPreviewProps = {
  draft: AreaDraft
  /** The cover of the area, which the assistant sends with the answer, when there is one. */
  cover?: ReactNode
  /** The closure that holds today, when the area is closed for a while. */
  closed?: AreaClosure | null
}

/** A balloon of the conversation: what the person writes on the right, what the assistant answers on the left. */
const balloon = { maxWidth: '92%', borderRadius: 1.5, px: 1.5, py: 1, overflowWrap: 'anywhere' } as const

/**
 * What a resident who asks about the area receives, drawn as the conversation and rewritten while the team types.
 * @remarks It follows what is on the form, saved or not. The assistant answers in its own words from the same facts.
 */
export function AreaPreview({ draft, cover, closed }: AreaPreviewProps): ReactElement {
  const { t } = useTranslation()
  const name = draft.name.trim() || t('New area')
  return (
    <Card title={t('What the resident receives')}>
      <Typography variant="body2" sx={muted}>{t('The assistant answers with what is here.')}</Typography>
      <Box role="group" aria-label={t('Example of the conversation')} sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1.5, bgcolor: 'background.default', p: 1.5 }}>
        <Typography variant="body2" sx={{ ...balloon, alignSelf: 'flex-end', bgcolor: 'success.soft' }}>{t('{{name}}, how does it work?', { name })}</Typography>
        {cover && <Box sx={{ width: 160, overflow: 'hidden', borderRadius: 1.5, border: 1, borderColor: 'divider' }}>{cover}</Box>}
        <Typography variant="body2" component="div" sx={{ ...balloon, alignSelf: 'flex-start', border: 1, borderColor: 'divider', bgcolor: 'background.paper', whiteSpace: 'pre-line' }}>
          <Box component="strong" sx={{ display: 'block' }}>{name}</Box>
          {areaMessage(draft, closed).join('\n')}
          {draft.mode === 'Team' && !closed && `\n\n${t('Want to book? Tell me the day.')}`}
        </Typography>
      </Box>
    </Card>
  )
}
