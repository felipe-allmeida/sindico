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
  /** Why a refused booking gave way: another one was confirmed, or it was not drawn. */
  cause?: 'None' | 'OtherConfirmed' | 'NotDrawn'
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

export interface CommonArea {
  id: string
  name: string
  hours: string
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
