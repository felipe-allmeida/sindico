import type { ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { download } from '../../../api/client'
import { cx } from '../../../lib/cx'

/** The image types the API accepts as a photo of a visit. */
export const acceptedPhotos = 'image/jpeg,image/png,image/webp'

export type PhotoProps = {
  /** The address of the stored photo in the API. */
  path: string
  label: string
}

/** A stored photo as a thumbnail that opens the photo in a new tab. It is fetched with the session, like any file. */
export function Photo({ path, label }: PhotoProps): ReactElement {
  const { t } = useTranslation()
  const photo = useQuery({
    queryKey: ['photo', path],
    queryFn: async () => URL.createObjectURL(await download(path)),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })
  const frame = 'grid h-24 w-24 flex-none place-items-center overflow-hidden rounded-field border border-line bg-paper text-center text-caption text-muted'

  if (photo.isPending) return <span className={cx(frame, 'animate-pulse')} aria-label={t('Loading…')} />
  if (photo.isError) return <span className={frame}>{t('Photo unavailable')}</span>
  return (
    <a href={photo.data} target="_blank" rel="noopener" className={cx(frame, 'hover:border-accent')}>
      <img src={photo.data} alt={label} className="h-full w-full object-cover" />
    </a>
  )
}
