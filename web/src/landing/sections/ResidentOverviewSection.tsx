import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Split } from '../../components/design-system/split/Split'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { features } from '../content'
import { LandingSection } from './LandingSection'

/** What residents and the board can follow, with an illustrated view of the panel. */
export function ResidentOverviewSection(): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="on-your-phone" title={t('What the building follows on the phone')}>
      <Split side="left" aside={<ResidentPreview />}>
        <Stack spacing={2.5} sx={{ pl: { lg: 3 } }}>
          <List dividers>
            {features().map(({ icon, title, text }) => (
              <ListItem key={title}>
                <Stack direction="row" spacing={1.5}>
                  <Box sx={{ color: 'primary.main', flex: 'none', pt: 0.25 }}><Icon name={icon} /></Box>
                  <Stack spacing={0.5}>
                    <Typography variant="title" component="h3">{title}</Typography>
                    <Typography color="text.secondary">{text}</Typography>
                  </Stack>
                </Stack>
              </ListItem>
            ))}
          </List>
        </Stack>
      </Split>
    </LandingSection>
  )
}

function ResidentPreview(): ReactElement {
  const { t } = useTranslation()
  const examples = [
    { label: t('Notices'), name: t('Elevator maintenance'), status: t('Published'), tone: 'off' },
    { label: t('Requests'), name: t('Garage gate'), status: t('Answered'), tone: 'good' },
    { label: t('Documents'), name: t('Internal rules'), status: 'PDF', tone: 'off' },
    { label: t('Booking'), name: t('Party room'), status: t('Confirmed'), tone: 'good' },
    { label: t('Commitments of the month'), name: t('November report'), status: t('Available'), tone: 'off' },
  ] as const

  return (
    <Stack component="figure" spacing={1.5} sx={{
      alignSelf: 'center', alignItems: 'center', px: { xs: 1.5, md: 3 }, py: { xs: 3, lg: 5 },
      borderRadius: 2, bgcolor: 'primary.soft', mb: { xs: 1.5, lg: 0 },
    }}>
      <Paper variant="outlined" sx={{ width: '100%', maxWidth: 320, borderRadius: 2, overflow: 'hidden' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', bgcolor: 'rail.main', color: 'rail.contrastText', px: 2, py: 1.5 }}>
          <Icon name="Building" size={20} />
          <Typography component="p" variant="title">{t('Condominium panel')}</Typography>
        </Stack>
        <Box sx={{ p: 2 }}>
          <List dividers>
            {examples.map(({ label, name, status, tone }) => (
              <ListItem key={label}>
                <Typography variant="caption" component="p" color="text.secondary">{label}</Typography>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{name}</Typography>
                  <StatusTag tone={tone}>{status}</StatusTag>
                </Stack>
              </ListItem>
            ))}
          </List>
        </Box>
      </Paper>
      <Typography component="figcaption" variant="caption" color="text.primary" sx={{ textAlign: 'center' }}>
        {t('Illustration of the panel with made-up data.')}
      </Typography>
    </Stack>
  )
}
