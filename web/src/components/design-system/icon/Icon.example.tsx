import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Column } from '../column/Column'
import { Row as LayoutRow } from '../row/Row'
import { Icon, iconNames } from './Icon'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'foundations', order: 50 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Icon" use={t('Icon draws an icon by its name, in the colour of the text around it. 16 beside a word, 22 in the menu. An icon never goes without words.')}>
      <LayoutRow component="ul" spacing={1.5}>
        {iconNames.map((name) => (
          <Column key={name} component="li" xs={6} sm={3} stretch>
            <Stack spacing={0.75} sx={{ alignItems: 'center', borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 1.5, textAlign: 'center' }}>
              <Icon name={name} />
              <Box component="code" sx={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', typography: 'caption', color: 'text.secondary' }}>{name}</Box>
            </Stack>
          </Column>
        ))}
      </LayoutRow>
    </Piece>
  )
}
