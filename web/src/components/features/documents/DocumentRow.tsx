import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useAnswerFromDocument, useRemoveDocument } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { BuildingDocument } from '../../../api/types'
import { FileLink } from '../files/FileLink'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Confirm } from '../../design-system/confirm/Confirm'
import { fullDate, todayISO } from '../../../lib/dates'
import { fileSize } from '../../../lib/labels'

type DocumentRowProps = {
  document: BuildingDocument
  writes: boolean
}

export function DocumentRow({ document, writes }: DocumentRowProps): ReactElement {
  const { t } = useTranslation()
  const remove = useRemoveDocument()
  const answer = useAnswerFromDocument()
  const reading = !document.useInAnswers ? null
    : document.reading === 'Ready' ? { tone: 'success.main', text: t('The assistant answers residents from this document.') }
    : document.reading === 'Failed' ? { tone: 'error.main', text: t('The text of this document could not be read.') }
    : { tone: 'text.secondary', text: t('Reading the text of the document. A long scanned document takes a few minutes.') }

  return (
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <FileLink path={`/building/documents/${document.id}/file`}>{document.title}</FileLink>
        </Box>
        <Typography variant="caption" component="span" sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>
          {t('{{type}}, {{size}}, added on {{date}}', {
            type: document.contentType === 'application/pdf' ? 'PDF' : t('Image'),
            size: fileSize(document.size),
            date: fullDate(todayISO(new Date(document.uploadedAt))),
          })}
        </Typography>
      </Box>
      {writes && reading && <Typography variant="body2" sx={{ color: reading.tone }}>{reading.text}</Typography>}
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
      {answer.isError && <ErrorNote>{errorMessage(answer.error)}</ErrorNote>}
      {writes && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5 }}>
          {(!document.useInAnswers || document.reading === 'Failed') && (
            <Link component="button" type="button" variant="body2" disabled={answer.isPending} onClick={() => answer.mutate({ id: document.id, use: true })}
              sx={smallLink}>
              {document.useInAnswers ? t('Try to read it again') : t('Let the assistant answer from it')}
            </Link>
          )}
          {document.useInAnswers && (
            <Link component="button" type="button" variant="body2" disabled={answer.isPending} onClick={() => answer.mutate({ id: document.id, use: false })}
              sx={smallLink}>{t('Stop answering from it')}</Link>
          )}
          <Confirm as="link" label={t('Remove')} name={t('Remove {{title}}', { title: document.title })}
            question={t('Residents will stop seeing this document.')} yes={t('Remove document')}
            pending={remove.isPending} onConfirm={() => remove.mutate(document.id)} />
        </Box>
      )}
    </Box></ListItem>
  )
}

/** A small action under a document: underlined, in the muted colour. */
const smallLink = { color: 'text.secondary', textUnderlineOffset: 4, '&:disabled': { cursor: 'default' } } as const
