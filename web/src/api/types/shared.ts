// What more than one module uses.
export type TicketOrder = 'Priority' | 'Newest' | 'Oldest'

export type OpenedWithin = 'Last30Days' | 'Last3Months' | 'ThisYear'

/** The first and the last day a number is counted over, both included, as YYYY-MM-DD. */
export interface DayRange {
  from: string
  to: string
}
