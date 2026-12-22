import type { IconName } from '../components/design-system/icon/Icon'
import { t } from '../i18n'
import type { LandingPageId } from './pages'
import { drawnBuildings } from './product/features'

/** A text of the landing page with its heading: a step, a thing the building follows or a question. */
export type Topic = { title: string; text: string }
export type TopicWithIcon = Topic & { icon: IconName }

/** A message of a resident in the opening of the pages, and how it stands once it is a conversation of the list. */
export type HeroMessage = { unit: string; text: string; status: string; tone: 'good' | 'wait'; settled?: string }

/** The messages that go from loose to organised, in the order they join the list. */
export function heroMessages(): HeroMessage[] {
  const opened = { status: t('Request opened'), tone: 'wait', settled: t('Answered on time') } as const
  const answered = { status: t('Question answered'), tone: 'good' } as const
  return [
    { unit: '302', text: t('The garage gate is making a noise'), ...opened },
    { unit: '114', text: t('What day can I move in?'), ...answered },
    { unit: '71', text: t('I want the party room on the 19th'), status: t('Booking asked for'), tone: 'wait', settled: t('Booking approved') },
    { unit: '205', text: t('Send me the minutes of the assembly'), status: t('Document sent'), tone: 'good' },
    { unit: '503', text: t('There is a leak in the 5th floor hallway'), ...opened },
    { unit: '88', text: t('What are the pool hours?'), ...answered },
    { unit: '607', text: t('The staircase light burned out'), ...opened },
    { unit: '41', text: t('Are dogs allowed in the building?'), ...answered },
  ]
}

export function serviceSummary(): string {
  return t('Our professional managers take care of the expenses, maintenance and requests of condominiums in Porto Alegre and its region. The board and residents follow the work on their phones, and an AI assistant helps residents on WhatsApp.')
}

/** How the service works, in order. */
export function steps(): TopicWithIcon[] {
  return [
    { icon: 'Checklist', title: t('The contract becomes commitments'), text: t('Response time for requests, a receipt for every expense, the obligations of the building up to date. The system measures each one, every month.') },
    { icon: 'WhatsApp', title: t('The resident talks through WhatsApp'), text: t('An assistant opens requests, delivers the notices and answers questions about the building, in the words of the resident. No app to install.') },
    { icon: 'Folder', title: t('Everyone sees the result'), text: t('Each month a report shows each commitment and whether it was kept, ready to print for the meeting.') },
  ]
}

/** The steps from first contact to hiring the service. */
export function hiringSteps(): Topic[] {
  return [
    { title: t('First conversation'), text: t('Tell us about your condominium and what needs attention right now.') },
    { title: t('Proposal for the condominium'), text: t('We send a proposal with the scope of the service, the price and how the work will be organized.') },
    { title: t('Presentation to the condominium'), text: t('We present the proposal and answer questions before the condominium makes its decision.') },
    { title: t('Hiring and transition'), text: t('Once the proposal is approved, we formalize the agreement and plan the handover and the start of management.') },
  ]
}

export function services(): TopicWithIcon[] {
  return [
    {
      icon: 'Wallet',
      title: t('Expenses and receipts'),
      text: t('We track expenses, organize receipts and prepare the financial information for the board.'),
    },
    {
      icon: 'Building',
      title: t('Maintenance and building obligations'),
      text: t('The team coordinates maintenance, follows inspections and due dates, and records the work done.'),
    },
    {
      icon: 'ChatBubble',
      title: t('Requests and resident support'),
      text: t('We coordinate the response to each request and keep the resident informed.'),
    },
    {
      icon: 'Pin',
      title: t('Visits to the condominium'),
      text: t('During visits, we check the common areas, record what we find and follow up on what needs attention.'),
    },
    {
      icon: 'Bell',
      title: t('Notices for residents'),
      text: t('We publish notices about scheduled maintenance, service interruptions and changes to the condominium routine.'),
    },
    {
      icon: 'Info',
      title: t('What stays with the administrator'),
      text: t('Bank slips, payroll and bookkeeping stay with the administrator of the building. The system records what was paid and received, and never moves money.'),
    },
  ]
}

/** What the building follows on the phone, each with its icon. */
export function features(): (TopicWithIcon & { featured?: true })[] {
  return [
    { featured: true, icon: 'MailOpen', title: t('Requests with a deadline'), text: t('Each request has a clock to be answered, and the share answered on time is in sight of everyone.') },
    { featured: true, icon: 'Wallet', title: t('Accounts with receipts'), text: t('Income and expenses of the month, with the receipt of each expense.') },
    { featured: true, icon: 'Check', title: t('Commitments of the month'), text: t('The report shows which commitments were met, such as answering requests on time and keeping building obligations up to date.') },
    { icon: 'Checklist', title: t('Obligations of the building'), text: t('Due dates and proof of the latest work for permits, reports, insurance and maintenance.') },
    { icon: 'Bell', title: t('Notices and documents'), text: t('Notices on WhatsApp and all building documents in one place.') },
    { icon: 'Calendar', title: t('Common areas and bookings'), text: t('Area photos and rules, with a calendar and booking approval.') },
    { icon: 'ChatBubble', title: t('Assistant on WhatsApp'), text: t('Answers from building documents. The team sees unanswered questions.') },
  ]
}

/** The questions a board or a manager asks first, with their answers. Search engines and AI assistants read them too. */
export function questions(): Topic[] {
  return [
    { title: t('What does a professional manager do?'), text: t('A professional manager is hired by the condominium and does not need to live in the building, as article 1,347 of the Civil Code allows. The manager takes care of expenses, maintenance, building obligations and resident support, and reports to the board and the assembly.') },
    { title: t('Where does the service operate?'), text: t('In Porto Alegre and its metropolitan region.') },
    { title: t('How much does the service cost?'), text: t('The price depends on the size of the condominium and what it needs. After the first conversation, we send a proposal with no obligation.') },
    installQuestion(),
    moneyQuestion(),
    { title: t('Who follows the commitments?'), text: t('Everyone in the building: the manager, the team, the board and the residents see the commitments of the month and whether they were kept. A resident does not see the personal data of a neighbour.') },
    { title: t('What is measured each month?'), text: t('What the contract promises: the response time for requests, the receipt of each expense and the obligations of the building up to date, among other commitments the manager sets.') },
  ]
}

/** The summary of the product, for the main page, its description and what AI assistants read. */
export function productSummary(): string {
  return t('Each building gets a WhatsApp with an assistant that answers residents from the convention and the internal rules, sends documents, books common areas and opens requests. The team follows deadlines and history in a panel.')
}

/** The summary of the page for professional management companies. */
export function companiesSummary(): string {
  return t('Each building of your portfolio gets a WhatsApp with an assistant that answers residents from the convention and the internal rules. Your team follows the deadlines and the history of every building in the panel.')
}

/** The summary of the page for condominiums that hire the tool for their own building. */
export function condosSummary(): string {
  return t('For the resident manager, the board and the administration: an assistant answers residents on WhatsApp from the convention and the internal rules, sends documents, books common areas and opens requests. Deadlines and history of the building stay in a panel.')
}

/** What the assistant does on the WhatsApp of a building, as every page tells it. */
export function assistantTasks(): TopicWithIcon[] {
  return [
    { icon: 'Info', title: t('Answers from the convention and the rules'), text: t('Opening hours, rules for work, pets and moving: the assistant answers from the documents of the building, at any hour.') },
    { icon: 'Folder', title: t('Sends documents'), text: t('The convention, the internal rules or the minutes of the assembly arrive as a file in the conversation.') },
    { icon: 'Calendar', title: t('Books common areas'), text: t('Says whether the party room is free on a day, books it by the rules of the area and cancels a booking.') },
    { icon: 'ChatBubble', title: t('Opens requests'), text: t('A leak or a broken gate becomes a request with a protocol and a deadline, and the resident is told when the team answers.') },
  ]
}

/** Who the main page speaks to: the product made for them, how they start or what each one gets, and its page. */
export type Audience = Topic & { path: string; action: string; name: string; topics: Topic[] }

export function audiences(): Audience[] {
  return [
    {
      path: '/para-empresas-de-sindico', action: t('See the product for managers'), name: t('For managers'), topics: pilotSteps(),
      title: t('Serve more condominiums without growing your team'),
      text: t('For professional management companies, with a pilot in up to 3 buildings.'),
    },
    {
      path: '/para-condominios', action: t('See the product for condominiums'), name: t('For condominiums'), topics: condoRoles(),
      title: t('The tool for your building'),
      text: t('For the resident manager, the board and the administration of the building.'),
    },
  ]
}

/** What the panel gives the team of a management company. */
export function companyPanel(): TopicWithIcon[] {
  return [
    { icon: 'Checklist', title: t('Deadlines of each building'), text: t('Permits, reports, insurance and maintenance with their due dates; you switch buildings from the menu, with one login.') },
    { icon: 'Folder', title: t('History of each building'), text: t('Requests, conversations and what was done, with date and time recorded by the system.') },
    { icon: 'MailOpen', title: t('Requests with a response deadline'), text: t('Each request has a clock, and the share answered on time is measured every month.') },
    { icon: 'Star', title: t('Report of the month with your brand'), text: t('The report the board receives carries the name and the logo of your company.') },
    { icon: 'ChatBubble', title: t('What the assistant could not answer'), text: t('The questions without an answer in the documents reach your team, so nothing is left unanswered.') },
    { icon: 'Shield', title: t('Each building on its own'), text: t('The data of a condominium never shows in another, and a resident does not see the personal data of a neighbour.') },
  ]
}

/** The steps of the pilot for a management company. */
export function pilotSteps(): Topic[] {
  return [
    { title: t('Conversation or meeting'), text: t('You tell us about your portfolio and pick up to 3 buildings for the pilot.') },
    { title: t('Buildings ready'), text: t('We set up each building with you: documents, common areas and units.') },
    { title: t('Day to day use'), text: t('Residents and your team use it for real, with our help.') },
    { title: t('After the pilot'), text: t('You decide whether to go on. The price is per building, with a discount by the size of the portfolio.') },
  ]
}

/** Who looks after a condominium that hires the tool for itself, and what each one gets. */
export function condoRoles(): TopicWithIcon[] {
  return [
    { icon: 'Person', title: t('Resident manager'), text: t('Fewer messages on your own phone: the assistant answers the routine, and what needs you arrives as a request.') },
    { icon: 'People', title: t('Board'), text: t('Follows requests, deadlines and the report of the month without having to ask for information.') },
    { icon: 'Building', title: t('Administration'), text: t('Residents served out of office hours, with the history of each request kept.') },
  ]
}

/** What changes in a condominium that hires the tool, and what goes on as it is. */
export function decisionPoints(): { changes: Topic[]; stays: Topic[] } {
  return {
    changes: [
      { title: t('One WhatsApp for the building'), text: t('The resident writes to the building, not to the personal phone of the manager.') },
      { title: t('Every request has a deadline'), text: t('Time of opening and of the answer are recorded by the system, and nobody edits them.') },
      { title: t('Accounts and report open to everyone'), text: t('Board and residents see the same numbers, without asking for them.') },
    ],
    stays: [
      { title: t('The manager and the administrator'), text: t('The condominium keeps who it already has. The tool does not decide for anyone.') },
      { title: t('Bank slips and payments'), text: t('They stay with the bank and the administrator. The system never moves money.') },
      { title: t('The privacy of each resident'), text: t('A resident does not see the personal data of a neighbour.') },
    ],
  }
}

/** The steps from the first conversation to the day to day of a condominium. */
export function condoSteps(): Topic[] {
  return [
    { title: t('First conversation'), text: t('Tell us about your condominium and what needs attention right now.') },
    { title: t('Proposal'), text: t('We send the price for the size of your condominium, with no obligation, for you to show the board.') },
    { title: t('Building ready'), text: t('You gather the convention, the rules and the list of units; the list can come in a spreadsheet or PDF.') },
    { title: t('Residents on WhatsApp'), text: t('Whoever has the phone registered writes to the number of the building, without installing anything.') },
  ]
}

/** The two ways a condominium hires: the tool alone, or with a professional manager. */
export function condoPlans(): (TopicWithIcon & { path?: string; action?: string })[] {
  return [
    { icon: 'ChatBubble', title: t('The tool for your building'), text: t('The condominium uses the tool with the management it already has: the resident manager or the administration serve residents through the panel.') },
    {
      icon: 'Building', path: '/sindicatura', action: t('See the management service'),
      title: t('The tool with a professional manager'),
      text: t('For condominiums in Porto Alegre and its region that also want professional management: our managers run the building using the same tool.'),
    },
  ]
}

const installQuestion = (): Topic => ({ title: t('Does the resident need to install an app?'), text: t('No. On the WhatsApp of the building the resident asks questions, gets documents, books common areas, opens requests with a photo, reads the notices and votes in polls.') })
const moneyQuestion = (): Topic => ({ title: t('Does the system issue bank slips or move money?'), text: t('No. Bank slips, payments, payroll and bookkeeping stay with the administrator. The system shows what came in and what went out, with the receipts, and never moves money.') })
const unansweredQuestion = (): Topic => ({ title: t('What if the assistant does not know the answer?'), text: t('It says so and offers to open a request. The question shows in the panel, and what the team registers there is used in the next answers.') })
const emergencyQuestion = (): Topic => ({ title: t('And in an emergency, in the middle of the night?'), text: t('The assistant gives the numbers of the fire department (193) and the police (190) and opens an urgent request, which comes first in the list of the team. It does not call for help in place of the resident.') })

/** The questions of the main page. */
export function productQuestions(): Topic[] {
  return [
    { title: t('Who is Gestao Inteligente for?'), text: t('For professional management companies, which serve many buildings, and for condominiums that want the tool for their own building.') },
    installQuestion(),
    unansweredQuestion(),
    moneyQuestion(),
  ]
}

/** The questions a professional management company asks first. */
export function companyQuestions(): Topic[] {
  return [
    { title: t('How much does it cost?'), text: t('The price is per building, with a discount by the size of the portfolio. You can start with a pilot in up to 3 buildings.') },
    { title: t('What do I need to gather for the pilot?'), text: t('For each building: the convention, the internal rules, the common areas and the list of units and residents, with the phone of each one. The list can come in a spreadsheet or PDF: the system reads it and your team checks.') },
    installQuestion(),
    unansweredQuestion(),
    emergencyQuestion(),
    { title: t('How do the accounts get into the system?'), text: t('Your team sends the statement of the administrator, in Excel or PDF. The system turns it into income and expenses, points out what is out of the ordinary, such as a double payment, and only records after the team checks.') },
    { title: t('Does the system keep track of permits, insurance and reports?'), text: t('Yes. Your team says what the building has, and what the law asks of it goes into the agenda. Each obligation shows in the panel ahead of its due date, with the notice period it needs.') },
    { title: t('Does the data of one building show in another?'), text: t('No. Each building has its data apart, and each person of your team opens only the buildings where they are registered. A resident does not see the personal data of a neighbour.') },
    moneyQuestion(),
  ]
}

/** The questions a condominium asks first about the tool for its own building. */
export function condoQuestions(): Topic[] {
  return [
    { title: t('Do we need to change our manager to use it?'), text: t('No. The tool can be hired for the building alone, with the management it already has.') },
    { title: t('How much does it cost?'), text: t('The price depends on the size of the condominium. After the first conversation, we send a proposal with no obligation.') },
    { title: t('Who sees the accounts of the building?'), text: t('Everyone registered in the building sees income, expenses and receipts. The payment of each unit is seen only by who records the accounts.') },
    installQuestion(),
    unansweredQuestion(),
    emergencyQuestion(),
    { title: t('Does a poll on WhatsApp replace the assembly?'), text: t('No. The poll shows what the residents think, on WhatsApp or on the site, and has no legal value. The vote of the assembly goes on as it is.') },
    moneyQuestion(),
  ]
}

/** The frequent questions of each page. */
export function faqFor(page: LandingPageId): Topic[] {
  switch (page) {
    case 'home': return productQuestions()
    case 'companies': return companyQuestions()
    case 'condos': return condoQuestions()
    case 'management': return questions()
  }
}

/** One message of an example conversation on WhatsApp. Text between asterisks is bold, as on WhatsApp. */
export type ChatMessage = { from: 'resident' | 'assistant'; text: string; time: string; file?: string }

/** An example conversation of a resident with the assistant, with what it shows. */
export type Chat = {
  title: string
  initialMessages: [ChatMessage, ChatMessage]
  draft?: ChatMessage
  reply: ChatMessage
}

/**
 * Conversations a resident has with the assistant, written in the words the assistant really uses. Only what the
 * assistant already does: voice messages are not read yet.
 */
export function chats(): Chat[] {
  return [
    {
      title: t('Open a request'),
      initialMessages: [
        { from: 'resident', time: '09:12', text: t('The garage gate is making a loud noise when it opens.') },
        { from: 'assistant', time: '09:12', text: t('Request opened. Protocol: *1042*. The team answers by 16/12 at 13:12.') },
      ],
      reply: { from: 'assistant', time: '11:40', text: `${t('The team answered your request 1042 ("Garage gate"):')}\n\n${t('The technician comes tomorrow at 9 to adjust the motor.')}` },
    },
    {
      title: t('Question answered from the documents'),
      initialMessages: [
        { from: 'resident', time: '18:03', text: t('Can I have work done in the apartment on Saturday?') },
        { from: 'assistant', time: '18:03', text: t('According to the internal rules, work is allowed on Saturdays from 9 to 12. On weekdays, from 8 to 17.') },
      ],
      draft: { from: 'resident', time: '18:04', text: t('internal rules document') },
      reply: { from: 'assistant', time: '18:04', text: t('Here is the document: Internal rules'), file: `${t('Internal rules')}.pdf` },
    },
  ]
}

/** One line of a screen of the panel in the illustration: what it is, a detail under it and its state. */
export type PanelRow = { name: string; detail: string; status: string; tone: 'good' | 'wait' | 'bad' | 'off' }

/** One screen of the panel in the illustration, with made-up data. */
export type PanelView = { value: 'requests' | 'conversations' | 'deadlines'; label: string; rows: PanelRow[] }

export function panelViews(): PanelView[] {
  return [
    {
      value: 'requests', label: t('Requests'), rows: [
        { name: t('Leak in the garage, space 12'), detail: t('Protocol {{number}}', { number: 1051 }), status: t('Due in 2 hours'), tone: 'wait' },
        { name: t('Garage gate'), detail: t('Protocol {{number}}', { number: 1042 }), status: t('Answered on time'), tone: 'good' },
        { name: t('Lamp out on the 3rd floor'), detail: t('Protocol {{number}}', { number: 1038 }), status: t('Resolved'), tone: 'off' },
      ],
    },
    {
      value: 'conversations', label: t('Conversations'), rows: [
        { name: t('What time does the party room close?'), detail: t('Answered from the house rules'), status: t('Answered'), tone: 'good' },
        { name: t('Send me the minutes of the last assembly'), detail: t('Sent as a file'), status: t('Answered'), tone: 'good' },
        { name: t('Can I put an air conditioner on the facade?'), detail: t('Not in the documents of the building'), status: t('For the team'), tone: 'bad' },
      ],
    },
    {
      value: 'deadlines', label: t('Deadlines'), rows: [
        { name: t('Cleaning of the water tanks'), detail: t('Due on {{date}}', { date: '15/12' }), status: t('Overdue'), tone: 'bad' },
        { name: t('Elevator report'), detail: t('Due on {{date}}', { date: '08/01' }), status: t('Due in 12 days'), tone: 'wait' },
        { name: t('Building insurance'), detail: t('Due on {{date}}', { date: '30/06' }), status: t('Up to date'), tone: 'good' },
      ],
    },
  ]
}

/** A building in the illustration of the panel, with its screens. */
export type PanelBuilding = { name: string; views: PanelView[] }

/** The buildings the illustration of the panel goes through, each with its own screens. */
export function panelBuildings(): PanelBuilding[] {
  const [first, second, third] = drawnBuildings()
  const building = { name: first, views: panelViews() }
  const protocol = (number: number): string => t('Protocol {{number}}', { number })
  const due = (date: string): string => t('Due on {{date}}', { date })
  const views = (requests: PanelRow[], conversations: PanelRow[], deadlines: PanelRow[]): PanelView[] => [
    { value: 'requests', label: t('Requests'), rows: requests },
    { value: 'conversations', label: t('Conversations'), rows: conversations },
    { value: 'deadlines', label: t('Deadlines'), rows: deadlines },
  ]
  return [
    building,
    {
      name: second, views: views([
        { name: t('Intercom of the lobby without sound'), detail: protocol(318), status: t('Due in 2 hours'), tone: 'wait' },
        { name: t('Leaking tap in the garden'), detail: protocol(312), status: t('Answered on time'), tone: 'good' },
      ], [
        { name: t('How do I book the barbecue area?'), detail: t('Answered from the house rules'), status: t('Answered'), tone: 'good' },
        { name: t('Is there room to keep a bicycle?'), detail: t('Not in the documents of the building'), status: t('For the team'), tone: 'bad' },
      ], [
        { name: t('Refill of the fire extinguishers'), detail: due('27/12'), status: t('Due in 12 days'), tone: 'wait' },
        { name: t('Building insurance'), detail: due('14/08'), status: t('Up to date'), tone: 'good' },
      ]),
    },
    {
      name: third, views: views([
        { name: t('Noise in the pool pump'), detail: protocol(207), status: t('Overdue'), tone: 'bad' },
        { name: t('Lamp out on the 3rd floor'), detail: protocol(199), status: t('Resolved'), tone: 'off' },
      ], [
        { name: t('What are the pool hours?'), detail: t('Answered from the house rules'), status: t('Answered'), tone: 'good' },
        { name: t('Send me the minutes of the last assembly'), detail: t('Sent as a file'), status: t('Answered'), tone: 'good' },
      ], [
        { name: t('Fire department permit (AVCB)'), detail: due('02/05'), status: t('Up to date'), tone: 'good' },
        { name: t('Elevator report'), detail: due('10/06'), status: t('Up to date'), tone: 'good' },
      ]),
    },
  ]
}
