import type { IconName } from '../components/design-system/icon/Icon'
import { t } from '../i18n'

/** A text of the landing page with its heading: a step, a thing the building follows or a question. */
export type Topic = { title: string; text: string }
export type TopicWithIcon = Topic & { icon: IconName }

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
export function features(): TopicWithIcon[] {
  return [
    { icon: 'MailOpen', title: t('Requests with a deadline'), text: t('Each request has a clock to be answered, and the share answered on time is in sight of everyone.') },
    { icon: 'Wallet', title: t('Accounts with receipts'), text: t('Income and expenses of the month, with the receipt of each expense.') },
    { icon: 'Checklist', title: t('Obligations of the building'), text: t('Permit, reports, insurance and maintenance, with the due date and the proof of the last time.') },
    { icon: 'Bell', title: t('Notices and documents'), text: t('Notices reach the residents on WhatsApp, and the documents of the building stay in one place.') },
    { icon: 'Calendar', title: t('Common areas and bookings'), text: t('Photos and rules of each area, and bookings with approval and a calendar.') },
    { icon: 'Check', title: t('Commitments of the month'), text: t('The report shows which commitments were met, such as answering requests on time and keeping building obligations up to date.') },
    { icon: 'ChatBubble', title: t('Assistant on WhatsApp'), text: t('Answers about the building from its own documents, and the team sees what was left without an answer.') },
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

/** One message of an example conversation on WhatsApp. Text between asterisks is bold, as on WhatsApp. */
export type ChatMessage = { from: 'resident' | 'assistant'; text: string; time: string; file?: string }

/** An example conversation of a resident with the assistant, with what it shows. */
export type Chat = { title: string; messages: ChatMessage[] }

/**
 * Conversations a resident has with the assistant, written in the words the assistant really uses. Only what the
 * assistant already does: voice messages are not read yet.
 */
export function chats(): Chat[] {
  return [
    {
      title: t('Open a request'),
      messages: [
        { from: 'resident', time: '09:12', text: t('The garage gate is making a loud noise when it opens.') },
        { from: 'assistant', time: '09:12', text: t('Request opened. Protocol: *1042*. The team answers by 16/12 at 13:12.') },
        { from: 'assistant', time: '11:40', text: `${t('The team answered your request 1042 ("Garage gate"):')}\n\n${t('The technician comes tomorrow at 9 to adjust the motor.')}` },
      ],
    },
    {
      title: t('Question answered from the documents'),
      messages: [
        { from: 'resident', time: '18:03', text: t('Can I have work done in the apartment on Saturday?') },
        { from: 'assistant', time: '18:03', text: t('According to the internal rules, work is allowed on Saturdays from 9 to 12. On weekdays, from 8 to 17.') },
        { from: 'resident', time: '18:04', text: t('Send me the internal rules') },
        { from: 'assistant', time: '18:04', text: t('Here is the document: Internal rules'), file: `${t('Internal rules')}.pdf` },
      ],
    },
    {
      title: t('Book a common area'),
      messages: [
        { from: 'resident', time: '20:15', text: t('I want to book the party room on Saturday') },
        { from: 'assistant', time: '20:15', text: t('I asked for the booking of *Party room* for *Saturday, 19/12*. The management team confirms it and I tell you here.') },
        { from: 'assistant', time: '21:02', text: t('Booking confirmed: *Party room* on *Saturday, 19/12*.') },
      ],
    },
  ]
}
