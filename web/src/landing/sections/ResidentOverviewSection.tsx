import Box from '@mui/material/Box'
import { cardContentClasses } from '@mui/material/CardContent'
import { cardHeaderClasses } from '@mui/material/CardHeader'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/design-system/card/Card'
import { Column } from '../../components/design-system/column/Column'
import { Icon } from '../../components/design-system/icon/Icon'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Row } from '../../components/design-system/row/Row'
import { StatusTag, type Tone } from '../../components/design-system/status-tag/StatusTag'
import { features, type TopicWithIcon } from '../content'
import { LandingSection } from './LandingSection'

/** What residents and the board can follow, with an illustrated view of the panel. */
export function ResidentOverviewSection(): ReactElement {
  const { t } = useTranslation()
  const benefits = features()
  return (
    <LandingSection id="on-your-phone" title={t('What the building follows on the phone')}>
      <Row spacing={{ xs: 3, lg: 4 }} alignItems="flex-start">
        <Column lg={5}>
          <ResidentPreview />
        </Column>
        <Column lg={7} sx={{ display: 'grid', gap: { xs: 3, lg: 6 } }}>
          <Row component="ul" spacing={2}>
            {benefits.filter(({ featured }) => featured).map((benefit) => <Benefit key={benefit.title} {...benefit} />)}
          </Row>
          <Row component="ul" spacing={2}>
            {benefits.filter(({ featured }) => !featured).map((benefit) => <Benefit key={benefit.title} {...benefit} />)}
          </Row>
        </Column>
      </Row>
    </LandingSection>
  )
}

type BenefitProps = TopicWithIcon & { featured?: true }

function Benefit({ featured, icon, title, text }: BenefitProps): ReactElement {
  const content = (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: featured ? 1.5 : 1 }}>
      <Box sx={{
        display: 'grid', placeItems: 'center', flexShrink: 0, color: 'primary.main',
        ...(featured ? { p: 1, bgcolor: 'primary.soft', borderRadius: 1.5 } : { pt: 0.25 }),
      }}>
        <Icon name={icon} size={featured ? 24 : 20} />
      </Box>
      <Box>
        <Typography variant={featured ? 'title' : 'body2'} component="h3" sx={{ mb: 0.5, fontWeight: 700 }}>
          {title}
        </Typography>
        <Typography variant={featured ? 'body1' : 'body2'} color="text.secondary">{text}</Typography>
      </Box>
    </Box>
  )
  return (
    <Column component="li" sm={featured ? 12 : 6}>
      {featured ? <Card>{content}</Card> : content}
    </Column>
  )
}

function ResidentPreview(): ReactElement {
  const { t } = useTranslation()
  return (
    <Box component="figure" sx={{
      m: 0, mx: 'auto', maxWidth: 560, border: 1, borderColor: 'divider',
      borderRadius: 2, overflow: 'hidden', bgcolor: 'primary.soft',
    }}>
      <Box sx={{
        display: 'flex', gap: 1, alignItems: 'center', bgcolor: 'rail.main', color: 'rail.contrastText',
        px: { xs: 1.5, sm: 2.5 }, py: 2,
      }}>
        <Icon name="Building" size={24} />
        <Typography component="h3" variant="heading">{t('Condominium panel')}</Typography>
      </Box>
      <Box sx={{
        display: 'grid', gap: 1.5, p: { xs: 1.5, sm: 2.5 },
        [`& .${cardHeaderClasses.root} + .${cardContentClasses.root}`]: { pt: 0 },
      }}>
        <Card title={t('My requests')} headingLevel="h4" highlight>
          <List dividers>
            <PreviewItem name={t('Garage gate')} status={t('Answered on time')} tone="good">
              <Typography variant="caption" component="p" color="text.secondary">{t('Protocol {{number}}', { number: 1042 })}</Typography>
              <Typography variant="body2" sx={{ mt: 1 }}>{t('The technician comes tomorrow at 9 to adjust the motor.')}</Typography>
            </PreviewItem>
            <PreviewItem name={t('Hallway light out')} status={t('In progress')} tone="wait">
              <Typography variant="caption" component="p" color="text.secondary">{t('Protocol {{number}}', { number: 1043 })}</Typography>
            </PreviewItem>
          </List>
        </Card>
        <Card title={t('Accounts')} headingLevel="h4">
          <List dividers>
            <PreviewItem name={t('Elevator maintenance')} status={t('With receipt')} tone="good" />
            <PreviewItem name={t('Cleaning of the water tanks')} status={t('With receipt')} tone="good" />
          </List>
        </Card>
        <Card title={t('Commitments of the month')} headingLevel="h4">
          <List dividers>
            <PreviewItem name={t('November report')} status={t('Available')} tone="off" />
            <PreviewItem name={t('October report')} status={t('Available')} tone="off" />
          </List>
        </Card>
      </Box>
      <Typography component="figcaption" variant="caption" color="text.primary" sx={{ textAlign: 'center', px: 1.5, pb: 1.5 }}>
        {t('Illustration of the panel with made-up data.')}
      </Typography>
    </Box>
  )
}

type PreviewItemProps = { name: string; status: string; tone: Tone; children?: ReactNode }

function PreviewItem({ name, status, tone, children }: PreviewItemProps): ReactElement {
  return (
    <ListItem>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', columnGap: 1, rowGap: 0.5, flexWrap: 'wrap' }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{name}</Typography>
        <StatusTag tone={tone}>{status}</StatusTag>
      </Box>
      {children}
    </ListItem>
  )
}
