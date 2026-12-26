import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Column } from '../../components/design-system/column/Column'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Row } from '../../components/design-system/row/Row'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { Columns } from '../../components/features/design/Columns'
import type { DesignGroup, DesignPlace } from '../../components/features/design/design'
import { Group } from '../../components/features/design/Group'

type Sample = { place: DesignPlace; Example: () => ReactElement }

/**
 * The sample of each piece, found beside the piece (`<Piece>.example.tsx` in its folder of the design system) and, for
 * what the theme gives (colours, sizes, spaces, corners), in `foundations/`. A new sample needs no line here.
 */
const samples = Object.entries(import.meta.glob<Sample>(['../../components/design-system/*/*.example.tsx', './foundations/*.example.tsx'], { eager: true }))
  .map(([path, sample]) => ({ path, ...sample }))
  .sort((a, b) => a.place.order - b.place.order || a.path.localeCompare(b.path))

/** The samples of a group in their turn; those that do not take the whole width come together, to share two columns. */
function runsOf(group: DesignGroup): (typeof samples)[] {
  const runs: (typeof samples)[] = []
  for (const sample of samples.filter(({ place }) => place.group === group)) {
    const last = runs.at(-1)
    if (last && !sample.place.wide && !last[0]!.place.wide) last.push(sample)
    else runs.push([sample])
  }
  return runs
}

/**
 * Every shared component on one screen, with when to use it. A new screen is put together from what is here,
 * and a piece that is missing is added to the components, with its sample beside it. It exists only while developing.
 */
export function DesignPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const groups = [
    ['foundations', t('Foundations'), t('The colours and the text sizes everything else is made of.')],
    ['structure', t('Structure'), t('What holds a screen and its blocks.')],
    ['actions', t('Actions'), t('What a person presses, and how what is not taken back is confirmed.')],
    ['forms', t('Forms'), t('The fields and the choices.')],
    ['feedback', t('Feedback and status'), t('How the screen says what happened and how things stand.')],
    ['data', t('Lists and data'), t('How a list is searched, paged and read, on a wide screen and on a phone.')],
    ['calendar', t('Calendar'), t('The month of the bookings.')],
  ] as const

  if (!me.can(Permission.BuildingWrite)) return <ErrorNote>{t('You do not have permission to do this.')}</ErrorNote>

  return (
    <Page>
      <PageHeader title={t('Components')} description={t('What the screens are made of, and when each piece is used.')}>
        <StatusTag tone="off">{t('Development only')}</StatusTag>
      </PageHeader>

      <Row spacing={3} alignItems="flex-start">
        <Column lg={3} xl={2} sx={{ position: { lg: 'sticky' }, top: { lg: 16 } }}>
        <Box component="nav" aria-label={t('On this screen')} sx={{ display: 'flex', gap: 0.5, overflowX: 'auto', flexDirection: { lg: 'column' } }}>
          {groups.map(([id, title]) => (
            <Link key={id} href={`#${id}`} underline="none" sx={{ whiteSpace: 'nowrap', borderRadius: 1, px: 1.5, py: 1, typography: 'body2', fontWeight: 600, color: 'text.secondary', '&:hover': { bgcolor: 'primary.soft', color: 'primary.main' } }}>{title}</Link>
          ))}
        </Box>
        </Column>

        <Column lg={9} xl={10}>
        <Stack spacing={5} sx={{ minWidth: 0 }}>
          {groups.map(([id, title, about]) => (
            <Group key={id} id={id} title={title} about={about}>
              {runsOf(id).map((run) => {
                const drawn = run.map(({ path, Example }) => <Example key={path} />)
                return run[0]!.place.wide ? drawn : <Columns key={run[0]!.path}>{drawn}</Columns>
              })}
            </Group>
          ))}
        </Stack>
        </Column>
      </Row>
    </Page>
  )
}
