import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Permission } from '../api/types'
import { useCurrentUser } from '../app/me'
import { MonthCalendar, noMarks, type DayMarks } from '../components/composed/MonthCalendar'
import * as icons from '../components/icons'
import { currentMonth, todayISO } from '../lib/dates'
import { Avatar } from '../components/base/Avatar'
import { Button, LinkButton } from '../components/base/Button'
import { Card, CardLink } from '../components/base/Card'
import { Checkbox } from '../components/base/Checkbox'
import { Confirm } from '../components/composed/Confirm'
import { Done, useDone } from '../components/base/Done'
import { EmptyState } from '../components/composed/EmptyState'
import { ErrorFallback } from '../components/composed/ErrorFallback'
import { ErrorNote } from '../components/base/ErrorNote'
import { Field } from '../components/base/Field'
import { Input } from '../components/base/Input'
import { List, ListItem } from '../components/base/List'
import { Loading } from '../components/base/Loading'
import { Page } from '../components/base/Page'
import { PageHeader } from '../components/composed/PageHeader'
import { RadioGroup } from '../components/base/RadioGroup'
import { Ring } from '../components/base/Ring'
import { Select } from '../components/base/Select'
import { Split } from '../components/composed/Split'
import { StatusTag } from '../components/base/StatusTag'
import { Tag } from '../components/base/Tag'
import { Textarea } from '../components/base/Textarea'
import { ThemePicker } from '../components/composed/ThemePicker'
const corners = [['tag', 0.75], ['field', 1], ['box', 1.5], ['card', 2], ['full', 999]] as const
const steps = [0.5, 1, 1.5, 2, 2.5, 4] as const

/** A name in code, small and set apart from the text. */
const code = { fontFamily: 'monospace', typography: 'caption', fontWeight: 600 } as const

/** A fact of the system on one line: its name in code, and what it is for. */
function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <ListItem sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
      <Box component="code" sx={{ ...code, width: 176, flex: 'none' }}>{name}</Box>
      <Typography component="span" variant="body2" sx={{ minWidth: 0, flex: '1 1 224px', color: 'text.secondary' }}>{children}</Typography>
    </ListItem>
  )
}

/** The value a colour has now, which changes with the theme. */
function colourValue(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--mui-palette-${name.replace('.', '-')}`).trim()
}

/** A group of the reference, which the index on the side points to. */
function Group({ id, title, about, children }: { id: string; title: string; about: string; children: ReactNode }) {
  return (
    <Stack component="section" id={id} aria-labelledby={`${id}-title`} spacing={1.5} sx={{ scrollMarginTop: 16 }}>
      <Box sx={{ borderBottom: 1, borderColor: 'divider', pb: 1 }}>
        <Typography id={`${id}-title`} variant="heading" component="h2" sx={{ fontWeight: 700 }}>{title}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{about}</Typography>
      </Box>
      {children}
    </Stack>
  )
}

/** One piece of the reference: the components by name, when each is used, and how they look, on a stage of their own. */
function Piece({ names, use, children }: { names: string; use: string; children: ReactNode }) {
  return (
    <Box component="article" sx={{ mb: 1.5, breakInside: 'avoid', overflow: 'hidden', borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
      <Stack spacing={1} sx={{ p: 2.5 }}>
        <Box component="h3" sx={{ m: 0, display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
          {names.split(', ').map((name) => (
            <Box component="code" key={name} sx={{ borderRadius: 0.75, bgcolor: 'primary.soft', color: 'primary.main', px: 1, py: 0.25, typography: 'body2', fontFamily: 'monospace', fontWeight: 600 }}>{name}</Box>
          ))}
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{use}</Typography>
      </Stack>
      <Stack spacing={2} sx={{ borderTop: 1, borderColor: 'divider', bgcolor: 'background.default', p: 2.5 }}>{children}</Stack>
    </Box>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>{children}</Box>
}

/** Two columns of pieces on a wide screen. */
function Columns({ children }: { children: ReactNode }) {
  return <Box sx={{ columnCount: { xl: 2 }, columnGap: 1.5 }}>{children}</Box>
}

/** A dashed box that stands for some content in a sample of a layout. */
function Placeholder({ children }: { children: ReactNode }) {
  return <Typography variant="body2" sx={{ borderRadius: 1.5, border: '1px dashed', borderColor: 'divider', p: 1.5, color: 'text.secondary' }}>{children}</Typography>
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
  const sample = currentMonth()
  const marks: Record<string, DayMarks> = {
    [`${sample}-05`]: { ...noMarks, confirmed: 1 },
    [`${sample}-12`]: { ...noMarks, waiting: 2, conflicts: 1 },
    [`${sample}-19`]: { ...noMarks, waiting: 1 },
    [`${sample}-24`]: { ...noMarks, draw: t('Christmas Eve') },
  }

  const colours = [
    [t('Surfaces'), ['background.default', 'background.paper', 'divider', 'rail.main']],
    [t('Text'), ['text.primary', 'text.secondary']],
    [t('Accent'), ['primary.main', 'primary.soft']],
    [t('Right'), ['success.main', 'success.soft']],
    [t('Attention'), ['warning.main', 'warning.dark', 'warning.soft']],
    [t('Failure'), ['error.main', 'error.soft']],
  ] as const
  const sizes = [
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
  }
  const groups = [
    ['foundations', t('Foundations'), t('The colours and the text sizes everything else is made of.')],
    ['structure', t('Structure'), t('What holds a screen and its blocks.')],
    ['actions', t('Actions'), t('What a person presses, and how what is not taken back is confirmed.')],
    ['forms', t('Forms'), t('The fields and the choices.')],
    ['feedback', t('Feedback and status'), t('How the screen says what happened and how things stand.')],
    ['calendar', t('Calendar'), t('The month of the bookings.')],
  ] as const
  const group = (id: (typeof groups)[number][0]) => { const [, title, about] = groups.find(([key]) => key === id)!; return { id, title, about } }

  if (!me.can(Permission.BuildingWrite)) return <ErrorNote>{t('You do not have permission to do this.')}</ErrorNote>

  return (
    <Page>
      <PageHeader title={t('Components')} description={t('What the screens are made of, and when each piece is used.')}>
        <StatusTag tone="off">{t('Development only')}</StatusTag>
      </PageHeader>

      <Box sx={{ display: 'grid', alignItems: 'start', gap: 3, gridTemplateColumns: { lg: '180px minmax(0,1fr)' } }}>
        <Box component="nav" aria-label={t('On this screen')} sx={{ display: 'flex', gap: 0.5, overflowX: 'auto', position: { lg: 'sticky' }, top: { lg: 16 }, flexDirection: { lg: 'column' } }}>
          {groups.map(([id, title]) => (
            <Link key={id} href={`#${id}`} underline="none" sx={{ whiteSpace: 'nowrap', borderRadius: 1, px: 1.5, py: 1, typography: 'body2', fontWeight: 600, color: 'text.secondary', '&:hover': { bgcolor: 'primary.soft', color: 'primary.main' } }}>{title}</Link>
          ))}
        </Box>

        <Stack spacing={5} sx={{ minWidth: 0 }}>
          <Group {...group('foundations')}>
            <Piece names={t('Colours')} use={t('Colours have names and change by themselves in the dark theme. Green is right, yellow is attention, red is failure. The accent is never a status.')}>
              <Box sx={{ display: 'grid', columnGap: 3, rowGap: 2.5, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' } }}>
                {colours.map(([family, names]) => (
                  <Stack key={family} spacing={1}>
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
                ))}
              </Box>
            </Piece>

<Piece names={t('Typography')} use={t('Two families, three weights and eight sizes with names. A screen never writes a size in pixels.')}>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' } }}>
                <Stack spacing={0.5} sx={{ borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2 }}>
                  <Typography component="span" variant="hero" sx={{ lineHeight: 1 }}>Aa 0123</Typography>
                  <Box component="code" sx={code}>hero … title · Space Grotesk</Box>
                  <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{t('Titles and numbers that stand out.')}</Typography>
                </Stack>
                <Stack spacing={0.5} sx={{ borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2 }}>
                  <Typography component="span" variant="hero" sx={{ fontFamily: 'inherit', fontWeight: 400, lineHeight: 1 }}>Aa 0123</Typography>
                  <Box component="code" sx={code}>body1 … caption · Inter</Box>
                  <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{t('Everything else. It is the family of a text that asks for none.')}</Typography>
                </Stack>
              </Box>
              <List>
                {sizes.map(([name, px, use]) => (
                  <ListItem key={name} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
                    <Box component="code" sx={{ ...code, width: 144, flex: 'none' }}>{name} · {px}</Box>
                    <Typography component="span" variant={name} noWrap sx={{ minWidth: 0, flex: '1 1 224px', lineHeight: 1.25 }}>{t('Building management')}</Typography>
                    <Typography component="span" variant="body2" sx={{ width: { xs: '100%', xl: 256 }, color: 'text.secondary' }}>{use}</Typography>
                  </ListItem>
                ))}
              </List>
              <List>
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

              <Piece names={t('Icons')} use={t('Icons are drawn in line and take the colour of the text around them. 16 beside a word, 22 in the menu. An icon never goes without words.')}>
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, minmax(0, 1fr))' } }}>
                  {Object.entries(icons).map(([name, Icon]) => (
                    <Stack component="li" key={name} spacing={0.75} sx={{ alignItems: 'center', borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 1.5, textAlign: 'center' }}>
                      <Icon width={22} height={22} />
                      <Box component="code" sx={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', typography: 'caption', color: 'text.secondary' }}>{name}</Box>
                    </Stack>
                  ))}
                </Box>
              </Piece>

              <Piece names={t('Layout and depth')} use={t('How a screen sits on a display, and how one surface is told from another.')}>
                <List>
                  <Fact name="maxWidth 820px">{t('A screen read or filled in from top to bottom: a form, one item.')}</Fact>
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
              <Piece names="Card, CardLink, List, ListItem" use={t('Card is a block of the screen, with a name and one action. List puts things one under the other with a line between them.')}>
        <Card title={t('People')} action={<CardLink to="/people">{t('Open the list')}</CardLink>}>
          <List>
            <ListItem sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><Avatar name="Marina Duarte" /> Marina Duarte</ListItem>
            <ListItem sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><Avatar name="Paulo Reis" /> Paulo Reis</ListItem>
          </List>
        </Card>
      </Piece>
              <Piece names="EmptyState" use={t('What a list says when it has nothing, with the action that fills it. A screen does not stay blank.')}>
        <EmptyState action={<Button variant="ghost">{t('Add person')}</Button>}>{t('Nobody registered yet.')}</EmptyState>
      </Piece>
              <Piece names="Split" use={t('Two columns on a wide screen, the narrow one on the side named, and one column on a phone.')}>
        <Split side="right" aside={<Placeholder>aside</Placeholder>}>
          <Placeholder>children</Placeholder>
        </Split>
      </Piece>
            </Columns>
          </Group>

          <Group {...group('actions')}>
            <Columns>
              <Piece names="Button, LinkButton" use={t('The filled button is the main action, one for each screen or form. The outlined one is for the rest. The red one is for what removes or closes. LinkButton is a link to another screen that looks like a button.')}>
        <Row>
          <Button>{t('Save')}</Button>
          <Button variant="ghost">{t('Cancel')}</Button>
          <Button variant="danger">{t('Remove')}</Button>
          <Button disabled>{t('Sending…')}</Button>
          <LinkButton to="/design" variant="ghost">{t('Open the list')}</LinkButton>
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
            </Columns>
          </Group>

          <Group {...group('forms')}>
            <Columns>
              <Piece names="Field, Input, Select, Textarea" use={t('Every field goes inside a Field, which gives it the label, the hint and the error. A screen never styles a field by hand.')}>
        <Field label={t('Name')} htmlFor="design-name" hint={t('As it is written on the door.')}>
          <Input id="design-name" placeholder="Marina Duarte" />
        </Field>
        <Field label={t('E-mail')} htmlFor="design-mail" error={t('Enter a valid e-mail.')}>
          <Input id="design-mail" aria-invalid defaultValue="marina@" />
        </Field>
        <Field label={t('Unit')} htmlFor="design-unit">
          <Select id="design-unit" defaultValue="302"><option>301</option><option>302</option></Select>
        </Field>
        <Field label={t('Note')} htmlFor="design-note">
          <Textarea id="design-note" rows={2} />
        </Field>
      </Piece>
              <Piece names="ThemePicker" use={t('The look of the site: the one of the system, light or dark. It applies at once and stays on this device. It sits in the header, and in More on a phone.')}>
        <ThemePicker />
              </Piece>
              <Piece names="Checkbox, RadioGroup" use={t('Checkbox is a yes or no. RadioGroup is one choice among a few, all in sight; with many choices, use Select.')}>
        <Checkbox defaultChecked>{t('The management team confirms each booking.')}</Checkbox>
        <RadioGroup name="design-period" value={period} onChange={setPeriod} options={[['day', t('Whole day')], ['shift', t('By shift')]]} />
      </Piece>
            </Columns>
          </Group>

          <Group {...group('feedback')}>
            <Columns>
              <Piece names="Done, useDone, ErrorNote, Loading" use={t('Done says that it worked, beside the button pressed, and leaves by itself. ErrorNote says what failed and stays. Loading holds the place while the data comes.')}>
        <Row>
          <Button variant="ghost" onClick={() => setDone(t('Saved'))}>{t('Save')}</Button>
          {done && <Done>{done}</Done>}
        </Row>
        <ErrorNote>{t('Something went wrong. Try again.')}</ErrorNote>
        <Loading />
      </Piece>
              <Piece names="ErrorFallback" use={t('What shows in the place of a screen that failed to draw: the menu stays and the screen can be drawn again. When the whole site fails, it offers to reload the page.')}>
        <ErrorFallback scope="page" onRecover={() => {}} />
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
          <Avatar name="Marina Duarte" large />
          <Avatar name="Paulo Reis" />
        </Row>
      </Piece>
            </Columns>
          </Group>

          <Group {...group('calendar')}>
            <Piece names="MonthCalendar" use={t('A month with what each day holds. Each mark has a dot and words, so no state is told by colour alone.')}>
        <MonthCalendar month={month} onMonth={setMonth} marks={marks} selected={day} onSelect={setDay} today={today} />
      </Piece>
          </Group>
        </Stack>
      </Box>
    </Page>
  )
}
