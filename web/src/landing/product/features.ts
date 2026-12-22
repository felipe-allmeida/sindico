import { t } from '../../i18n'
import { roleLabel } from '../../lib/labels'
import type { AccentName } from '../../theme/theme'

export type ProductFeatureId = 'conversations' | 'accounts' | 'bookings' | 'requests' | 'deadlines' | 'report' | 'portfolio'

/** Something the product does, told on a card and, with more detail, in the window the card opens. */
export type ProductFeature = {
  id: ProductFeatureId
  title: string
  /** The sentence of the card, when its title does not say enough. */
  text?: string
  /** The sentence of the window. */
  lead: string
  points: string[]
  /** A short statement in large letters, with what it means. */
  highlight: { value: string; text: string }
  /** The colour of the window, beside the brand blue every window has. */
  accent: AccentName
  /** Takes two columns of the grid. */
  wide?: boolean
}

export function productFeatures(): ProductFeature[] {
  return [
    {
      id: 'conversations', accent: 'cyan', wide: true,
      title: t('The resident solves it on WhatsApp. The team follows on the site.'),
      text: t('The assistant answers from the convention and the house rules, at any hour.'),
      lead: t('The assistant answers from what is in the documents of the building, and each conversation is kept for the team.'),
      points: [
        t('Answers from the convention and the internal rules'),
        t('Sends the convention, the rules and the minutes as a file'),
        t('What the documents do not answer goes to the team'),
        t('The resident installs no app'),
      ],
      highlight: { value: t('24 hours'), text: t('a day, the assistant answers the residents.') },
    },
    {
      id: 'accounts', accent: 'blue',
      title: t('Shows what comes in and what goes out of the condominium'),
      lead: t('The statement of the administrator becomes balance, income and expenses month by month. The system does not move money or charge anyone.'),
      points: [
        t('Balance of the accounts, reserve fund and overdue fees'),
        t('Statement imported from Excel or PDF, checked before it is saved'),
        t('A place for the receipt of each expense'),
        t('Points out double payments and spending far above normal'),
      ],
      highlight: { value: t('No typing'), text: t('the accounts come from the statement the administrator already sends.') },
    },
    {
      id: 'requests', accent: 'violet',
      title: t('Opens requests with a protocol and a deadline'),
      text: t('The resident is told when the team answers.'),
      lead: t('What is asked in the conversation becomes a request with a number, a response deadline and a history.'),
      points: [
        t('Protocol and deadline arrive in the same conversation'),
        t('Photos and documents sent go into the request'),
        t('The resident is told when the team answers or finishes'),
        t('Immediate danger opens as urgent and comes first in the list of the team'),
      ],
      highlight: { value: t('193 and 190'), text: t('open the answer when the message speaks of immediate danger.') },
    },
    {
      id: 'bookings', accent: 'cyan', wide: true,
      title: t('Books common areas in the conversation'),
      text: t('The resident asks, the team confirms on the site and the notice goes back on WhatsApp.'),
      lead: t('The resident asks on WhatsApp and the team confirms on the site, with the same rules in both places.'),
      points: [
        t('Says whether the day is free, asked for or already booked'),
        t('By the whole day or by shift, with or without approval'),
        t('A limit for each person in the month and a draw for the disputed dates'),
        t('Does not tell a neighbour who made the booking'),
      ],
      highlight: { value: t('180 days'), text: t('ahead, the resident can already ask for the date.') },
    },
    {
      id: 'deadlines', accent: 'blue',
      title: t('Shows what is due before it is late'),
      text: t('Permits, reports, insurance and maintenance with the receipt.'),
      lead: t('The dates of the building leave the spreadsheet and the memory, in sight of who looks after it.'),
      points: [
        t('Permits, reports, insurance and maintenance with a due date'),
        t('Proof of the latest work kept beside each one'),
        t('What is late shows in red'),
        t('Counts for the commitments of the report of the month'),
      ],
      highlight: { value: t('One place'), text: t('for what is due in the building and the proof of what was done.') },
    },
    {
      id: 'report', accent: 'violet',
      title: t('Delivers the report of the month ready'),
      text: t('With the name and the logo of who manages.'),
      lead: t('The board gets the month measured, with the brand of who manages the building.'),
      points: [
        t('Name and logo of your company'),
        t('How many requests were answered on time'),
        t('How many expenses have a receipt'),
        t('Dates and times recorded by the system'),
      ],
      highlight: { value: t('Every month'), text: t('what was agreed reaches the board, with the counting done by the system.') },
    },
    {
      id: 'portfolio', accent: 'cyan',
      title: t('Brings every building into one panel'),
      text: t('Requests, conversations and deadlines of each building in the same place, with one login.'),
      lead: t('The team switches buildings from the menu and finds what needs an answer in each one.'),
      points: [
        t('Requests, conversations and deadlines of each building'),
        t('Switch buildings from the menu, without signing in again'),
        t('Each building with its own data and documents'),
        t('History with date and time recorded by the system'),
      ],
      highlight: { value: t('One login'), text: t('for every building the team serves.') },
    },
  ]
}

/** One line of a drawn screen, with made-up data: what it is, a detail under it and how it stands. */
export type DrawnLine = { name: string; detail?: string; status?: string; tone?: 'good' | 'wait' | 'bad' | 'off' }

export function unansweredLines(): DrawnLine[] {
  const missing = { detail: t('Not in the documents of the building'), status: t('For the team'), tone: 'wait' } as const
  return [
    { name: t('Can I put an air conditioner on the facade?'), ...missing },
    { name: t('Is there room to keep a bicycle?'), ...missing },
  ]
}

export function requestLines(): DrawnLine[] {
  return [
    { name: t('Leak in the garage, space 12'), detail: t('Protocol {{number}}', { number: 1051 }), status: t('Due in 2 hours'), tone: 'wait' },
    { name: t('Garage gate'), detail: t('Protocol {{number}}', { number: 1042 }), status: t('Answered on time'), tone: 'good' },
    { name: t('Lamp out on the 3rd floor'), detail: t('Protocol {{number}}', { number: 1038 }), status: t('Resolved'), tone: 'off' },
  ]
}

/** What happened to a request, in order; the last step is still to come. */
export function requestSteps(): { name: string; when?: string }[] {
  return [
    { name: t('Opened on WhatsApp'), when: '15/12, 09:12' },
    { name: t('The team answered'), when: '15/12, 10:40' },
    { name: t('The resident was told'), when: '15/12, 10:40' },
    { name: t('Finish the repair') },
  ]
}

export function obligationLines(): DrawnLine[] {
  const good = { status: t('Up to date'), tone: 'good' } as const
  return [
    { name: t('Building insurance'), detail: t('Until {{date}}', { date: '14/08/2027' }), ...good },
    { name: t('Fire department permit (AVCB)'), detail: t('Until {{date}}', { date: '02/05/2028' }), ...good },
    { name: t('Elevator report'), detail: t('Until {{date}}', { date: '27/12/2026' }), status: t('Due in 12 days'), tone: 'wait' },
    { name: t('Cleaning of the water tanks'), detail: t('Until {{date}}', { date: '01/12/2026' }), status: t('Overdue'), tone: 'bad' },
  ]
}

/** The commitments of a month, in the words and with the states of the report. */
export function commitmentLines(): DrawnLine[] {
  return [
    { name: t('Answer requests on time'), detail: t('{{onTime}} of {{count}} requests answered on time.', { onTime: 24, count: 24 }), status: t('Kept'), tone: 'good' },
    { name: t('Show the receipt of every expense'), detail: t('{{withReceipt}} of {{count}} expenses with a receipt.', { withReceipt: 41, count: 42 }), status: t('Not kept'), tone: 'bad' },
    { name: t('Keep the obligations of the building up to date'), detail: t('Nothing overdue among {{count}} obligations.', { count: 12 }), status: t('Kept'), tone: 'good' },
  ]
}

export function followerLines(): DrawnLine[] {
  return [
    { name: t('Manager and team'), detail: t('Take care of what is missing') },
    { name: t('Board and residents'), detail: t('See whether what was agreed was kept') },
  ]
}

/** What waits for the team in a building. */
export function pendingLines(): DrawnLine[] {
  return [
    { name: t('Requests to answer'), detail: t('The next one is due in 2 hours'), status: '3', tone: 'wait' },
    { name: t('Questions without an answer'), detail: t('Outside the documents'), status: '1', tone: 'wait' },
    { name: t('Bookings to confirm'), detail: t('Party room, 19/12'), status: '1', tone: 'wait' },
  ]
}

/** The buildings of a made-up portfolio. */
export function drawnBuildings(): [string, string, string] {
  return [t('Jacaranda Building'), t('Ipe Building'), t('Aroeira Residence')]
}

/** The buildings as the menu lists them, with the open one marked. */
export function buildingLines(): DrawnLine[] {
  return drawnBuildings().map((name, index) => ({
    name, detail: roleLabel('Manager'), ...(index === 0 && { status: t('Current'), tone: 'off' as const }),
  }))
}

export function cancelLines(): DrawnLine[] {
  return [
    { name: t('Until the day before'), detail: t('The resident cancels in the conversation or on the site') },
    { name: t('On the day'), detail: t('Only the team cancels') },
  ]
}

/** The income and the expenses of a month of the drawn accounts, in cents. */
export type DrawnMonth = { month: string; incomeCents: number; expenseCents: number }

export const drawnMonths: readonly DrawnMonth[] = [
  { month: '2026-06', incomeCents: 5_120_000, expenseCents: 4_690_000 },
  { month: '2026-07', incomeCents: 5_200_000, expenseCents: 4_930_000 },
  { month: '2026-08', incomeCents: 5_160_000, expenseCents: 6_140_000 },
  { month: '2026-09', incomeCents: 5_710_000, expenseCents: 4_870_000 },
  { month: '2026-10', incomeCents: 5_240_000, expenseCents: 5_010_000 },
  { month: '2026-11', incomeCents: 5_280_000, expenseCents: 4_620_000 },
]

export const drawnBalanceCents = 8_432_000

/** Where the money of the last drawn month went, from the largest; the parts add up to its expenses. */
export function drawnExpenses(): { name: string; cents: number }[] {
  return [
    { name: t('Staff and payroll'), cents: 2_140_000 },
    { name: t('Water, power and gas'), cents: 980_000 },
    { name: t('Repairs'), cents: 730_000 },
    { name: t('Cleaning products'), cents: 420_000 },
    { name: t('Other expenses'), cents: 350_000 },
  ]
}
