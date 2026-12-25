import type { ChangeEvent, ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { visuallyHidden } from '../../../theme/theme'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { acceptedPhotos } from '../files/Photo'
import { muted, pill, smallLink } from '../areas/look'
import { maxPhotos } from './AreaPhotos'

type NewAreaPhotosProps = {
  files: File[]
  onChange: (files: File[]) => void
}

/** The photos chosen for an area that is not saved yet: they wait here by name and are sent right after the area is created. */
export function NewAreaPhotos({ files, onChange }: NewAreaPhotosProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Card title={t('Photos')} action={<Typography variant="caption" sx={muted}>{t('Up to {{count}}. The first one is the cover.', { count: maxPhotos })}</Typography>}>
      {files.length > 0 && (
        <List dividers aria-label={t('Photos chosen')}>
          {files.map((file, index) => (
            <ListItem key={`${file.name}-${index}`}>
              <Box sx={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
                <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{file.name}</Typography>
                <Link component="button" type="button" variant="body2" aria-label={t('Remove photo {{file}}', { file: file.name })}
                  onClick={() => onChange(files.filter((_, i) => i !== index))} sx={{ ...smallLink, ...muted, flex: 'none' }}>
                  {t('Remove')}
                </Link>
              </Box>
            </ListItem>
          ))}
        </List>
      )}
      {files.length < maxPhotos && (
        <Typography component="label" variant="body2" sx={{ ...pill, display: 'block', mt: files.length > 0 ? 1.5 : 0 }}>
          {t('Add photos')}
          <Box component="input" type="file" multiple accept={acceptedPhotos} sx={visuallyHidden} aria-label={t('Add photos')}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const chosen = [...(e.target.files ?? [])]
              e.target.value = ''
              onChange([...files, ...chosen].slice(0, maxPhotos))
            }} />
        </Typography>
      )}
    </Card>
  )
}
