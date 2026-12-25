import type { TFunction } from 'i18next'
import { isOn, routes } from '../../../app/routing/routes'
import type { Tip } from '../../design-system/tips/Tips'

/** A tip about one screen of the panel: its address, its name and what is done there. */
type ScreenTip = { path: string; tip: (t: TFunction) => Tip }

const screenTips: ScreenTip[] = [
  { path: '/notices', tip: (t) => ({ where: t('Notices'), text: t('A notice published in Notices reaches the WhatsApp of every registered resident.') }) },
  { path: '/info', tip: (t) => ({ where: t('Information'), text: t('What is written in Information is what the WhatsApp assistant answers when a resident asks.') }) },
  {
    path: '/reservations',
    tip: (t) => ({ where: t('Bookings'), text: t('When two units ask for the hall on the same day, a draw decides and everyone hears it on WhatsApp.') }),
  },
  { path: '/documents', tip: (t) => ({ where: t('Documents'), text: t('Keep the convention and the house rules in Documents: the WhatsApp assistant answers from them.') }) },
  {
    path: '/accounts',
    tip: (t) => ({ where: t('Accounts'), text: t('Import the statement of the administradora in Accounts and the panel points out what is unusual in the month.') }),
  },
  { path: '/tickets', tip: (t) => ({ where: t('Requests'), text: t('A request opened over WhatsApp shows in Requests with the response deadline already running.') }) },
  { path: '/conversations', tip: (t) => ({ where: t('Conversations'), text: t('In Conversations, the manager reads what residents asked the assistant and what it answered.') }) },
  { path: '/units', tip: (t) => ({ where: t('Units'), text: t('Register every unit and resident at once by sending a spreadsheet in Units.') }) },
]

/**
 * The tips beside the sign-in, each about a screen of the panel.
 * @remarks A tip about a screen of a part of the pilot that is off is left out, so no tip tells about what nobody can open.
 */
export function signInTips(t: TFunction): Tip[] {
  return screenTips.filter(({ path }) => routes.some((route) => route.path === path && isOn(route))).map(({ tip }) => tip(t))
}
