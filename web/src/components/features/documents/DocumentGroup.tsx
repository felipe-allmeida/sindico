import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { useId, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { BuildingDocument, DocumentCategory } from '../../../api/types'
import { documentCategoryLabel } from '../../../lib/labels'
import { Icon } from '../../design-system/icon/Icon'
import { List } from '../../design-system/list/List'
import { DocumentRow } from './DocumentRow'

type DocumentGroupProps = {
  category: DocumentCategory
  items: BuildingDocument[]
  writes: boolean
  /** Whether the documents of the category show. */
  expanded: boolean
  onToggle: () => void
  /** The document open in place, if any. */
  openId: string | null
  onOpen: (id: string | null) => void
}

/**
 * The documents of one category, in a box whose whole top line folds and unfolds it: the word "Hide" or "Show" and an
 * arrow that turns say so, so nobody has to guess that it folds.
 */
export function DocumentGroup({ category, items, writes, expanded, onToggle, openId, onOpen }: DocumentGroupProps): ReactElement {
  const { t } = useTranslation()
  const panel = useId()

  return (
    <Box component="section" sx={{ minWidth: 0, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
      <Typography component="h2" variant="h6">
        <ButtonBase type="button" aria-expanded={expanded} aria-controls={panel} onClick={onToggle}
          sx={{ width: '100%', minHeight: 52, px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 1, textAlign: 'left', borderRadius: 2, font: 'inherit', '&:hover': { bgcolor: 'primary.soft' } }}>
          <Box component="span" sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>{documentCategoryLabel(category)}</Box>{' '}
          <Box component="span" sx={{ typography: 'body2', color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>
            {t('{{count}} documents', { count: items.length })}
          </Box>
          <Box component="span" aria-hidden sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, typography: 'body2', fontWeight: 600, color: 'primary.main' }}>
            {expanded ? t('Hide group') : t('Show group')}
            <Box component="span" sx={{ display: 'inline-flex', transition: 'transform .15s', transform: expanded ? 'rotate(-90deg)' : 'rotate(90deg)' }}>
              <Icon name="Chevron" size={20} />
            </Box>
          </Box>
        </ButtonBase>
      </Typography>
      <Box id={panel} hidden={!expanded} sx={{ px: 2, pb: 2, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
        <List dividers>
          {items.map((document) => (
            <DocumentRow key={document.id} document={document} writes={writes} open={openId === document.id}
              onToggle={() => onOpen(openId === document.id ? null : document.id)} />
          ))}
        </List>
      </Box>
    </Box>
  )
}
