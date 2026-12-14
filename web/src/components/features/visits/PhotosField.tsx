import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { acceptedPhotos } from '../files/Photo'
import { Field } from '../../design-system/field/Field'

type PhotosFieldProps = {
  id: string
  room: number
  onChange: (photos: File[]) => void
}

/** A field for the photos of a visit. It keeps at most `room` photos and says so when more are chosen. */
export function PhotosField({ id, room, onChange }: PhotosFieldProps): ReactElement {
  const { t } = useTranslation()
  const [cut, setCut] = useState(false)

  return (
    <Field label={t('Photos (optional)')} htmlFor={id}
      error={cut ? t('Only the first {{count}} photos will be sent.', { count: room }) : undefined}
      hint={t('Up to {{count}} photos. They are made smaller before being sent.', { count: room })}>
      <Box component="input" id={id} type="file" multiple accept={acceptedPhotos}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          const chosen = [...(e.target.files ?? [])]
          setCut(chosen.length > room)
          onChange(chosen.slice(0, room))
        }}
        sx={{
          display: 'block', width: '100%', typography: 'body2', color: 'text.secondary',
          '&::file-selector-button': {
            font: 'inherit', mr: 1.5, borderRadius: 999, border: 1, borderColor: 'divider', bgcolor: 'background.paper',
            px: 1.5, py: 0.75, fontWeight: 600, color: 'text.primary',
          },
        }} />
    </Field>
  )
}
