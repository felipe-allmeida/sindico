import type { IconName } from '../components/design-system/icon/Icon'
import { t } from '../i18n'
import type { LandingPageId } from './pages'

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
    { title: t('Does the resident need to install an app?'), text: t('No. The resident talks to the building through WhatsApp: opens requests, reads the notices and asks about the building.') },
    { title: t('Does the system issue bank slips or move money?'), text: t('No. Bank slips, payroll and bookkeeping stay with the administrator. The system records what was paid and received, with the receipts.') },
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

/** How the tool saves time of a management company, in order. */
export function companySteps(): TopicWithIcon[] {
  return [
    { icon: 'WhatsApp', title: t('The resident asks on the WhatsApp of the building'), text: t('In their own words, at any hour, without installing an app.') },
    { icon: 'Check', title: t('The assistant solves the routine'), text: t('Rules, documents and bookings are answered on the spot, from what the building keeps.') },
    { icon: 'People', title: t('Your team takes what needs a person'), text: t('Requests arrive with a deadline, and the questions the assistant could not answer show in the panel.') },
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

const installQuestion = (): Topic => ({ title: t('Does the resident need to install an app?'), text: t('No. The resident talks to the building through WhatsApp: opens requests, reads the notices and asks about the building.') })
const moneyQuestion = (): Topic => ({ title: t('Does the system issue bank slips or move money?'), text: t('No. Bank slips, payroll and bookkeeping stay with the administrator. The system records what was paid and received, with the receipts.') })
const unansweredQuestion = (): Topic => ({ title: t('What if the assistant does not know the answer?'), text: t('When the answer is not in the documents of the building, the assistant offers to open a request for the team, and the question shows in the panel.') })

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
    installQuestion(),
    unansweredQuestion(),
    { title: t('Does the report carry the brand of my company?'), text: t('Yes. The report of the month carries the name and the logo of your company.') },
    { title: t('Does the data of one building show in another?'), text: t('No. Each condominium has its data apart, and a resident does not see the personal data of a neighbour.') },
    moneyQuestion(),
  ]
}

/** The questions a condominium asks first about the tool for its own building. */
export function condoQuestions(): Topic[] {
  return [
    { title: t('Do we need to change our manager to use it?'), text: t('No. The tool can be hired for the building alone, with the management it already has.') },
    { title: t('How much does it cost?'), text: t('The price depends on the size of the condominium. After the first conversation, we send a proposal with no obligation.') },
    installQuestion(),
    unansweredQuestion(),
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

/** One situation of the day to day of a building: how it goes without the product and how it goes with it. */
export type Comparison = { situation: string; without: string; with: string }

/** What changes with the product; the page for companies adds the line about having many buildings. */
export function comparisons(page: 'home' | 'companies' | 'condos'): Comparison[] {
  const lines: Comparison[] = [
    { situation: t('A question residents ask again and again'), without: t('Lands on the phone of the manager, at any hour'), with: t('The assistant answers from the convention and the house rules, at any hour') },
    { situation: t('A question the documents do not answer'), without: t('Gets lost among the messages'), with: t('Goes to the team, and nothing is left without an answer') },
    { situation: t('A request for maintenance'), without: t('A loose message in the group or in private'), with: t('A request with protocol and a response deadline') },
    { situation: t('Answering on time'), without: t('Nobody measures it'), with: t('The share answered on time, measured every month') },
    { situation: t('Permits, reports and insurance'), without: t('A spreadsheet, or memory'), with: t('Due dates in the panel, with what is late in red') },
    { situation: t('The report of the month for the board'), without: t('Put together by hand'), with: t('Comes out ready, with the brand of who manages') },
    { situation: t('Proof of what was done'), without: t('Screenshots of conversations'), with: t('History with date and time recorded by the system') },
    { situation: t('For the resident to use it'), without: t('One more app to install'), with: t('The WhatsApp they already use') },
  ]
  return page === 'companies'
    ? [...lines, { situation: t('Many buildings'), without: t('One group to follow for each building'), with: t('One login, and the building is switched from the menu') }]
    : lines
}
