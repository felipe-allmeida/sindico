// The service of the management company: the contract, the brand, the visits and the surveys.
/** What the management service promised to the building. */
export type VisitPeriod = 'Week' | 'Month'

/** A commitment the system cannot measure, written by the manager. */
export interface CustomCommitment {
  id: string
  text: string
  /** How the manager marked it in the month asked for; null when it was not marked. */
  kept: boolean | null
}

export interface Contract {
  responseEnabled: boolean
  responseHours: number
  visitsEnabled: boolean
  /** The visits promised in each period. */
  visitsCount: number
  visitsPeriod: VisitPeriod
  receiptsEnabled: boolean
  quotesEnabled: boolean
  requiredQuotes: number
  obligationsEnabled: boolean
  custom: CustomCommitment[]
  /** Null while the terms are the default ones. */
  updatedAt: string | null
}

/** Who provides the management service, as the report of the month shows it. */
export interface Brand {
  /** The name of the company or of the professional manager; null when there is none. */
  name: string | null
  /** The logo, a JPEG, PNG or WebP image; null when there is none. */
  logo: { id: string; fileName: string; contentType: string; size: number } | null
}

export type WeekState = 'Kept' | 'Missed' | 'Running' | 'Upcoming' | 'NotCounted'

export interface VisitPhoto {
  id: string
  fileName: string
  contentType: string
  size: number
}

export interface Visit {
  id: string
  date: string
  notes: string
  recordedAt: string
  voidReason: string | null
  photos: VisitPhoto[]
}

export interface VisitWeek {
  start: string
  end: string
  state: WeekState
  visits: number
}

export interface Visits {
  month: string
  weeks: VisitWeek[]
  kept: number
  missed: number
  keptPercent: number | null
  /** The visits promised in each period. */
  required: number
  period: VisitPeriod
  /** The visits made in the calendar month. */
  monthVisits: number
  items: Visit[]
}

export interface SurveyResult {
  /** The average score times ten: 43 is 4,3. */
  averageTenths: number | null
  satisfiedPercent: number | null
  /** How many answers each score got, from 1 to 5. */
  counts: number[]
}

export interface Survey {
  id: string
  title: string
  openedAt: string
  closedAt: string | null
  answers: number
  myScore: number | null
  myComment: string | null
  /** Null while the survey is open and the reader is not part of the team. */
  result: SurveyResult | null
}

export interface SurveyComment {
  score: number
  comment: string
}
