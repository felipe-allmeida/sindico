import type { Survey } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { features } from '../../../app/features'
import { noPrint } from '../../../theme/theme'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { todayISO, fullDate } from '../../../lib/dates'
import { averageLabel } from '../../../lib/labels'
import { reportRows, reportStateLabel, reportTone } from '../../../lib/report'

/** A block of the report: a surface with a line around it and the corners of a card. */
const box = { borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }

/** A cell of the table of promises. */
const cell = { px: 2, py: 1.5 }

type ReportResultsProps = {
  judged: number
  kept: number
  rows: ReturnType<typeof reportRows>
  lastSurvey: Survey | undefined
}

export function ReportResults({ judged, kept, rows, lastSurvey }: ReportResultsProps): ReactElement {
  const { t } = useTranslation()

  return (
    <>
      {/* The size of a title in the font and weight of the text: only the count is bold. */}
      <Typography variant="title" component="p" sx={[box, { p: 2.5, fontFamily: (theme: Theme) => theme.typography.fontFamily, fontWeight: 400 }]}>
        {judged === 0
          ? t('There was nothing to measure in this month yet.')
          : <Box component="b" sx={{ fontWeight: 600 }}>{t('{{kept}} of {{count}} promises kept in the month.', { kept, count: judged })}</Box>}
      </Typography>
    
      <Box sx={[box, { overflowX: 'auto' }]}>
        <Box component="table" sx={{ width: '100%', minWidth: 620, borderCollapse: 'collapse', textAlign: 'left', typography: 'body2' }}>
          <thead>
            <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider', typography: 'caption', color: 'text.secondary' }}>
              <Box component="th" scope="col" sx={[cell, { fontWeight: 600 }]}>{t('What was promised')}</Box>
              <Box component="th" scope="col" sx={[cell, { fontWeight: 600 }]}>{t('What happened')}</Box>
              <Box component="th" scope="col" sx={[cell, { fontWeight: 600 }]}>{t('Standing')}</Box>
            </Box>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Box component="tr" key={row.key} sx={{ borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
                <Box component="th" scope="row" sx={[cell, { verticalAlign: 'top', fontWeight: 600 }]}>{row.promise}</Box>
                <Box component="td" sx={[cell, { verticalAlign: 'top' }]}>{row.result}</Box>
                <Box component="td" sx={[cell, { verticalAlign: 'top' }]}>
                  <StatusTag tone={reportTone(row.state)}>
                    {reportStateLabel(row.state)}
                  </StatusTag>
                </Box>
              </Box>
            ))}
          </tbody>
        </Box>
      </Box>
    
      {features.survey && <Box component="section" sx={[box, { p: 2.5 }]}>
        <Typography component="h2" sx={{ fontFamily: (theme: Theme) => theme.typography.title.fontFamily, fontWeight: 600, color: 'text.secondary' }}>{t('Satisfaction of the residents')}</Typography>
        <Typography sx={{ mt: 0.5 }}>
          {lastSurvey?.result
            ? lastSurvey.answers === 0
              ? t('Nobody answered "{{title}}".', { title: lastSurvey.title })
              : t('Average {{average}} out of 5 in "{{title}}", with {{count}} answers.', { average: averageLabel(lastSurvey.result), title: lastSurvey.title, count: lastSurvey.answers })
            : t('No survey has been closed yet.')}
        </Typography>
      </Box>}
    
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
        {t('Issued on {{date}}. Requests, visits, receipts and hirings are those of the month; obligations are as they stand on the day of issue. Each request is judged against the deadline in force when it was opened.', { date: fullDate(todayISO()) })}
      </Typography>
      <Typography sx={noPrint}><MuiLink component={Link} to="/commitments?tab=contract" sx={{ textUnderlineOffset: 4 }}>‹ {t('Back to commitments')}</MuiLink></Typography>
    </>
  )
}
