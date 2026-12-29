import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { StepNav } from '../step-nav/StepNav'
import { DayMark } from './DayMark'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 130 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [sampleYear, setSampleYear] = useState(2026)
  return (
    <Piece names="DayMark, StepNav" use={t('DayMark is one day of a deadline in the grid of the year: the day with the sign of its state, which never rests on the colour alone. As a button it opens the day; without a day it is the sample of a legend. StepNav walks one step back or forward, such as through the years or the months, with arrows a finger can hit; with fill it takes the whole width on a phone.')}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <DayMark state="done" day={28} label={t('Done, with the report')} onClick={() => {}} />
        <DayMark state="noProof" day={28} label={t('Done, report missing')} onClick={() => {}} />
        <DayMark state="overdue" day={17} label={t('Past due')} onClick={() => {}} />
        <DayMark state="next" day={28} label={t('Next to do')} open onClick={() => {}} />
        <DayMark state="planned" day={28} label={t('Planned')} onClick={() => {}} />
        <DayMark state="done" /><DayMark state="planned" />
      </Box>
      <StepNav fill label={t('Year')} value={String(sampleYear)}
        previous={{ label: t('Previous year'), onClick: () => setSampleYear(sampleYear - 1) }}
        next={{ label: t('Next year'), onClick: () => setSampleYear(sampleYear + 1), disabled: sampleYear >= 2028 }} />
    </Piece>
  )
}
