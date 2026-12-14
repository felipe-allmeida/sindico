import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'

type FailedPhotosProps = {
  count: number
}

export function FailedPhotos({ count }: FailedPhotosProps): ReactElement {
  const { t } = useTranslation()
  return <ErrorNote>{t('{{count}} photos could not be sent. Try again with "Add photos".', { count })}</ErrorNote>
}
