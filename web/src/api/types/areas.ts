// The common areas: their rules, photos and shifts, the bookings and the draws.
export interface AreaShift {
  name: string
  start: string
  end: string
}

/** How an area is booked: not at all, with the team (by day or by shift), or in a tool outside this system. */
export interface AreaBooking {
  mode: 'None' | 'Team' | 'Elsewhere'
  period: 'Day' | 'Shift'
  shifts: AreaShift[]
  link: string
  notes: string
  /** Whether the team confirms each booking made with it; when not, a free slot is confirmed at once. */
  needsApproval?: boolean
  /** How many bookings one person can hold in the area in a calendar month; none for no limit. */
  maxPerMonth?: number | null
}

/** The booking of a common area by one person. `shift` is empty when it takes the whole day. */
export interface Reservation {
  id: string
  areaId: string
  areaName: string
  userId: string
  date: string
  shift: string
  shiftHours: string
  note: string
  status: 'Pending' | 'Confirmed' | 'Refused' | 'Cancelled'
  answer: string
  createdAt: string
  mine: boolean
  /** Why a booking was refused or cancelled without the team deciding on it: another one was confirmed, it was not drawn, the area was removed or closed, or who booked left the building. */
  cause?: 'None' | 'OtherConfirmed' | 'NotDrawn' | 'AreaRemoved' | 'AreaClosed' | 'PersonLeft'
}

/** A day or shift of an area that someone holds, or that people wait for when `waiting` is true. */
export interface TakenSlot {
  date: string
  shift: string
  waiting?: boolean
}

/** A day on which an area is given by a draw among who asked. `entries` is told only to the team. */
export interface Draw {
  id: string
  areaId: string
  areaName: string
  date: string
  title: string
  open: boolean
  entries: number | null
}

/** How an area stands now by the clock of the building; `at` is the time that changes it, as HH:mm, when there is one. */
export interface AreaStatus {
  state: 'MissingHours' | 'Open' | 'OpensLater' | 'ClosedToday' | 'ClosedUntil'
  at: string | null
  /** The last day the area is closed, when it is closed for a while. */
  until?: string | null
}

/** The days an area is closed for a while, both closed; `reason` is empty when the team gave none. */
export interface AreaClosure {
  firstDay: string
  lastDay: string
  reason: string
}

/** The hours an area is open on one day of the week, as HH:mm; closing at or before the opening is on the next day. */
export interface AreaDay {
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'
  opens: string
  closes: string
}

export interface CommonArea {
  id: string
  name: string
  /** The hours as a text, from before they were told day by day; what is told while `schedule` is empty. */
  hours: string
  /** The hours day by day, from Monday to Sunday. A day that is not here is a day the area is closed. */
  schedule?: AreaDay[]
  status?: AreaStatus
  /** The closure of the area that is going on or the next one to start, when there is one. */
  closure?: AreaClosure | null
  capacity: number | null
  needsBooking: boolean
  booking?: AreaBooking
  rules: string
  photos?: AreaPhoto[]
}

export interface AreaPhoto {
  id: string
  fileName: string
}
