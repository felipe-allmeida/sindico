// The deadlines of the building: obligations, the catalog, what the building has and what was done.
export type ObligationCategory = 'License' | 'Inspection' | 'Insurance' | 'Maintenance' | 'Assembly' | 'Other'

export type ObligationState = 'Ok' | 'DueSoon' | 'Overdue' | 'Closed' | 'Pending'

/** Where the demand for an item of the obligation catalog comes from: a law, a technical standard or a market practice. */
export type CatalogSource = 'Law' | 'Standard' | 'Practice'

export interface Completion {
  id: string
  doneOn: string
  /** The due date when it was done; null when the obligation had none yet. */
  dueDate: string | null
  onTime: boolean | null
  /** Who did the service; null in a record made before it was asked, or for a deadline that had no date yet. */
  company: string | null
  note: string
  /** The proof; null when there is none or it was removed from the documents. */
  documentId: string | null
  /** The name of the file of the proof. */
  fileName: string | null
  /** The name of who recorded it; null for who is not of the team. */
  recordedBy: string | null
}

export interface Obligation {
  id: string
  title: string
  category: ObligationCategory
  /** Null while the obligation is still to be dated. */
  dueDate: string | null
  recurrenceMonths: number
  /** How many days before the due date it counts as due soon and the team is reminded. */
  leadDays: number
  notes: string
  state: ObligationState
  lastDoneOn: string | null
  cancelReason: string | null
  /** The key of the item of the catalog it came from. */
  catalogKey: string | null
  source: CatalogSource | null
  /** The law or standard behind it, when it came from the catalog. */
  basis: string | null
  completions: Completion[]
}

export interface Obligations {
  open: number
  overdue: number
  dueSoon: number
  /** The open obligations still to be dated. */
  pending: number
  items: Obligation[]
}

/** What a building has that decides which items of the obligation catalog apply to it. */
export type Equipment = 'Elevator' | 'PipedGas' | 'Generator' | 'Pool' | 'OwnStaff'

/** An item of the obligation catalog as the building sees it. */
export interface CatalogItem {
  key: string
  title: string
  category: ObligationCategory
  /** Zero for an item done once, when a new building starts. */
  recurrenceMonths: number
  leadDays: number
  source: CatalogSource
  basis: string
  stage: 'Recurring' | 'Setup'
  requires: Equipment[]
  /** Whether the building has what the item needs. */
  applies: boolean
  chosenByDefault: boolean
  /** Whether the building already has it open in its agenda. */
  inAgenda: boolean
  /** Why it was last cancelled, while it is not in the agenda. */
  cancelReason: string | null
}

export interface BuildingProfile {
  hasElevator: boolean
  hasPipedGas: boolean
  hasGenerator: boolean
  hasPool: boolean
  /** Whether the condo hires employees of its own, which brings the labour programs. */
  hasOwnStaff: boolean
  /** Whether the first steps of the building are done; read only. */
  onboarded: boolean
}
