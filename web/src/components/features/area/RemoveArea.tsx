import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { CommonArea } from '../../../api/types'
import { Confirm } from '../../design-system/confirm/Confirm'

type RemoveAreaProps = {
  area: CommonArea
  /** How many bookings of the area still stand from today on. */
  bookings: number
  pending: boolean
  onRemove: () => void
}

/** The way to remove an area, which says before the yes how many bookings are cancelled with it. */
export function RemoveArea({ area, bookings, pending, onRemove }: RemoveAreaProps): ReactElement {
  const { t } = useTranslation()
  const question = bookings > 0
    ? t('The {{count}} bookings made are cancelled, and the people are told. The area leaves the list, and this cannot be undone.', { count: bookings })
    : t('The area leaves the list, and this cannot be undone.')
  return (
    <Confirm as="link" label={t('Remove area')} name={t('Remove {{title}}', { title: area.name })} question={question} yes={t('Remove area')}
      pending={pending} onConfirm={onRemove} />
  )
}
