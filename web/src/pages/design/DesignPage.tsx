import { Row as LayoutRow } from '../../components/design-system/row/Row'
import { Column } from '../../components/design-system/column/Column'
import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { MonthCalendar, noMarks, type DayMarks } from '../../components/design-system/month-calendar/MonthCalendar'
import { Icon, iconNames } from '../../components/design-system/icon/Icon'
import { currentMonth, todayISO } from '../../lib/dates'
import { initials, roleLabel } from '../../lib/labels'
import { Avatar } from '../../components/design-system/avatar/Avatar'
import { BarChart } from '../../components/design-system/bar-chart/BarChart'
import { LineChart } from '../../components/design-system/line-chart/LineChart'
import { chartColor, PieChart } from '../../components/design-system/pie-chart/PieChart'
import { DataTable } from '../../components/design-system/data-table/DataTable'
import { LinearProgress } from '../../components/design-system/linear-progress/LinearProgress'
import { Link as AppLink } from '../../components/design-system/link/Link'
import { Pagination } from '../../components/design-system/pagination/Pagination'
import { Pager, usePage } from '../../components/design-system/pager/Pager'
import { PeriodFilter, usePeriod } from '../../components/design-system/period-filter/PeriodFilter'
import { SearchField } from '../../components/design-system/search-field/SearchField'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { Tabs } from '../../components/design-system/tabs/Tabs'
import { AddButton } from '../../components/design-system/add-button/AddButton'
import { AddMenu } from '../../components/design-system/add-menu/AddMenu'
import { DayMark } from '../../components/design-system/day-mark/DayMark'
import { StepNav } from '../../components/design-system/step-nav/StepNav'
import { BottomSheet } from '../../components/design-system/bottom-sheet/BottomSheet'
import { Filters } from '../../components/design-system/filters/Filters'
import { FilterMenu, FilterTags } from '../../components/design-system/filter-menu/FilterMenu'
import { MessageBubble } from '../../components/design-system/message-bubble/MessageBubble'
import { Timeline } from '../../components/design-system/timeline/Timeline'
import { Lightbox } from '../../components/design-system/lightbox/Lightbox'
import { MoreMenu } from '../../components/design-system/more-menu/MoreMenu'
import { Segmented } from '../../components/design-system/segmented/Segmented'
import { WeekHours } from '../../components/design-system/week-hours/WeekHours'
import type { DayHours } from '../../lib/weekHours'
import { Accordion } from '../../components/design-system/accordion/Accordion'
import { Brand } from '../../components/design-system/brand/Brand'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Checkbox } from '../../components/design-system/checkbox/Checkbox'
import { Confirm } from '../../components/design-system/confirm/Confirm'
import { Done, useDone } from '../../components/design-system/done/Done'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorFallback } from '../../components/design-system/error-fallback/ErrorFallback'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Input } from '../../components/design-system/input/Input'
import { List } from '../../components/design-system/list/List'
import { ListGroup } from '../../components/design-system/list-group/ListGroup'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { ListRow } from '../../components/design-system/list-row/ListRow'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { PasswordInput } from '../../components/design-system/password-input/PasswordInput'
import { ProviderButton } from '../../components/design-system/provider-button/ProviderButton'
import { RadioGroup } from '../../components/design-system/radio-group/RadioGroup'
import { Ring } from '../../components/design-system/ring/Ring'
import { Select } from '../../components/design-system/select/Select'
import { Split } from '../../components/design-system/split/Split'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { Stepper } from '../../components/design-system/stepper/Stepper'
import { Tag } from '../../components/design-system/tag/Tag'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { ThemePicker } from '../../components/design-system/theme-picker/ThemePicker'
import { Tips } from '../../components/design-system/tips/Tips'
import { Tooltip } from '../../components/design-system/tooltip/Tooltip'
import { Group } from '../../components/features/design/Group'
import { Piece } from '../../components/features/design/Piece'
import { code } from '../../components/features/design/design'
import { Fact } from '../../components/features/design/Fact'
import { Columns } from '../../components/features/design/Columns'
import { Placeholder } from '../../components/features/design/Placeholder'
import { Row } from '../../components/features/design/Row'
import { phoneCorner } from '../../theme/theme'

/** A picture drawn here, so the example of the Lightbox asks nothing of the network. */
const sampleDrawing = `data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 480'><rect width='640' height='480' fill='lightgray'/><rect y='330' width='640' height='150' fill='gray'/><rect x='470' y='170' width='60' height='240' fill='darkgray'/><circle cx='320' cy='250' r='16' fill='steelblue'/><ellipse cx='320' cy='400' rx='120' ry='22' fill='slategray'/></svg>")}`

const corners = [['tag', 0.75], ['field', 1], ['box', 1.5], ['card', 2], ['full', 999], ['phone', phoneCorner]] as const

const steps = [0.5, 1, 1.5, 2, 2.5, 4] as const

/** The value a colour has now, which changes with the theme. */
function colourValue(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--mui-palette-${name.replaceAll('.', '-')}`).trim()
}

/**
 * Every shared component on one screen, with when to use it. A new screen is put together from what is here,
 * and a piece that is missing is added to the components and to this screen. It exists only while developing.
 */
export function DesignPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [done, setDone] = useDone(3000)
  const [confirmed, setConfirmed] = useDone(3000)
  const [period, setPeriod] = useState<'day' | 'shift'>('day')
  const [month, setMonth] = useState(currentMonth())
  const today = todayISO()
  const [day, setDay] = useState(today)
  const [sampleYear, setSampleYear] = useState(2026)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [role, setRole] = useState('')
  const [peoplePage, setPeoplePage] = usePage(role)
  const chosenPeriod = usePeriod(['month', 'thirty', 'previous', 'year'] as const, 'month')
  const [sheet, setSheet] = useState(false)
  const [who, setWho] = useState('')
  const [menuUrgent, setMenuUrgent] = useState(false)
  const [enlarged, setEnlarged] = useState(false)
  const [menuCategories, setMenuCategories] = useState<string[]>([])
  const [menuOrder, setMenuOrder] = useState('newest')
  const [filter, setFilter] = useState<'open' | 'progress' | 'closed' | 'all'>('open')
  const [week, setWeek] = useState<DayHours[]>([{ day: 'Monday', opens: '09:00', closes: '22:00' }, { day: 'Friday', opens: '19:00', closes: '01:00' }])
  const sample = currentMonth()
  const marks: Record<string, DayMarks> = {
    [`${sample}-05`]: { ...noMarks, confirmed: 1 },
    [`${sample}-12`]: { ...noMarks, waiting: 2, conflicts: 1 },
    [`${sample}-19`]: { ...noMarks, waiting: 1 },
    [`${sample}-24`]: { ...noMarks, draw: t('Christmas Eve') },
  }

  const colours = [
    [t('Surfaces'), ['background.default', 'background.paper', 'divider', 'rail.main', 'rail.glow']],
    [t('Text'), ['text.primary', 'text.secondary']],
    [t('Accent'), ['primary.main', 'primary.soft']],
    [t('Right'), ['success.main', 'success.soft']],
    [t('Attention'), ['warning.main', 'warning.dark', 'warning.soft']],
    [t('Failure'), ['error.main', 'error.soft']],
    [t('WhatsApp'), ['whatsapp.main', 'whatsapp.contrastText']],
    [t('Drawings of the public pages'), ['accent.blue.main', 'accent.orange.main', 'accent.cyan.main', 'accent.violet.main', 'accent.black.main']],
    [t('Mist of the public pages'), ['accent.blue.glow', 'accent.orange.glow', 'accent.cyan.glow', 'accent.violet.glow', 'accent.black.glow']],
  ] as const
  const sizes = [
    ['poster', 56, t('The opening of the site on a wide screen.')],
    ['hero', 40, t('The greeting of the home.')],
    ['display', 32, t('The name of a screen.')],
    ['headline', 28, t('The name of one item, on its own screen.')],
    ['heading', 22, t('A group of a screen, and a number that stands out.')],
    ['title', 17, t('The name of a card.')],
    ['body1', 15, t('Text. It is the size of everything that asks for none.')],
    ['body2', 14, t('Labels of fields, hints and second lines.')],
    ['caption', 13, t('Dates, tags and what comes with a line.')],
  ] as const
  const spaces = {
    0.5: t('Inside a small piece: an icon and its word, a tag.'),
    1: t('Between a label and its field, and between buttons side by side.'),
    1.5: t('Between cards, and above and below each item of a list.'),
    2: t('Between the fields of a form.'),
    2.5: t('Inside a card, and between the blocks of a screen.'),
    4: t('The margin of the screen on a wide display.'),
  }
  const cornerUse = {
    tag: t('Tags and small marks.'),
    field: t('Fields and notes of error.'),
    box: t('A box inside a card.'),
    card: t('Cards.'),
    full: t('Buttons, status and avatars.'),
    phone: t('A phone drawn on a public page.'),
  }
  const groups = [
    ['foundations', t('Foundations'), t('The colours and the text sizes everything else is made of.')],
    ['structure', t('Structure'), t('What holds a screen and its blocks.')],
    ['actions', t('Actions'), t('What a person presses, and how what is not taken back is confirmed.')],
    ['forms', t('Forms'), t('The fields and the choices.')],
    ['feedback', t('Feedback and status'), t('How the screen says what happened and how things stand.')],
    ['data', t('Lists and data'), t('How a list is searched, paged and read, on a wide screen and on a phone.')],
    ['calendar', t('Calendar'), t('The month of the bookings.')],
  ] as const
  const group = (id: (typeof groups)[number][0]) => { const [, title, about] = groups.find(([key]) => key === id)!; return { id, title, about } }

  if (!me.can(Permission.BuildingWrite)) return <ErrorNote>{t('You do not have permission to do this.')}</ErrorNote>

  return (
    <Page>
      <PageHeader title={t('Components')} description={t('What the screens are made of, and when each piece is used.')}>
        <StatusTag tone="off">{t('Development only')}</StatusTag>
      </PageHeader>

      <LayoutRow spacing={3} alignItems="flex-start">
        <Column lg={3} xl={2} sx={{ position: { lg: 'sticky' }, top: { lg: 16 } }}>
        <Box component="nav" aria-label={t('On this screen')} sx={{ display: 'flex', gap: 0.5, overflowX: 'auto', flexDirection: { lg: 'column' } }}>
          {groups.map(([id, title]) => (
            <Link key={id} href={`#${id}`} underline="none" sx={{ whiteSpace: 'nowrap', borderRadius: 1, px: 1.5, py: 1, typography: 'body2', fontWeight: 600, color: 'text.secondary', '&:hover': { bgcolor: 'primary.soft', color: 'primary.main' } }}>{title}</Link>
          ))}
        </Box>
        </Column>

        <Column lg={9} xl={10}>
        <Stack spacing={5} sx={{ minWidth: 0 }}>
          <Group {...group('foundations')}>
            <Piece names={t('Colours')} use={t('Colours have names and change by themselves in the dark theme. Green is right, yellow is attention, red is failure. The accent is never a status.')}>
              <LayoutRow columnSpacing={3} rowSpacing={2.5}>
                {colours.map(([family, names]) => (
                  <Column key={family} sm={6} xl={4}>
                    <Stack spacing={1}>
                      <Typography component="b" variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>{family}</Typography>
                      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', overflow: 'hidden', borderRadius: 1.5, border: 1, borderColor: 'divider' }}>
                        {names.map((name) => <Box component="li" key={name} sx={{ height: 56, flex: 1, bgcolor: name }} />)}
                      </Box>
                      <Stack component="ul" spacing={0.25} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                        {names.map((name) => (
                          <Box component="li" key={name} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, typography: 'caption' }}>
                            <code>{name}</code>
                            <Box component="code" sx={{ color: 'text.secondary' }}>{colourValue(name)}</Box>
                          </Box>
                        ))}
                      </Stack>
                    </Stack>
                  </Column>
                ))}
              </LayoutRow>
            </Piece>

<Piece names={t('Typography')} use={t('Two families, three weights and eight sizes with names. A screen never writes a size in pixels.')}>
              <LayoutRow spacing={2}>
                <Column sm={6} stretch>
                  <Stack spacing={0.5} sx={{ borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2 }}>
                    <Typography component="span" variant="hero" sx={{ lineHeight: 1 }}>Aa 0123</Typography>
                    <Box component="code" sx={code}>hero … title · Space Grotesk</Box>
                    <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{t('Titles and numbers that stand out.')}</Typography>
                  </Stack>
                </Column>
                <Column sm={6} stretch>
                  <Stack spacing={0.5} sx={{ borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2 }}>
                    <Typography component="span" variant="hero" sx={{ fontFamily: 'inherit', fontWeight: 400, lineHeight: 1 }}>Aa 0123</Typography>
                    <Box component="code" sx={code}>body1 … caption · Inter</Box>
                    <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{t('Everything else. It is the family of a text that asks for none.')}</Typography>
                  </Stack>
                </Column>
              </LayoutRow>
              <List dividers>
                {sizes.map(([name, px, use]) => (
                  <ListItem key={name}><Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
                    <Box component="code" sx={{ ...code, width: 144, flex: 'none' }}>{name} · {px}</Box>
                    <Typography component="span" variant={name} noWrap sx={{ minWidth: 0, flex: '1 1 224px', lineHeight: 1.25 }}>{t('Building management')}</Typography>
                    <Typography component="span" variant="body2" sx={{ width: { xs: '100%', xl: 256 }, color: 'text.secondary' }}>{use}</Typography>
                  </Box></ListItem>
                ))}
              </List>
              <List dividers>
                <Fact name="fontWeight 400"><Box component="span" sx={{ typography: 'body1', color: 'text.primary' }}>{t('Text.')}</Box></Fact>
                <Fact name="fontWeight 600"><Box component="span" sx={{ typography: 'body1', fontWeight: 600, color: 'text.primary' }}>{t('Labels, buttons and what stands out in a line.')}</Box></Fact>
                <Fact name="fontWeight 700"><Box component="span" sx={{ typography: 'body1', fontWeight: 700, color: 'text.primary' }}>{t('Titles and names of cards.')}</Box></Fact>
                <Fact name="lineHeight 1.45">{t('The line of a text.')}</Fact>
                <Fact name="lineHeight 1.25">{t('The line of a title, which may break in two.')}</Fact>
                <Fact name="lineHeight 1">{t('The line of a number that stands alone.')}</Fact>
              </List>
            </Piece>

            <Columns>
              <Piece names={t('Spacing')} use={t('Spaces go in steps of 4 pixels, and six steps do nearly everything. A screen never writes a space in pixels.')}>
                <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                  {steps.map((step) => (
                    <Box component="li" key={step} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box component="code" sx={{ ...code, width: 80, flex: 'none' }}>{step} · {step * 8}px</Box>
                      <Box component="span" sx={{ height: 16, flex: 'none', borderRadius: 0.75, bgcolor: 'primary.main', width: step * 8 }} />
                      <Typography component="span" variant="body2" sx={{ minWidth: 0, flex: 1, color: 'text.secondary' }}>{spaces[step]}</Typography>
                    </Box>
                  ))}
                </Stack>
              </Piece>

              <Piece names={t('Corners')} use={t('Corners have the name of what they round. The bigger the piece, the rounder its corner.')}>
                <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
                  {corners.map(([corner, radius]) => (
                    <Box component="li" key={corner} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box component="span" sx={{ height: 48, width: 80, flex: 'none', border: 2, borderColor: 'primary.main', bgcolor: 'primary.soft', borderRadius: radius }} />
                      <Stack component="span" sx={{ minWidth: 0 }}>
                        <Box component="code" sx={code}>borderRadius {radius} · {corner}</Box>
                        <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{cornerUse[corner]}</Typography>
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              </Piece>

              <Piece names="Icon" use={t('Icon draws an icon by its name, in the colour of the text around it. 16 beside a word, 22 in the menu. An icon never goes without words.')}>
                <LayoutRow component="ul" spacing={1.5}>
                  {iconNames.map((name) => (
                    <Column key={name} component="li" xs={6} sm={3} stretch>
                      <Stack spacing={0.75} sx={{ alignItems: 'center', borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 1.5, textAlign: 'center' }}>
                        <Icon name={name} />
                        <Box component="code" sx={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', typography: 'caption', color: 'text.secondary' }}>{name}</Box>
                      </Stack>
                    </Column>
                  ))}
                </LayoutRow>
              </Piece>

              <Piece names={t('Layout and depth')} use={t('How a screen sits on a display, and how one surface is told from another.')}>
                <List dividers>
                  <Fact name="100%">{t('Every screen takes the whole width, in columns. Only long text and short fields have a maximum width.')}</Fact>
                  <Fact name="md · 768px">{t('From here the menu goes to the side.')}</Fact>
                  <Fact name="lg · 1024px">{t('From here a screen may have two columns.')}</Fact>
                  <Fact name="xl · 1280px">{t('From here a grid of cards gets one more column.')}</Fact>
                  <Fact name="borderColor divider">{t('A line tells one surface from another. There are no shadows.')}</Fact>
                  <Fact name=":focus-visible">{t('What the keyboard is on gets a ring of 2 pixels in the accent colour.')}</Fact>
                </List>
              </Piece>
            </Columns>
          </Group>

          <Group {...group('structure')}>
            <Columns>
              <Piece names="Page, PageHeader, DetailHeader" use={t('Page holds a screen. PageHeader is its name, a line about it and its main action, as at the top of this one. DetailHeader is for the screen of one item, with the way back to the list.')}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('One main action for each screen, on the right of the name.')}</Typography>
      </Piece>
              <Piece names="Card, List, ListItem" use={t('Card is a block of the screen, with a name and one action; divider draws a line under the name. List with dividers puts things one under the other with a line between them.')}>
        <Card title={t('People')} action={{ label: t('Open the list'), to: '/people' }} divider>
          <List dividers>
            <ListItem><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><Avatar alt="">{initials('Marina Duarte')}</Avatar> Marina Duarte</Box></ListItem>
            <ListItem><Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><Avatar alt="">{initials('Paulo Reis')}</Avatar> Paulo Reis</Box></ListItem>
          </List>
        </Card>
      </Piece>
              <Piece names="ListRow, ListGroup" use={t('ListRow is a line of a list that opens something: another screen or, right below it, what it holds. It takes an icon or a date at the start, a part of the detail in red, for what is urgent or overdue, and a few words at the end of the detail, such as when it happened. Beside the item it opens, the row of that item stays lit. ListGroup puts rows under a thin band with a name and a count.')}>
        <Card title={t('To resolve')}>
          <List dividers aria-label={t('To resolve')}>
            <ListRow to="/tickets" start="MailOpen" title={t('Leak in the garage, space 12')} detail={t('Urgent request')} alert={t('answer by 13:41')} />
            <ListRow to="/accounts" start="Wallet" title={t('3 expenses without a receipt')} detail={t('In December')} />
            <ListRow to="/units" title={t('2 units without anyone')} detail={t('Nobody in these units can open a request yet.')} wrap />
            <ListRow to="/tickets" start="MailOpen" title={t('Inline on a wide screen: the detail keeps a column of its own and a long title is cut, whole in a balloon')} alert={t('answer by 13:41')} inline />
          </List>
        </Card>
        <Card title={t('Deadlines')}>
          <Stack spacing={1}>
            <ListGroup name={t('Late deadlines')} count={1}>
              <ListRow to="/commitments?tab=deadlines" start={{ day: '17', month: t('Dec') }} title={t('Refill of the fire extinguishers')} detail={t('Every year')} alert={t('overdue for 6 days')} />
            </ListGroup>
            <ListGroup name={t('Deadlines to do')} count={2}>
              <ListRow to="/commitments?tab=deadlines" start={{ day: '28', month: t('Dec') }} title={t('Maintenance of the lifts')} detail={t('Every month, in 5 days')} />
              <ListRow start={{ day: '8', month: t('Jan') }} title={t('Cleaning of the water tank')} detail={t('Opens right here')}>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('What the row holds shows under it, in the list, and the arrow turns down.')}</Typography>
              </ListRow>
            </ListGroup>
          </Stack>
        </Card>
        <Card title={t('Beside the open item')}>
          <List dividers aria-label={t('Beside the open item')}>
            <ListRow to="/design" title={t('Water off on Thursday, 9 to 12')} detail={t('The pump of the water tank goes through maintenance on Thursday.')} meta="09:12" current />
            <ListRow to="/notices" title={t('Assembly in January')} detail={t('The ordinary assembly is on the 20th of January, at 19:30.')} meta="04/12" />
          </List>
        </Card>
        <Card title={t('Summary of the month')}>
          <List dividers aria-label={t('Summary of the month')}>
            <ListRow to="/accounts" overline={t('How is the cash?')} title={t('R$ 69,850, 14% more than on 30/11')} detail={t('R$ 48,200 came in and R$ 39,750 went out.')} wrap />
            <ListRow to="/tickets" overline={t('Does the team answer in time?')} title={t('Yes, every answer of December')} detail={t('The agreed time is 8 working hours.')} wrap />
          </List>
        </Card>
      </Piece>
              <Piece names="EmptyState" use={t('What a list says when it has nothing, with the action that fills it. A screen does not stay blank.')}>
        <EmptyState action={<Button variant="outlined" color="inherit">{t('Add person')}</Button>}>{t('Nobody registered yet.')}</EmptyState>
      </Piece>
              <Piece names="Split" use={t('Two columns on a wide screen, the narrow one on the side named, and one column on a phone.')}>
        <Split side="right" aside={<Placeholder>aside</Placeholder>}>
          <Placeholder>children</Placeholder>
        </Split>
      </Piece>
              <Piece names="Row, Column" use={t('Row has 12 spans. A Column fills the row on a phone unless a smaller span is set.')}>
                <LayoutRow spacing={1.5}>
                  <Column sm={4}><Placeholder>sm 4</Placeholder></Column>
                  <Column sm={8}><Placeholder>sm 8</Placeholder></Column>
                </LayoutRow>
              </Piece>
            </Columns>
            <Piece names="Stepper" use={t('A stepper shows the order of a process that people read from start to finish.')}>
              <Stepper steps={[
                { title: t('First conversation'), text: t('Tell us about your condominium and what needs attention right now.') },
                { title: t('Proposal for the condominium'), text: t('We send a proposal with the scope of the service, the price and how the work will be organized.') },
              ]} />
            </Piece>
          </Group>

          <Group {...group('actions')}>
            <Columns>
              <Piece names="Button" use={t('The filled button (contained) is the main action, one for each screen or form. The outlined one is for the rest, and the red one is for what removes or closes. With to, it is a link to another screen that looks like a button.')}>
        <Row>
          <Button variant="contained">{t('Save')}</Button>
          <Button variant="outlined" color="inherit">{t('Cancel')}</Button>
          <Button variant="outlined" color="error">{t('Remove')}</Button>
          <Button variant="contained" disabled>{t('Sending…')}</Button>
          <Button to="/design" variant="outlined" color="inherit">{t('Open the list')}</Button>
        </Row>
      </Piece>
              <Piece names="Confirm" use={t('For what is not taken back: removing, closing, running a draw. The question takes the place of the button and no window opens over the screen. Escape goes back.')}>
        <Row>
          <Confirm label={t('Remove')} question={t('Residents will stop seeing this document.')} yes={t('Yes, remove it')} onConfirm={() => setConfirmed(t('Removed'))} />
        </Row>
        <Row>
          <Confirm as="link" label={t('Remove')} yes={t('Yes, remove it')} onConfirm={() => setConfirmed(t('Removed'))} />
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, borderRadius: 999, border: 1, borderColor: 'divider', py: 0.5, pl: 1.5, pr: 0.75, typography: 'body2' }}>
            Marina Duarte
            <Confirm as="icon" label="×" name={t('Remove')} yes={t('Yes, take it back')} onConfirm={() => setConfirmed(t('Removed'))} />
          </Box>
          {confirmed && <Done>{confirmed}</Done>}
        </Row>
      </Piece>
              <Piece names="ProviderButton" use={t('Signs in with an account of Apple or Facebook: a pill the width of the form, with the mark and the colours of the provider. Google draws its own button.')}>
        <Stack spacing={1.5}>
          <ProviderButton provider="apple" onClick={() => {}} />
          <ProviderButton provider="facebook" onClick={() => {}} />
        </Stack>
      </Piece>
            </Columns>
          </Group>

          <Group {...group('forms')}>
            <Columns>
              <Piece names="Field, Input, Textarea, Select" use={t('Input and Textarea go inside a Field, which gives them the label, the hint and the error. Select brings its own label. A screen never styles a field by hand.')}>
        <Field label={t('Name')} htmlFor="design-name" hint={t('As it is written on the door.')}>
          <Input id="design-name" placeholder="Marina Duarte" />
        </Field>
        <Field label={t('E-mail')} htmlFor="design-mail" error={t('Enter a valid e-mail.')}>
          <Input id="design-mail" aria-invalid defaultValue="marina@" />
        </Field>
        <Select id="design-unit" label={t('Unit')} defaultValue="302" options={[{ value: '301', label: '301' }, { value: '302', label: '302' }]} />
        <Field label={t('Note')} htmlFor="design-note">
          <Textarea id="design-note" rows={2} />
        </Field>
      </Piece>
              <Piece names="PasswordInput" use={t('The Input of a password: hidden as it is typed, with a button at the end that shows it. What is typed is never trimmed.')}>
        <Field label={t('Password')} htmlFor="design-password">
          <PasswordInput id="design-password" autoComplete="new-password" />
        </Field>
      </Piece>
              <Piece names="Tooltip" use={t('Tooltip says more about a control while the pointer or the keyboard is on it, such as why it does nothing yet. A Field takes such a small action at the end of the line of its label.')}>
        <Field label={t('Password')} htmlFor="design-password-forgot" action={(
          <Tooltip title={t('Coming soon.')}>
            <Link component="button" type="button" aria-disabled="true" underline="none" sx={{ typography: 'body2', color: 'text.disabled', cursor: 'default' }}>
              {t('Create or change the password')}
            </Link>
          </Tooltip>
        )}>
          <PasswordInput id="design-password-forgot" autoComplete="current-password" />
        </Field>
      </Piece>
              <Piece names="ThemePicker" use={t('The look of the site: the one of the system, light or dark. It applies at once and stays on this device. It sits on My account; the menu of the person has it too.')}>
        <ThemePicker />
              </Piece>
              <Piece names="Accordion" use={t('An accordion lets people open the answer they want to read. The native version also works on a static page.')}>
        <Accordion title={t('Does the resident need to install an app?')} native>
          {t('No. The resident talks to the building through WhatsApp: opens requests, reads the notices and asks about the building.')}
        </Accordion>
              </Piece>
              <Piece names="Checkbox, RadioGroup" use={t('Checkbox is a yes or no. RadioGroup is one choice among a few, all in sight; with many choices, use Select.')}>
        <Checkbox label={t('The management team confirms each booking.')} defaultChecked />
        <RadioGroup name="design-period" label={t('Length of a booking')} row value={period} onChange={(_, value) => setPeriod(value as 'day' | 'shift')}
          options={[{ value: 'day', label: t('Whole day') }, { value: 'shift', label: t('By shift') }]} />
      </Piece>
            </Columns>
          </Group>

          <Group {...group('feedback')}>
            <Columns>
              <Piece names="Done, useDone, ErrorNote, Loading" use={t('Done says that it worked, beside the button pressed, and leaves by itself. ErrorNote says what failed and stays. Loading holds the place while the data comes.')}>
        <Row>
          <Button variant="outlined" color="inherit" onClick={() => setDone(t('Saved'))}>{t('Save')}</Button>
          {done && <Done>{done}</Done>}
        </Row>
        <ErrorNote>{t('Something went wrong. Try again.')}</ErrorNote>
        <Loading />
      </Piece>
              <Piece names="Tips" use={t('Tips about the panel over the photos beside the sign-in, one at a time: they turn by themselves, hold while pointed at or under the keyboard, and the button goes to the next one. On a phone one tip shows for the visit, and none turns when the device asks for less motion.')}>
        <Box sx={{ borderRadius: 1.5, bgcolor: 'rail.main', color: 'rail.contrastText', p: 2.5 }}>
          <Tips tips={[
            { where: t('Notices'), text: t('A tip says in one line what a screen of the panel does for the building.') },
            { where: t('Components'), text: t('Each screen is put together from the pieces on this page.') },
          ]} />
        </Box>
      </Piece>
              <Piece names="ErrorFallback" use={t('What shows in the place of a screen that failed to draw: the menu stays and the screen can be drawn again. When the whole site fails, it offers to reload the page.')}>
        <ErrorFallback scope="page" onRecover={() => {}} />
      </Piece>
              <Piece names="Brand" use={t('The name of the service, over two lines, at the top of the public pages and of the sign-in. A page about one product shows it beside the name.')}>
        <Row>
          <Brand />
          <Brand product={t('For condominiums')} />
        </Row>
      </Piece>
              <Piece names="StatusTag, Tag" use={t('StatusTag says how something stands, always with words: right, attention, failure, or not judged. Tag is a neutral label, with no state.')}>
        <Row>
          <StatusTag tone="good">{t('Filled in')}</StatusTag>
          <StatusTag tone="wait">{t('To fill in')}</StatusTag>
          <StatusTag tone="bad">{t('Overdue')}</StatusTag>
          <StatusTag tone="off">{t('Nothing to measure')}</StatusTag>
          <Tag>PDF</Tag>
        </Row>
      </Piece>
              <Piece names="Ring, Avatar" use={t('Ring draws a share from 0 to 100, in the colour of its state. Avatar stands for a person, with the initials.')}>
        <Row>
          <Ring percent={96} />
          <Ring percent={72} />
          <Ring percent={40} />
          <Ring percent={null} />
          <Avatar alt="Marina Duarte">{initials('Marina Duarte')}</Avatar>
          <Avatar alt="Paulo Reis">{initials('Paulo Reis')}</Avatar>
        </Row>
      </Piece>
            </Columns>
          </Group>

          <Group {...group('data')}>
            <Columns>
              <Piece names="SearchField, Pagination" use={t('SearchField filters a list as the person types, with a button to clear it. Pagination goes through a long list, ten or fifty at a time.')}>
        <SearchField label={t('Search')} value={search} onChange={setSearch} />
        <Pagination label={t('Pages')} count={5} page={page} onChange={(_, next) => setPage(next)} />
      </Piece>
              <Piece names="Pager, usePage, PeriodFilter, usePeriod" use={t('Pager ends a long list, twenty lines at a time: which lines are shown, the numbers of the pages and the arrows, or "1 of 28" between the arrows on a phone. usePage goes back to the first page when the filter or the search changes. PeriodFilter picks the period a screen adds up, ready or set by hand, and usePeriod keeps it in the address. A Select with hideLabel is a filter over a list.')}>
        <PeriodFilter {...chosenPeriod} options={[
          { value: 'month', label: t('This month'), detail: t('1 to 23 December') }, { value: 'thirty', label: t('30 days'), detail: t('24 November to 23 December') },
          { value: 'previous', label: t('Last month'), detail: t('1 to 30 November') }, { value: 'year', label: t('This year'), detail: t('January to December') },
        ]} />
        <Box sx={{ maxWidth: 220 }}>
          <Select id="design-role" label={t('Role')} hideLabel value={role} onChange={setRole}
            options={[{ value: '', label: t('All roles') }, { value: 'resident', label: t('Resident') }, { value: 'counselor', label: t('Board member') }]} />
        </Box>
        <Pager label={t('Pages of the people')} page={peoplePage} total={role === '' ? 554 : 61} onChange={setPeoplePage} />
      </Piece>
              <Piece names="FilterMenu, FilterTags" use={t('FilterMenu keeps the filters of a narrow list in a menu behind a button beside the search: what is on or off is marked right there, what has choices opens them beside it, and the menu stays open while the list changes. On a phone it comes up from below. FilterTags shows each filter that is on in a tag that one touch takes away.')}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SearchField label={t('Search')} value={search} onChange={setSearch} />
          <FilterMenu label={t('Filters')} active={Number(menuUrgent) + menuCategories.length} clearLabel={t('Clear filters')}
            onClear={() => { setMenuUrgent(false); setMenuCategories([]) }} items={[
              { kind: 'toggle', id: 'urgent', icon: 'Exclamation', label: t('Urgent requests'), checked: menuUrgent, onChange: setMenuUrgent },
              { kind: 'choice', id: 'category', icon: 'Folder', label: t('Category'), multiple: true, value: menuCategories, onChange: setMenuCategories,
                options: [{ value: 'maintenance', label: t('Maintenance') }, { value: 'documents', label: t('Documents') }] },
              { kind: 'choice', id: 'order', icon: 'Sort', label: t('Order'), required: true, separated: true, value: [menuOrder], onChange: ([value]) => setMenuOrder(value ?? 'newest'),
                options: [{ value: 'newest', label: t('Newest first') }, { value: 'oldest', label: t('Oldest first') }] },
            ]} />
        </Box>
        <FilterTags label={t('Filters on')} removeLabel={(name) => t('Remove the filter {{name}}', { name })} clearLabel={t('Clear filters')}
          onClear={() => { setMenuUrgent(false); setMenuCategories([]) }}
          tags={[
            ...(menuUrgent ? [{ id: 'urgent', label: t('Urgent requests'), onRemove: () => setMenuUrgent(false) }] : []),
            ...menuCategories.map((value) => ({ id: value, label: value === 'maintenance' ? t('Maintenance') : t('Documents'), onRemove: () => setMenuCategories(menuCategories.filter((c) => c !== value)) })),
          ]} />
      </Piece>
              <Piece names="MessageBubble" use={t('MessageBubble is one message of a conversation: who asks on the left, who answers on the right, each balloon with who wrote it, when and what. The colour and the side are never the only sign: the name and a word such as "Automatic" say who speaks.')}>
        <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <MessageBubble side="left" tone="paper" avatar={<Avatar alt="">{initials('Bruno Reis')}</Avatar>} author="Bruno Reis" when={t('yesterday')}>
            <Typography>{t('Water is dripping on parking space 12.')}</Typography>
          </MessageBubble>
          <MessageBubble side="right" tone="accent" avatar={<Avatar alt=""><Icon name="Sparkle" size={18} /></Avatar>} author={t('Assistant')} tag={<Tag>{t('Automatic')}</Tag>} when={t('yesterday')}>
            <Typography>{t('I opened request 1042 and told the team.')}</Typography>
          </MessageBubble>
          <MessageBubble side="right" tone="soft" avatar={<Avatar alt="">{initials('Paula Teixeira')}</Avatar>} author={`Paula Teixeira · ${roleLabel('Manager')}`} when={t('today')}>
            <Typography>{t('The plumber comes tomorrow morning.')}</Typography>
          </MessageBubble>
        </Box>
      </Piece>
              <Piece names="Timeline" use={t('Timeline tells what happened to something, from the oldest event to the newest, each with who did it and when. The last mark is where things stand.')}>
        <Timeline label={t('Progress')} items={[
          { id: 'opened', title: t('Opened as urgent'), detail: `Bruno Reis · ${t('yesterday')}` },
          { id: 'alerted', title: t('Team alerted by e-mail'), detail: t('yesterday') },
          { id: 'answered', title: t('First answer'), detail: `Paula Teixeira · ${t('today')}` },
        ]} />
      </Piece>
              <Piece names="Lightbox" use={t('Lightbox enlarges a picture over the screen with one touch and closes with another, with the button or with Esc. It only shows: what asks for a decision stays in the screen, with Confirm.')}>
        <Box><Button variant="outlined" color="inherit" onClick={() => setEnlarged(true)}>{t('Enlarge the picture')}</Button></Box>
        <Lightbox open={enlarged} src={sampleDrawing} alt={t('A drawing of a garage')} closeLabel={t('Close')} onClose={() => setEnlarged(false)} />
      </Piece>
              <Piece names="DataTable" use={t('A table for a wide screen, with a caption for screen readers. On a phone the same rows become a list. With group, each run of rows comes under a line with its name, such as the day.')}>
        <DataTable caption={t('Units')} getRowId={(row) => row.unit} group={(row) => t('Block {{block}}', { block: row.block })}
          columns={[{ id: 'unit', header: t('Unit'), renderCell: (row) => row.unit, rowHeader: true }, { id: 'people', header: t('People'), renderCell: (row) => row.people, align: 'right' }]}
          rows={[{ block: 'A', unit: '101', people: 2 }, { block: 'A', unit: '102', people: 1 }, { block: 'B', unit: '201', people: 3 }]} />
      </Piece>
              <Piece names="Tabs" use={t('Parts of one screen that are not seen at the same time, such as the queue and the day of the bookings.')}>
        <Tabs label={t('Bookings')} items={[{ value: 'queue', label: t('To approve'), content: <Typography variant="body2">{t('The requests waiting for an answer.')}</Typography> }, { value: 'day', label: t('Day'), content: <Typography variant="body2">{t('The bookings of the day picked.')}</Typography> }]} />
      </Piece>
              <Piece names="Segmented, MoreMenu" use={t('Segmented joins a few choices in one bar, one always picked, such as the filters over a list. MoreMenu keeps the actions of an item that are not used every time behind three dots; what is not taken back still asks with Confirm.')}>
        <Segmented label={t('Filter by status')} value={filter} onChange={setFilter} options={[
          { value: 'open', label: t('Open requests'), count: 4 }, { value: 'progress', label: t('In progress'), count: 3 },
          { value: 'closed', label: t('Closed requests') }, { value: 'all', label: t('All') },
        ]} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Protocol {{number}}', { number: 41 })}</Typography>
          <Box sx={{ ml: 'auto' }}><MoreMenu label={t('More actions')} items={[{ label: t('Close the request'), onClick: () => {} }]} /></Box>
        </Box>
      </Piece>
              <Piece names="WeekHours" use={t('WeekHours tells the hours of a week day by day: the switch turns the day on, the two times say when it opens and closes, and on a wide screen the bar shows where the hours fall from 0h to 24h. Closing at or before the opening is closing on the next day.')}>
        <WeekHours label={t('Days and hours')} closedLabel={t('Closed on this day')} value={week} onChange={setWeek} />
      </Piece>
              <Piece names="AddButton" use={t('AddButton is the action that creates something on a screen: the button with its text on a wide screen, a round plus above the bar of the menu on a phone. One for each screen, and it leaves the phone while a form or an item is open.')}>
        {/* The frame holds the round button inside the sample, as the screen of a phone would. */}
        <Box sx={{ position: 'relative', transform: 'translateZ(0)', minHeight: { xs: 160, md: 0 }, display: 'flex', alignItems: 'start' }}>
          <AddButton label={t('Add deadline')} onClick={() => {}} />
        </Box>
      </Piece>
              <Piece names="AddMenu" use={t('AddMenu is the AddButton of a screen that creates in more than one way: the ways open in a menu under the button on a wide screen and in a sheet from below on a phone, each with a line on what it does.')}>
        <Box sx={{ position: 'relative', transform: 'translateZ(0)', minHeight: { xs: 160, md: 0 }, display: 'flex', alignItems: 'start' }}>
          <AddMenu label={t('Add units')} items={[
            { label: t('One unit'), detail: t('Tower and number. The resident can be registered right after.'), icon: 'Building', to: '/design' },
            { label: t('Several at once'), detail: t('From the first to the last, in one or more towers.'), icon: 'Add', to: '/design' },
          ]} />
        </Box>
      </Piece>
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
              <Piece names="Filters, BottomSheet" use={t('Filters keeps the filters of a list beside its search: in a row on a wide screen, behind a button with the number of filters on and in a sheet from below on a phone. BottomSheet is that sheet, for anything a phone opens over the screen; it closes on a tap outside it or on Escape.')}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'end', gap: 1.5 }}>
          <SearchField label={t('Search')} value={search} onChange={setSearch} />
          <Filters label={t('Filters')} active={who ? 1 : 0} result={t('See {{count}} records', { count: who ? 12 : 56 })}>
            <Select label={t('Who')} value={who} onChange={setWho} fullWidth={false}
              options={[{ value: '', label: t('Everyone') }, { value: 'team', label: t('The team') }]} />
          </Filters>
        </Box>
        <Box><Button variant="outlined" color="inherit" onClick={() => setSheet(true)}>{t('Open the sheet')}</Button></Box>
        <BottomSheet open={sheet} onClose={() => setSheet(false)} label={t('Period')} title={t('Period')}
          action={<Button variant="contained" onClick={() => setSheet(false)}>{t('Close')}</Button>}>
          <Typography variant="body2" sx={{ px: 0.5 }}>{t('The content scrolls, and what is at the foot stays in sight.')}</Typography>
        </BottomSheet>
      </Piece>
              <Piece names="Skeleton, LinearProgress, Link" use={t('Skeleton holds the shape of a list while it loads. LinearProgress shows how far a share has gone. Link takes to another screen inside a text.')}>
        <Skeleton rows={2} label={t('Loading')} />
        <LinearProgress label={t('Paid')} variant="determinate" value={70} />
        <AppLink to="/design">{t('See the month')}</AppLink>
      </Piece>
            </Columns>
            <Piece names="BarChart" use={t('Compares a few amounts side by side, such as the requests opened and closed each week. The numbers are also in a table for who cannot see the bars.')}>
        <BarChart title={t('Requests by week')} dataLabel={t('See the numbers')} categoryLabel={t('Week')}
          series={[{ id: 'opened', label: t('Opened') }, { id: 'closed', label: t('Closed') }]}
          data={[{ category: '1', values: { opened: 6, closed: 4 } }, { category: '2', values: { opened: 3, closed: 5 } }, { category: '3', values: { opened: 4, closed: 4 } }]} />
      </Piece>
            <Piece names="LineChart" use={t('Follows one amount over time, such as the balance at the end of each month. Below zero the line can turn red, and the numbers are also in a table.')}>
        <LineChart title={t('Balance at the end of each month')} dataLabel={t('See the numbers')} categoryLabel={t('Month')}
          series={[{ id: 'balance', label: t('Balance') }]} splitAtZero={{ below: 'var(--mui-palette-error-main)', above: 'var(--mui-palette-text-primary)' }}
          data={[{ category: '1', values: { balance: -20 } }, { category: '2', values: { balance: 15 } }, { category: '3', values: { balance: 40 } }]} />
      </Piece>
            <Piece names="LineChart, broken line and mark" use={t('A series can be a broken line, for what is expected and not yet known, and one category can take an upright line with a few words, such as today. A count starts its axis at zero.')}>
        <LineChart title={t('Balance at the end of each month')} dataLabel={t('See the numbers')} categoryLabel={t('Month')} dashed={['expected']} mark={{ category: '3', label: t('Today') }}
          series={[{ id: 'balance', label: t('Balance'), color: chartColor('blue') }, { id: 'expected', label: t('Expected'), color: chartColor('blue') }]}
          data={[{ category: '1', values: { balance: 20 } }, { category: '2', values: { balance: 35 } }, { category: '3', values: { balance: 30, expected: 30 } }, { category: '4', values: { expected: 42 } }]} />
      </Piece>
            <Piece names="PieChart" use={t('Shows the parts of a whole. With a number in the middle it becomes a ring, each part in a colour of the charts of the theme, which names the part and never says how it stands. The numbers are also in a table.')}>
        <PieChart title={t('Requests by subject')} dataLabel={t('See the numbers')} categoryLabel={t('Subject')} valueLabel={t('Requests')}
          center={{ value: '82%', label: t('without the team') }}
          data={[{ id: 'a', label: t('Maintenance'), value: 9, tone: 'blue' }, { id: 'b', label: t('Bookings'), value: 6, tone: 'teal' }, { id: 'c', label: t('Documents and notices'), value: 3, tone: 'purple' }, { id: 'd', label: t('Became a request'), value: 3, tone: 'orange' }, { id: 'e', label: t('No answer'), value: 1, tone: 'grey' }]} />
      </Piece>
          </Group>

          <Group {...group('calendar')}>
            <Piece names="MonthCalendar" use={t('A month with what each day holds. Each mark has a dot and words, so no state is told by colour alone.')}>
        <MonthCalendar month={month} onMonth={setMonth} marks={marks} selected={day} onSelect={setDay} today={today} />
      </Piece>
          </Group>
        </Stack>
        </Column>
      </LayoutRow>
    </Page>
  )
}
