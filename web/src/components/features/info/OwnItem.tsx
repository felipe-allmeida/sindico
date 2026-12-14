import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import { useTranslation } from 'react-i18next'
import { useRemoveInfo } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { BuildingInfo } from '../../../api/types'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Confirm } from '../../design-system/confirm/Confirm'
import { OwnForm } from './OwnForm'
import { Shown } from './Shown'

type OwnItemProps = {
  item: BuildingInfo
}

/** An item the team created for this building, with the means to change and remove it. */
export function OwnItem({ item }: OwnItemProps): ReactElement {
  const { t } = useTranslation()
  const remove = useRemoveInfo()
  const [editing, setEditing] = useState(false)
  if (editing) return <OwnForm item={item} onClose={() => setEditing(false)} />

  return (
    <>
      <Shown title={item.title} text={item.text} />
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
      <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5 }}>
        <Link component="button" type="button" variant="body2" onClick={() => setEditing(true)} aria-label={t('Edit {{name}}', { name: item.title })}
          sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('Edit')}</Link>
        <Confirm as="link" label={t('Remove')} name={t('Remove {{title}}', { title: item.title })}
          question={t('The assistant will stop answering with it.')} yes={t('Yes, remove it')}
          pending={remove.isPending} onConfirm={() => remove.mutate(item.id)} />
      </Box>
    </>
  )
}
