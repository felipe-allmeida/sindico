import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../components/design-system/card/Card'
import { articleListText, articleText } from '../i18n/articles.pt-BR'
import { ArticleCover } from './ArticleCover'
import { meetingUrl, salesContactUrl, type SalesContact } from './contact'
import { HeroTitle, useProductNote } from './LandingPage'
import { LandingLayout, landingContainer } from './LandingLayout'
import { landingPaths, publicPath } from './pages'

/** The page that lists every article by subject, each with what it answers. */
export function ArticleListPage({ contact }: { contact: SalesContact }): ReactElement {
  const { t } = useTranslation()
  const { heading, lead, subjects } = articleListText
  return (
    <LandingLayout
      contactUrl={salesContactUrl(contact.whatsApp, 'condos')} meetingUrl={meetingUrl(contact.meeting)} note={useProductNote()}
      links={[
        { href: landingPaths.home, label: t('Main page') },
        { href: landingPaths.condos, label: t('For condominiums') },
        { href: landingPaths.management, label: t('Professional management service') },
      ]}
      closing={{ title: t('Want this in your building?'), text: t('Tell us how the building is and we show the panel working.') }}>
      <Container maxWidth={false} sx={{ ...landingContainer, py: { xs: 5, md: 7 } }}>
        <Stack spacing={2.5} sx={{ maxWidth: 820 }}>
          <HeroTitle reading>{heading}</HeroTitle>
          <Typography variant="title" component="p" sx={{ fontWeight: 400 }}>{lead}</Typography>
        </Stack>
        {subjects.map(({ title, articles }) => (
          <Box key={title} component="section" sx={{ mt: { xs: 5, md: 6 } }}>
            <Typography variant="heading" component="h2">{title}</Typography>
            <Box component="ul" role="list" sx={{
              m: 0, mt: 2, p: 0, listStyle: 'none', display: 'grid', gap: 2,
              gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
              // The link of the title covers the card, so a press anywhere on it opens the article.
              '& > li': { position: 'relative', '& > section': { height: '100%' } },
              '& > li:hover > section': { borderColor: 'primary.main' }, '& > li:hover a': { textDecoration: 'underline' },
              '& > li:has(a:focus-visible) > section': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 3 },
            }}>
              {articles.map((id) => (
                <li key={id}>
                  <Card media={<ArticleCover article={id} />}>
                    <Typography variant="title" component="h3">
                      <Link href={publicPath(id)} underline="hover" sx={{ '&::after': { content: '""', position: 'absolute', inset: 0 }, '&:focus-visible': { outline: 'none' } }}>{articleText[id].heading}</Link>
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{articleText[id].snippet}</Typography>
                  </Card>
                </li>
              ))}
            </Box>
          </Box>
        ))}
      </Container>
    </LandingLayout>
  )
}
