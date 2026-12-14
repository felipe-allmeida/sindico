import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Permission, type Contract } from '../../../api/types'
import { shownContract } from '../../../app/features'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { Loading } from '../../design-system/loading/Loading'
import { promises } from '../../../lib/report'
import { box } from './commitmentStyles'
import { ContractEditor } from './ContractEditor'

type PromisedProps = {
  contract: Contract | undefined
}

/** What was promised to the building; the manager changes the list of the contract here. */
export function Promised({ contract }: PromisedProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [editing, setEditing] = useState(false)
  const list = contract ? promises(shownContract(contract)) : []

  return (
    <Box sx={box}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
        <Typography sx={{ fontWeight: 600, color: 'text.secondary' }}>{t('What was promised')}</Typography>
        {me.can(Permission.ContractWrite) && contract && !editing && <Button variant="outlined" color="inherit" onClick={() => setEditing(true)}>{t('Change the contract')}</Button>}
      </Box>
      {!contract ? <Loading /> : editing ? <ContractEditor contract={contract} onClose={() => setEditing(false)} />
        : list.length === 0 ? <Typography sx={{ mt: 1, color: 'text.secondary' }}>{t('This contract has no commitments yet.')}</Typography> : (
          <Box component="ul" sx={{ mt: 1, mb: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 0.5, listStyleType: 'disc', typography: 'body1' }}>
            {list.map((p) => <li key={p.key}>{p.text}</li>)}
          </Box>
        )}
    </Box>
  )
}
