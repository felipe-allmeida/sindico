import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../components/design-system/card/Card'
import { DataTable } from '../components/design-system/data-table/DataTable'
import { articleText, type ArticleBlock } from '../i18n/articles.pt-BR'
import { language } from '../i18n'
import { ArticleCover } from './ArticleCover'
import { articleLinks } from './articleLinks'
import { meetingUrl, salesContactUrl, type SalesContact } from './contact'
import { HeroTitle, useProductNote, useServiceNote } from './LandingPage'
import { LandingLayout, landingContainer } from './LandingLayout'
import { articleAudience, articleListPath, landingPaths, type ArticleId } from './pages'

type ArticlePageProps = { article: ArticleId; contact: SalesContact }

/** A page that answers one question: the answer first, then each part of it, and where the facts come from. */
export function ArticlePage({ article, contact }: ArticlePageProps): ReactElement {
  const { t } = useTranslation()
  const { heading, answer, sections, sources, checkedOn } = articleText[article]
  const audience = articleAudience[article]
  const notes = { management: useServiceNote(), condos: useProductNote() }
  const parts = [...sections.map(({ id, title }) => ({ id, title })), { id: 'sources', title: t('Sources') }]
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(checkedOn))
  return (
    <LandingLayout
      contactUrl={salesContactUrl(contact.whatsApp, audience)} meetingUrl={meetingUrl(contact.meeting)} note={notes[audience]}
      links={[
        { href: landingPaths.home, label: t('Main page') },
        { href: landingPaths.condos, label: t('For condominiums') },
        { href: landingPaths.management, label: t('Professional management service') },
        { href: articleListPath, label: t('Articles') },
      ]}
      articles={articleLinks(article)}
      closing={{
        title: t('Want this in your building?'), text: t('Tell us how the building is and we show the panel working.'),
        label: audience === 'management' ? t('Request a proposal') : undefined,
      }}>
      <Container component="article" maxWidth={false} sx={{
        ...landingContainer, py: { xs: 5, md: 7 }, display: 'grid', columnGap: 7, rowGap: { xs: 4, md: 5 },
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 280px' },
      }}>
        <Box sx={{
          gridColumn: { lg: '1 / -1' }, display: 'grid', columnGap: 7, rowGap: 3, alignItems: 'center',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) minmax(0, 440px)' },
        }}>
          <Stack spacing={2.5} sx={{ maxWidth: 820 }}>
            <HeroTitle reading>{heading}</HeroTitle>
            <Typography variant="title" component="p" sx={{ fontWeight: 400 }}><RichText text={answer} /></Typography>
          </Stack>
          <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}><ArticleCover article={article} /></Box>
        </Box>
        <Box component="nav" aria-label={t('On this page')} sx={{
          gridColumn: { lg: 2 }, gridRow: { lg: 2 }, alignSelf: 'start', position: { lg: 'sticky' }, top: { lg: 24 },
          p: 2.5, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper',
        }}>
          <Typography variant="body2" component="h2" sx={{ fontWeight: 700, mb: 1 }}>{t('On this page')}</Typography>
          <Stack component="ul" role="list" spacing={0.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {parts.map(({ id, title }) => (
              <li key={id}><Link href={`#${id}`} underline="hover" variant="body2" sx={{ display: 'block', py: 0.5 }}>{title}</Link></li>
            ))}
          </Stack>
        </Box>
        <Stack spacing={5} sx={{ gridColumn: { lg: 1 }, gridRow: { lg: 2 }, minWidth: 0, maxWidth: 820 }}>
          {sections.map(({ id, title, blocks }) => (
            <Stack key={id} component="section" id={id} spacing={2} sx={{ scrollMarginTop: 24 }}>
              <Typography variant="heading" component="h2">{title}</Typography>
              {blocks.map((block, index) => <Block key={index} block={block} />)}
            </Stack>
          ))}
          <Stack component="section" id="sources" spacing={1.5} sx={{ scrollMarginTop: 24, pt: 4, borderTop: 1, borderColor: 'divider' }}>
            <Typography variant="title" component="h2">{t('Sources')}</Typography>
            <Typography variant="body2" color="text.secondary">{t('Sources checked on {{date}}. This text informs and does not replace the advice of a lawyer or a technical officer.', { date })}</Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.5, typography: 'body2', overflowWrap: 'anywhere' }}>
              {sources.map(({ name, url }) => <li key={name}>{url ? <Link href={url} underline="always">{name}</Link> : name}</li>)}
            </Box>
          </Stack>
        </Stack>
      </Container>
    </LandingLayout>
  )
}

function Block({ block }: { block: ArticleBlock }): ReactElement {
  if (typeof block === 'string') return <Typography><RichText text={block} /></Typography>
  if ('list' in block) {
    return (
      <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1 }}>
        {block.list.map((item) => <Typography key={item} component="li"><RichText text={item} /></Typography>)}
      </Box>
    )
  }
  const { caption, columns, rows } = block
  return (
    <Box>
      {/* A phone has no room for the columns: there each row is a card, named by its first column. */}
      <Box component="ul" role="list" sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5, m: 0, p: 0, listStyle: 'none' }}>
        {rows.map(([name = '', ...cells]) => (
          <li key={name}>
            <Card>
              <Typography variant="body2" component="h3" sx={{ fontWeight: 700, mb: 1 }}><RichText text={name} /></Typography>
              <Box component="dl" sx={{ m: 0, '& dd': { m: 0, mb: 1 }, '& dd:last-of-type': { mb: 0 } }}>
                {cells.map((cell, index) => (
                  <Box key={columns[index + 1]}>
                    <Typography component="dt" variant="caption" color="text.secondary">{columns[index + 1]}</Typography>
                    <Typography component="dd" variant="body2"><RichText text={cell} /></Typography>
                  </Box>
                ))}
              </Box>
            </Card>
          </li>
        ))}
      </Box>
      <Box sx={{ display: { xs: 'none', md: 'block' }, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper', overflow: 'hidden' }}>
        <DataTable caption={caption} rows={rows} getRowId={(row) => row[0]!}
          columns={columns.map((header, index) => ({
            id: header, header, rowHeader: index === 0,
            renderCell: (row: string[]) => <Typography variant="body2" sx={index === 0 ? { fontWeight: 600 } : undefined}><RichText text={row[index]!} /></Typography>,
          }))} />
      </Box>
    </Box>
  )
}

/** A text with its marks drawn: `**bold**` and `[text](address)`. */
function RichText({ text }: { text: string }): ReactElement {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((piece, index) => {
        const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(piece)
        if (link) return <Link key={index} href={link[2]} underline="always">{link[1]}</Link>
        return piece.startsWith('**') ? <strong key={index}>{piece.slice(2, -2)}</strong> : piece
      })}
    </>
  )
}
