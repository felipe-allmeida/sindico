import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Permission } from '../api/types'
import { useCurrentUser } from '../app/me'
import { MonthCalendar, noMarks, type DayMarks } from '../components/composed/MonthCalendar'
import * as icons from '../components/icons'
import { currentMonth, todayISO } from '../lib/dates'
import { Avatar } from '../components/base/Avatar'
import { Button, LinkButton } from '../components/base/Button'
import { Card } from '../components/base/Card'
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
import { cx } from '../lib/cx'

const corners = ['rounded-tag', 'rounded-field', 'rounded-box', 'rounded-card', 'rounded-full'] as const
const steps = [1, 2, 3, 4, 5, 8] as const

/** A fact of the system on one line: its name in code, and what it is for. */
function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <ListItem className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <code className="w-44 flex-none text-caption font-semibold">{name}</code>
      <span className="min-w-0 flex-1 basis-56 text-small text-muted">{children}</span>
    </ListItem>
  )
}

/** The value a colour has now, which changes with the theme. */
function colourValue(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim()
}

/** A group of the reference, which the index on the side points to. */
function Group({ id, title, about, children }: { id: string; title: string; about: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-4 flex-col gap-3">
      <div className="border-b border-line pb-2">
        <h2 id={`${id}-title`} className="text-heading font-bold leading-tight">{title}</h2>
        <p className="text-small text-muted">{about}</p>
      </div>
      {children}
    </section>
  )
}

/** One piece of the reference: the components by name, when each is used, and how they look, on a stage of their own. */
function Piece({ names, use, children }: { names: string; use: string; children: ReactNode }) {
  return (
    <article className="mb-3 break-inside-avoid overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex flex-col gap-2 p-5">
        <h3 className="flex flex-wrap gap-1.5">
          {names.split(', ').map((name) => <code key={name} className="rounded-tag bg-accent-soft px-2 py-0.5 text-small font-semibold text-accent">{name}</code>)}
        </h3>
        <p className="text-small text-muted">{use}</p>
      </div>
      <div className="flex flex-col gap-4 border-t border-line bg-paper p-5">{children}</div>
    </article>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>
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
    [t('Surfaces'), ['paper', 'surface', 'line', 'rail']],
    [t('Text'), ['ink', 'muted']],
    [t('Accent'), ['accent', 'accent-soft']],
    [t('Right'), ['good', 'good-soft']],
    [t('Attention'), ['warn', 'flag', 'flag-soft']],
    [t('Failure'), ['danger', 'danger-soft']],
  ] as const
  const sizes = [
    ['text-hero', 40, t('The greeting of the home.')],
    ['text-display', 32, t('The name of a screen.')],
    ['text-headline', 28, t('The name of one item, on its own screen.')],
    ['text-heading', 22, t('A group of a screen, and a number that stands out.')],
    ['text-title', 17, t('The name of a card.')],
    ['text-body', 15, t('Text. It is the size of everything that asks for none.')],
    ['text-small', 14, t('Labels of fields, hints and second lines.')],
    ['text-caption', 13, t('Dates, tags and what comes with a line.')],
  ] as const
  const spaces = {
    1: t('Inside a small piece: an icon and its word, a tag.'),
    2: t('Between a label and its field, and between buttons side by side.'),
    3: t('Between cards, and above and below each item of a list.'),
    4: t('Between the fields of a form.'),
    5: t('Inside a card, and between the blocks of a screen.'),
    8: t('The margin of the screen on a wide display.'),
  }
  const cornerUse = {
    'rounded-tag': t('Tags and small marks.'),
    'rounded-field': t('Fields and notes of error.'),
    'rounded-box': t('A box inside a card.'),
    'rounded-card': t('Cards.'),
    'rounded-full': t('Buttons, status and avatars.'),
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

      <div className="grid items-start gap-6 lg:grid-cols-[180px_minmax(0,1fr)]">
        <nav aria-label={t('On this screen')} className="flex gap-1 overflow-x-auto lg:sticky lg:top-4 lg:flex-col">
          {groups.map(([id, title]) => (
            <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-field px-3 py-2 text-small font-semibold text-muted hover:bg-accent-soft hover:text-accent">{title}</a>
          ))}
        </nav>

        <div className="flex min-w-0 flex-col gap-10">
          <Group {...group('foundations')}>
            <Piece names={t('Colours')} use={t('Colours have names and change by themselves in the dark theme. Green is right, yellow is attention, red is failure. The accent is never a status.')}>
              <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
                {colours.map(([family, names]) => (
                  <div key={family} className="flex flex-col gap-2">
                    <b className="text-caption font-semibold text-muted">{family}</b>
                    <ul className="flex overflow-hidden rounded-box border border-line">
                      {names.map((name) => <li key={name} className="h-14 flex-1" style={{ background: `var(--${name})` }} />)}
                    </ul>
                    <ul className="flex flex-col gap-0.5">
                      {names.map((name) => (
                        <li key={name} className="flex items-center justify-between gap-2 text-caption">
                          <code>{name}</code>
                          <code className="text-muted">{colourValue(name)}</code>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Piece>

<Piece names={t('Typography')} use={t('Two families, three weights and eight sizes with names. A screen never writes a size in pixels.')}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1 rounded-box border border-line bg-surface p-4">
                  <span className="font-display text-hero font-bold leading-none">Aa 0123</span>
                  <code className="text-caption font-semibold">font-display · Space Grotesk</code>
                  <span className="text-small text-muted">{t('Titles and numbers that stand out.')}</span>
                </div>
                <div className="flex flex-col gap-1 rounded-box border border-line bg-surface p-4">
                  <span className="text-hero leading-none">Aa 0123</span>
                  <code className="text-caption font-semibold">font-body · Inter</code>
                  <span className="text-small text-muted">{t('Everything else. It is the family of a text that asks for none.')}</span>
                </div>
              </div>
              <List>
                {sizes.map(([name, px, use]) => (
                  <ListItem key={name} className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <code className="w-36 flex-none text-caption font-semibold">{name} · {px}</code>
                    <span className={cx(name, 'min-w-0 flex-1 basis-56 truncate leading-tight', px >= 17 && 'font-display font-bold')}>{t('Building management')}</span>
                    <span className="w-full text-small text-muted xl:w-64">{use}</span>
                  </ListItem>
                ))}
              </List>
              <List>
                <Fact name="font-normal · 400"><span className="text-body text-ink">{t('Text.')}</span></Fact>
                <Fact name="font-semibold · 600"><span className="text-body font-semibold text-ink">{t('Labels, buttons and what stands out in a line.')}</span></Fact>
                <Fact name="font-bold · 700"><span className="text-body font-bold text-ink">{t('Titles and names of cards.')}</span></Fact>
                <Fact name="line-height 1.45">{t('The line of a text.')}</Fact>
                <Fact name="leading-tight">{t('The line of a title, which may break in two.')}</Fact>
                <Fact name="leading-none">{t('The line of a number that stands alone.')}</Fact>
              </List>
            </Piece>

            <div className="xl:columns-2 xl:gap-3">
              <Piece names={t('Spacing')} use={t('Spaces go in steps of 4 pixels, and six steps do nearly everything. A screen never writes a space in pixels.')}>
                <ul className="flex flex-col gap-3">
                  {steps.map((step) => (
                    <li key={step} className="flex items-center gap-4">
                      <code className="w-20 flex-none text-caption font-semibold">{step} · {step * 4}px</code>
                      <span className="h-4 flex-none rounded-tag bg-accent" style={{ width: step * 4 }} />
                      <span className="min-w-0 flex-1 text-small text-muted">{spaces[step]}</span>
                    </li>
                  ))}
                </ul>
              </Piece>

              <Piece names={t('Corners')} use={t('Corners have the name of what they round. The bigger the piece, the rounder its corner.')}>
                <ul className="flex flex-col gap-3">
                  {corners.map((corner) => (
                    <li key={corner} className="flex items-center gap-4">
                      <span className={cx('h-12 w-20 flex-none border-2 border-accent bg-accent-soft', corner)} />
                      <span className="flex min-w-0 flex-col">
                        <code className="text-caption font-semibold">{corner}</code>
                        <span className="text-small text-muted">{cornerUse[corner]}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Piece>

              <Piece names={t('Icons')} use={t('Icons are drawn in line and take the colour of the text around them. 16 beside a word, 22 in the menu. An icon never goes without words.')}>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {Object.entries(icons).map(([name, Icon]) => (
                    <li key={name} className="flex flex-col items-center gap-1.5 rounded-box border border-line bg-surface p-3 text-center">
                      <Icon width={22} height={22} />
                      <code className="max-w-full truncate text-caption text-muted">{name}</code>
                    </li>
                  ))}
                </ul>
              </Piece>

              <Piece names={t('Layout and depth')} use={t('How a screen sits on a display, and how one surface is told from another.')}>
                <List>
                  <Fact name="max-w-reading · 820px">{t('A screen read or filled in from top to bottom: a form, one item.')}</Fact>
                  <Fact name="md · 768px">{t('From here the menu goes to the side.')}</Fact>
                  <Fact name="lg · 1024px">{t('From here a screen may have two columns.')}</Fact>
                  <Fact name="xl · 1280px">{t('From here a grid of cards gets one more column.')}</Fact>
                  <Fact name="border-line">{t('A line tells one surface from another. There are no shadows.')}</Fact>
                  <Fact name=":focus-visible">{t('What the keyboard is on gets a ring of 2 pixels in the accent colour.')}</Fact>
                </List>
              </Piece>
            </div>
          </Group>

          <Group {...group('structure')}>
            <div className="xl:columns-2 xl:gap-3">
              <Piece names="Page, PageHeader, DetailHeader" use={t('Page holds a screen. PageHeader is its name, a line about it and its main action, as at the top of this one. DetailHeader is for the screen of one item, with the way back to the list.')}>
        <p className="text-small text-muted">{t('One main action for each screen, on the right of the name.')}</p>
      </Piece>
              <Piece names="Card, List, ListItem" use={t('Card is a block of the screen, with a name and one action. List puts things one under the other with a line between them.')}>
        <Card title={t('People')} action={<Button variant="ghost">{t('Add person')}</Button>}>
          <List>
            <ListItem className="flex items-center gap-3"><Avatar name="Marina Duarte" /> Marina Duarte</ListItem>
            <ListItem className="flex items-center gap-3"><Avatar name="Paulo Reis" /> Paulo Reis</ListItem>
          </List>
        </Card>
      </Piece>
              <Piece names="EmptyState" use={t('What a list says when it has nothing, with the action that fills it. A screen does not stay blank.')}>
        <EmptyState action={<Button variant="ghost">{t('Add person')}</Button>}>{t('Nobody registered yet.')}</EmptyState>
      </Piece>
              <Piece names="Split" use={t('Two columns on a wide screen, the narrow one on the side named, and one column on a phone.')}>
        <Split side="right" aside={<div className="rounded-box border border-dashed border-line p-3 text-small text-muted">aside</div>}>
          <div className="rounded-box border border-dashed border-line p-3 text-small text-muted">children</div>
        </Split>
      </Piece>
            </div>
          </Group>

          <Group {...group('actions')}>
            <div className="xl:columns-2 xl:gap-3">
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
          <span className="inline-flex items-center gap-2 rounded-full border border-line py-1 pl-3 pr-1.5 text-small">
            Marina Duarte
            <Confirm as="icon" label="×" name={t('Remove')} yes={t('Yes, take it back')} onConfirm={() => setConfirmed(t('Removed'))} />
          </span>
          {confirmed && <Done>{confirmed}</Done>}
        </Row>
      </Piece>
            </div>
          </Group>

          <Group {...group('forms')}>
            <div className="xl:columns-2 xl:gap-3">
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
            </div>
          </Group>

          <Group {...group('feedback')}>
            <div className="xl:columns-2 xl:gap-3">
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
            </div>
          </Group>

          <Group {...group('calendar')}>
            <Piece names="MonthCalendar" use={t('A month with what each day holds. Each mark has a dot and words, so no state is told by colour alone.')}>
        <MonthCalendar month={month} onMonth={setMonth} marks={marks} selected={day} onSelect={setDay} today={today} />
      </Piece>
          </Group>
        </div>
      </div>
    </Page>
  )
}
