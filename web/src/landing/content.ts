import type { ComponentType, SVGProps } from 'react'
import { BellIcon, CalendarIcon, ChatBubbleIcon, ChecklistIcon, MailOpenIcon, WalletIcon } from '../components/icons'
import { t } from '../i18n'

/** A text of the landing page with its heading: a step, a thing the building follows or a question. */
export type Topic = { title: string; text: string }

/** How the service works, in order. */
export function steps(): Topic[] {
  return [
    { title: t('The contract becomes commitments'), text: t('Response time for requests, a receipt for every expense, the obligations of the building up to date. The system measures each one, every month.') },
    { title: t('The resident talks through WhatsApp'), text: t('An assistant opens requests, delivers the notices and answers questions about the building, in the words of the resident. No app to install.') },
    { title: t('Everyone sees the result'), text: t('Each month a report shows each commitment and whether it was kept, ready to print for the meeting.') },
  ]
}

/** What the building follows on the phone, each with its icon. */
export function features(): (Topic & { icon: ComponentType<SVGProps<SVGSVGElement>> })[] {
  return [
    { icon: MailOpenIcon, title: t('Requests with a deadline'), text: t('Each request has a clock to be answered, and the share answered on time is in sight of everyone.') },
    { icon: WalletIcon, title: t('Accounts with receipts'), text: t('Income and expenses of the month, with the receipt of each expense.') },
    { icon: ChecklistIcon, title: t('Obligations of the building'), text: t('Permit, reports, insurance and maintenance, with the due date and the proof of the last time.') },
    { icon: BellIcon, title: t('Notices and documents'), text: t('Notices reach the residents on WhatsApp, and the documents of the building stay in one place.') },
    { icon: CalendarIcon, title: t('Common areas and bookings'), text: t('Photos and rules of each area, and bookings with approval and a calendar.') },
    { icon: ChatBubbleIcon, title: t('Assistant on WhatsApp'), text: t('Answers about the building from its own documents, and the team sees what was left without an answer.') },
  ]
}

/** The questions a board or a manager asks first, with their answers. Search engines and AI assistants read them too. */
export function questions(): Topic[] {
  return [
    { title: t('Does the resident need to install an app?'), text: t('No. The resident talks to the building through WhatsApp: opens requests, reads the notices and asks about the building.') },
    { title: t('Does the system issue bank slips or move money?'), text: t('No. Bank slips, payroll and bookkeeping stay with the administrator. The system records what was paid and received, with the receipts.') },
    { title: t('Who follows the commitments?'), text: t('Everyone in the building: the manager, the team, the board and the residents see the commitments of the month and whether they were kept. A resident does not see the personal data of a neighbour.') },
    { title: t('What is measured each month?'), text: t('What the contract promises: the response time for requests, the receipt of each expense and the obligations of the building up to date, among other commitments the manager sets.') },
  ]
}
