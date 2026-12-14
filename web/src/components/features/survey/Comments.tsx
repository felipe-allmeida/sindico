import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSurveyComments } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Survey } from '../../../api/types'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Loading } from '../../design-system/loading/Loading'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { EmptyState } from '../../design-system/empty-state/EmptyState'

type CommentsProps = {
  survey: Survey
}

export function Comments({ survey }: CommentsProps): ReactElement | null {
  const { t } = useTranslation()
  const [shown, setShown] = useState(false)
  const comments = useSurveyComments(survey.id, shown)

  if (survey.answers === 0) return null
  if (!shown) {
    return (
      <div>
        <MuiLink component="button" type="button" onClick={() => setShown(true)} sx={{ typography: 'body2', fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{t('See comments')}</MuiLink>
      </div>
    )
  }
  return (
    <Box component="section" aria-label={t('Comments')} sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Typography variant="body2" component="h3" sx={{ fontFamily: (theme: Theme) => theme.typography.title.fontFamily, fontWeight: 600, color: 'text.secondary' }}>{t('Comments, without who wrote them')}</Typography>
      {comments.isPending && <Loading />}
      {comments.isError && <ErrorNote>{errorMessage(comments.error)}</ErrorNote>}
      {comments.data?.length === 0 && <EmptyState>{t('Nobody wrote a comment.')}</EmptyState>}
      {comments.data && comments.data.length > 0 && (
        <List dividers>
          {comments.data.map((comment, index) => (
            <ListItem key={index}><Box sx={{ display: 'flex', gap: 1.5 }}>
              <Typography component="b" variant="title" sx={{ width: 20, flex: 'none' }} aria-label={t('Score {{score}}', { score: comment.score })}>{comment.score}</Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{comment.comment}</Typography>
            </Box></ListItem>
          ))}
        </List>
      )}
    </Box>
  )
}
