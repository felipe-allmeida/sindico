import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/design-system/button/Button'

/** An address the site does not have, with the way back to the panel. */
export function NotFoundPage(): ReactElement {
  const { t } = useTranslation()
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 5, md: 8 } }}>
      <Stack spacing={2}>
        <Typography variant="headline" component="h1">{t('Page not found')}</Typography>
        <Typography sx={{ color: 'text.secondary' }}>{t('The address may be written wrong, or the page no longer exists.')}</Typography>
        <Box><Button variant="contained" to="/">{t('Go to the panel')}</Button></Box>
      </Stack>
    </Container>
  )
}
