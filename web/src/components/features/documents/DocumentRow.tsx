import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useId, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useAnswerFromDocument, useRemoveDocument } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { BuildingDocument } from '../../../api/types'
import { fullDate, todayISO } from '../../../lib/dates'
import { fileSize } from '../../../lib/labels'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Icon } from '../../design-system/icon/Icon'
import { ListItem } from '../../design-system/list-item/ListItem'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { FileLink } from '../files/FileLink'
import { AssistantSwitch } from './AssistantSwitch'

type DocumentRowProps = {
  document: BuildingDocument
  /** The team, who opens the document in place to set the assistant, open the file or remove it. */
  writes: boolean
  open: boolean
  onToggle: () => void
}

/** A line under a document that can be opened: the whole line is the button, with the arrow that turns when it opens. */
const rowSx = {
  width: '100%', mx: -1, px: 1, py: 0.5, borderRadius: 1, display: 'flex', alignItems: 'center', gap: 1.5, textAlign: 'left',
  '&:hover': { bgcolor: 'primary.soft' }, '&[aria-expanded="true"]': { bgcolor: 'background.raised' },
} as const

/** One document: a resident opens the file; the team opens the document in place, with what can be done to it. */
export function DocumentRow({ document, writes, open, onToggle }: DocumentRowProps): ReactElement {
  const { t } = useTranslation()
  const panel = useId()
  const remove = useRemoveDocument()
  const answer = useAnswerFromDocument()
  const file = `/building/documents/${document.id}/file`
  const about = t('{{type}}, {{size}}, added on {{date}}', {
    type: document.contentType === 'application/pdf' ? 'PDF' : t('Image'),
    size: fileSize(document.size),
    date: fullDate(todayISO(new Date(document.uploadedAt))),
  })

  if (!writes) return (
    <ListItem>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.25 }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}><FileLink path={file}>{document.title}</FileLink></Box>
        <Typography variant="caption" component="span" sx={{ color: 'text.secondary' }}>{about}</Typography>
      </Box>
    </ListItem>
  )

  const tag = !document.useInAnswers ? null
    : document.reading === 'Ready' ? <StatusTag tone="good">{t('Assistant answers')}</StatusTag>
    : document.reading === 'Failed' ? <StatusTag tone="bad">{t('Reading failed')}</StatusTag>
    : document.reading === 'NoText' ? <StatusTag tone="off">{t('No text')}</StatusTag>
    : <StatusTag tone="off">{t('Assistant reading')}</StatusTag>
  const reading = !document.useInAnswers
    ? <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{t('Residents see the document, but the assistant does not answer from it.')}</Typography>
    : document.reading === 'Ready'
      ? <Typography component="span" variant="caption" sx={{ color: 'success.main' }}>{t('The assistant answers residents from this document.')}</Typography>
      : document.reading === 'Failed'
        ? <Typography component="span" variant="caption" sx={{ color: 'error.main', fontWeight: 600 }}>{t('The text of this document could not be read.')}</Typography>
        : document.reading === 'NoText'
          ? <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{t('There is no text in this file for the assistant to use. Residents still see the document.')}</Typography>
          : <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{t('Reading the text of the document. A long scanned document takes a few minutes.')}</Typography>

  return (
    <ListItem>
      <ButtonBase type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle} sx={rowSx}>
        <Box component="span" sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="b" noWrap sx={{ display: 'block', fontWeight: 600 }}>{document.title}</Typography>
          <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{about}</Typography>
        </Box>
        {tag && <Box component="span" sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>{tag}</Box>}
        <Box component="span" sx={{ display: 'inline-flex', color: 'text.secondary', transition: 'transform .15s', transform: open ? 'rotate(90deg)' : 'none' }}>
          <Icon name="Chevron" size={20} />
        </Box>
      </ButtonBase>

      {open && (
        <Box id={panel} sx={{ mt: 1, border: 1, borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.paper', '& > * + *': { borderTop: 1, borderColor: 'divider' } }}>
          <Box sx={{ px: 1.5, py: 1 }}>
            <AssistantSwitch label={t('The WhatsApp assistant answers from this document')} detail={reading} checked={document.useInAnswers}
              disabled={answer.isPending} onChange={(use) => answer.mutate({ id: document.id, use })} />
            {document.useInAnswers && document.reading === 'Failed' && (
              <Link component="button" type="button" variant="body2" disabled={answer.isPending} onClick={() => answer.mutate({ id: document.id, use: true })}
                sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>
                {t('Try to read it again')}
              </Link>
            )}
          </Box>
          <Box sx={{ px: 1.5, py: 1.25, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 1 }}>
            <FileLink path={file}>{t('Open the file')}</FileLink>
            <Confirm as="link" label={t('Remove')} name={t('Remove {{title}}', { title: document.title })}
              question={t('Residents will stop seeing this document.')} yes={t('Remove document')}
              pending={remove.isPending} onConfirm={() => remove.mutate(document.id)} />
          </Box>
          {(answer.isError || remove.isError) && (
            <Box sx={{ p: 1.5 }}><ErrorNote>{errorMessage(answer.error ?? remove.error)}</ErrorNote></Box>
          )}
        </Box>
      )}
    </ListItem>
  )
}
