import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { SalesContact } from '../landing/contact'
import { SiteLayout } from '../landing/LandingPage'
import { legalDocument, type LegalPageId } from './legal'

/** About 72 characters of text per line, the width that reads well for a long document. */
const readingWidth = '72ch'

/** How the body of a legal text looks: the elements its Markdown turns into, styled from the theme. */
const textStyles = {
  '& h2': { typography: 'heading', mt: 6, mb: 1.5, scrollMarginTop: 16 },
  '& h3': { typography: 'title', mt: 3, mb: 1, scrollMarginTop: 16 },
  '& p': { my: 1.5 },
  // The theme of the site draws lists without marks; in a long text each item needs its own.
  '& ul': { my: 1.5, pl: 3, listStyle: 'disc' },
  '& ol': { my: 1.5, pl: 3, listStyle: 'decimal' },
  '& li + li': { mt: 0.75 },
  '& strong': { fontWeight: 600 },
  '& a': { color: 'primary.main', textDecoration: 'underline', overflowWrap: 'anywhere' },
  '& table': { width: '100%', my: 2, borderCollapse: 'collapse' },
  '& th, & td': { p: 1, border: 1, borderColor: 'divider', textAlign: 'left', verticalAlign: 'top' },
} as const

/**
 * A legal text of the site, as a page: its title, the date of the last update, the list of its sections and the text.
 * @remarks The text is the Markdown in web/src/legal turned into HTML at build time, which refuses raw HTML, so the page
 * places it as it is.
 */
export function LegalPage({ page, contact }: { page: LegalPageId; contact: SalesContact }): ReactElement {
  const { t } = useTranslation()
  const { title, updated, html, headings } = legalDocument(page)
  const sections = headings.filter(({ level }) => level === 2)
  return (
    <SiteLayout contact={contact}>
      <Container maxWidth={false} sx={{ maxWidth: readingWidth, py: { xs: 6, md: 10 } }}>
        <Typography variant="display" component="h1">{title}</Typography>
        <Typography color="text.secondary" sx={{ mt: 1.5 }}>{updated}</Typography>
        <Box component="nav" aria-label={t('On this page')} sx={{ mt: 4, p: 2.5, bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1 }}>
          <Typography variant="title" component="p">{t('On this page')}</Typography>
          <Box component="ol" sx={{ mt: 1.5, mb: 0, pl: 3, display: 'grid', gap: 0.75 }}>
            {sections.map(({ id, text }) => <li key={id}><Link href={`#${id}`} underline="hover">{text}</Link></li>)}
          </Box>
        </Box>
        <Box sx={textStyles} dangerouslySetInnerHTML={{ __html: html }} />
      </Container>
    </SiteLayout>
  )
}
