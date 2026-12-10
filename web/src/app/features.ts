import type { Contract } from '../api/types'

/**
 * The parts of the site that are shown. A part turned off loses its menu entry, its screens, its cards on the other
 * screens and the commitments that are measured with it. The API keeps serving it, so turning it on here is all it
 * takes to bring it back.
 *
 * Accounts are on since the manager of the pilot asked to check the statements of the administradora: the team
 * imports them and the site points out what departs from the usual. Hirings and the survey are off for the pilot:
 * hirings are few, and the survey will be asked over WhatsApp. Documents are on because the WhatsApp assistant answers residents
 * from the convention and the house rules kept there. Visits are off because they measured the manager for the
 * building, and the panel is now made to help the manager: use of the service, complaints and what is left unanswered.
 */
export const features = {
  accounts: true,
  procurements: false,
  documents: true,
  survey: false,
  visits: false,
}

export type Feature = keyof typeof features

/**
 * The contract as the site shows it: a commitment measured with a part that is off is not in force.
 * The editor works on the contract as stored, so saving does not lose what a hidden part had.
 */
export function shownContract(contract: Contract): Contract {
  return {
    ...contract,
    visitsEnabled: contract.visitsEnabled && features.visits,
    receiptsEnabled: contract.receiptsEnabled && features.accounts,
    quotesEnabled: contract.quotesEnabled && features.procurements,
  }
}
