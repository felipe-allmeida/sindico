// The audit: what changed in the building and who opened personal data.
import type { Role } from './people'

/** The kinds of thing whose changes the audit shows, by the names the server gives them. */
export type ChangedKind =
  | 'AreaClosure' | 'BuildingInfo' | 'BuildingProfile' | 'CommitmentMark' | 'CommonArea' | 'Condo' | 'CustomCommitment' | 'Document' | 'DrawDate'
  | 'Employee' | 'FindingReview' | 'LedgerEntry' | 'Membership' | 'Notice' | 'Obligation' | 'ObligationCompletion' | 'Occupancy' | 'Poll'
  | 'Procurement' | 'Quote' | 'Reservation' | 'ServiceBrand' | 'ServiceContract' | 'StatementImport' | 'StoredFile' | 'Survey'
  | 'Ticket' | 'Unit' | 'User' | 'Visit' | 'VisitPhoto'

/** One value that changed; null is a value that was not there. */
export interface FieldChange {
  field: string
  before: string | number | boolean | null
  after: string | number | boolean | null
}

/** What the audit is asked for: a page of what a period, who did it and a search leave. */
export interface AuditQuery {
  page: number
  /** The first and the last day, as YYYY-MM-DD; without them there is no limit on that side. */
  from?: string
  to?: string
  /** The roles of who did it; empty for anyone. */
  roles: readonly string[]
  /** The text searched in every record. */
  q: string
}

/** A page of the audit and how many records the filters leave in all. */
export interface AuditList<T> {
  total: number
  items: T[]
}

/** Who acted, as the audit records it: a role of the building, an administrator of the service, or the system itself. */
export type AuditRole = Role | 'Admin' | 'System'

/** One line of the audit: what one action did to the things of one kind, with who did it and from where. */
export interface RecordedChange {
  id: string
  /** The number shared by everything the same action changed; null in a record older than the number. */
  actionId: string | null
  /** Null when the system itself made the change. */
  actorUserId: string | null
  actorName: string | null
  /** The role held when the change was made; null when it is not known. */
  actorRole: AuditRole | null
  source: string
  entity: ChangedKind
  /** The thing changed; null when the line is about several. */
  entityId: string | null
  action: 'Added' | 'Modified' | 'Deleted'
  /** How many things the line is about; with more than one there is no subject, person or fields. */
  count: number
  /** Whether the thing was removed, then or later, so it can no longer be opened. */
  removed: boolean
  /** The name the thing had after the change, or null when it has none. */
  subject: string | null
  /** The person the change is about, or null when it is about nobody. */
  personName: string | null
  /** Each value changed by an edit; for what was created or removed, only the main ones. */
  fields: FieldChange[]
  at: string
}

/** One read of personal data: who opened which fields of which resource, and from where. */
export interface AccessLogEntry {
  id: string
  /** Null when the system itself read the data. */
  actorUserId: string | null
  actorName: string | null
  /** The role held at the moment of the read; null when it is not known. */
  actorRole: AuditRole | null
  /** Where the read came from: api (the site), conversation (WhatsApp), the name of a job, or system. */
  source: string
  /** The kind of resource, such as condo or member. */
  resource: string
  resourceId: string
  /** The person whose data was read; null when the read is not about one person. */
  resourceName: string | null
  /** The fields read, separated by commas, such as admin_entry or email,phone. */
  fields: string
  /** How many times the same person opened the same thing in that day; the line is the last of them. */
  times: number
  at: string
}
