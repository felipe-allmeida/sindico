import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSurveys } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Column } from '../../components/design-system/column/Column'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Row } from '../../components/design-system/row/Row'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { NewSurvey } from '../../components/features/survey/NewSurvey'
import { OpenForTeam } from '../../components/features/survey/OpenForTeam'
import { AnswerCard } from '../../components/features/survey/AnswerCard'
import { ClosedCard } from '../../components/features/survey/ClosedCard'

export { Result } from '../../components/features/survey/Result'

export function SurveyPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const team = me.can(Permission.ServiceWrite)
  const [opening, setOpening] = useState(false)
  const surveys = useSurveys()
  const open = surveys.data?.find((s) => s.closedAt === null)
  const closed = surveys.data?.filter((s) => s.closedAt !== null) ?? []

  return (
    <Page>
      <PageHeader title={t('Satisfaction survey')} description={t('What the residents think of the management of the building. The result of each survey is open to everyone.')}>
      {team && surveys.data && !open && !opening && <Button variant="contained" onClick={() => setOpening(true)}>{t('Open survey')}</Button>}
      </PageHeader>

      {opening && <NewSurvey onClose={() => setOpening(false)} />}

      {surveys.isPending && <Loading />}
      {surveys.isError && <ErrorNote>{errorMessage(surveys.error)}</ErrorNote>}
      {surveys.data?.length === 0 && <EmptyState>{t('No survey has been opened yet.')}</EmptyState>}
      {surveys.data && surveys.data.length > 0 && !open && !team && <EmptyState>{t('There is no open survey at the moment.')}</EmptyState>}
      {open && (team ? <OpenForTeam survey={open} /> : <AnswerCard survey={open} />)}
      {closed.length > 0 && (
        <Row autoColumns={{ minWidth: 420 }} alignItems="flex-start">
          {closed.map((survey) => <Column key={survey.id}><ClosedCard survey={survey} team={team} /></Column>)}
        </Row>
      )}
    </Page>
  )
}
