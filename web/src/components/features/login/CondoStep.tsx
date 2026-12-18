import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { api, errorMessage } from '../../../api/client'
import type { Session } from '../../../api/types'
import { roleLabel } from '../../../lib/labels'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Icon } from '../../design-system/icon/Icon'
import { stepSx, useEnter, type CondoChoice } from './login'

type CondoStepProps = {
  choice: CondoChoice
  onBack: () => void
  /** The words of the way back; by default, to use another e-mail. */
  backLabel?: string
}

/** The last step for a person of more than one building: which one to open now. The menu of the panel goes to the others later. */
export function CondoStep({ choice: { proof, condos }, onBack, backLabel }: CondoStepProps): ReactElement {
  const { t } = useTranslation()
  const enter = useEnter()
  const [failure, setFailure] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function open(condoId: string) {
    setFailure(null)
    setSending(true)
    try {
      enter(await api<Session>(proof.path, { method: 'POST', body: { ...proof.body, condoId } }))
    } catch (e) {
      setFailure(errorMessage(e))
      setSending(false)
    }
  }

  return (
    <Box sx={stepSx}>
      <Typography sx={{ color: 'text.secondary' }}>{t('Which condo do you want to open?')}</Typography>
      <Box sx={{ display: 'grid', gap: 1 }}>
        {condos.map(({ id, name, role }) => (
          <ButtonBase key={id} disabled={sending} onClick={() => open(id)} sx={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, width: '100%', minHeight: 56, px: 1.5, py: 1, textAlign: 'left',
            border: 1, borderColor: 'divider', borderRadius: 1.5, '&:hover': { bgcolor: 'primary.soft' },
          }}>
            <Box component="span" sx={{ minWidth: 0 }}>
              <Typography component="b" sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{name}</Typography>
              <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{roleLabel(role)}</Typography>
            </Box>
            <Icon name="Chevron" size={20} />
          </ButtonBase>
        ))}
      </Box>
      {failure && <ErrorNote>{failure}</ErrorNote>}
      <MuiLink component="button" type="button" sx={{ typography: 'body2', textUnderlineOffset: 4, alignSelf: 'flex-start' }} onClick={onBack}>{backLabel ?? t('Use another e-mail')}</MuiLink>
    </Box>
  )
}
