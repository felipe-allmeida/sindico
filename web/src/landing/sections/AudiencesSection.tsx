import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { audiences } from '../content'
import { GoodMark } from '../GoodMark'
import { LandingSection } from './LandingSection'

/** A door for each audience of the product: what it gets, how it starts and the page made for it. */
export function AudiencesSection(): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="for-whom" title={t('For who manages many buildings or looks after one.')}
      aside={t('The product is the same; what changes is how you start.')}>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.35fr) minmax(0, 1fr)' } }}>
        {audiences().map(({ path, action, name, title, text, topics }, index) => (
          <Stack key={path} component="article" spacing={2.5} sx={{
            alignItems: 'flex-start', p: { xs: 3, md: 4 }, borderRadius: 2,
            ...(index === 0 ? { bgcolor: 'primary.soft' } : { bgcolor: 'success.soft' }),
          }}>
            <Typography variant="body2" component="p" sx={{ px: 1.25, py: 0.25, borderRadius: 0.75, bgcolor: 'background.paper', color: 'primary.main', fontWeight: 600 }}>{name}</Typography>
            <Typography variant="headline" component="h3" sx={{ fontWeight: 500 }}>{title}</Typography>
            <Typography color="text.secondary">{text}</Typography>
            <Box component={index === 0 ? 'ol' : 'ul'} role="list" sx={{ display: 'grid', columnGap: 3, rowGap: 2, gridTemplateColumns: { sm: index === 0 ? 'repeat(2, minmax(0, 1fr))' : undefined } }}>
              {topics.map((topic, step) => (
                <Box component="li" key={topic.title} sx={{ display: 'grid', gridTemplateColumns: '24px 1fr', gap: 1.5 }}>
                  <GoodMark>{index === 0 ? step + 1 : undefined}</GoodMark>
                  <Box>
                    <Typography sx={{ fontWeight: 600 }}>{topic.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{topic.text}</Typography>
                  </Box>
                </Box>
              ))}
            </Box>
            <Box sx={{ mt: 'auto', pt: 1 }}><Button href={path} variant={index === 0 ? 'contained' : 'outlined'} size="large">{action}</Button></Box>
          </Stack>
        ))}
      </Box>
    </LandingSection>
  )
}
