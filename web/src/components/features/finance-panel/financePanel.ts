import type { AccountPosition } from '../../../api/types'

export const hasNumbers = (account: AccountPosition) =>
  account.balanceCents !== null || account.reserveFundCents !== null || account.eventsFundCents !== null || account.delinquencyCents !== null
