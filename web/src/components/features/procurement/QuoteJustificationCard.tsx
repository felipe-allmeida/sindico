import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'

type QuoteJustificationCardProps = {
  justification: string
}

export function QuoteJustificationCard({ justification }: QuoteJustificationCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Why this quote was chosen')}>
      <Typography sx={{ whiteSpace: 'pre-wrap' }}>{justification}</Typography>
    </Card>
  )
}
