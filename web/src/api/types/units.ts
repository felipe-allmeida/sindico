// The units of the building: the map, the cards, one unit, creating them, the roster and who lives in each.
export type ResidentKind = 'Owner' | 'Tenant' | 'Dweller' | 'Operator'

/** What was found wrong or doubtful in a line of an imported roster; the first four keep the roster from being saved. */
export type RosterProblem =
  | 'NumberRequired' | 'LabelTooLong' | 'NameRequired' | 'InvalidEmail'
  | 'NoEmail' | 'InvalidPhone' | 'PhoneTaken' | 'UnknownKind' | 'Repeated' | 'Unsure' | 'Unverified'

/** One line of a roster as it is sent to be checked or saved: a unit and, when there is one, a person linked to it. */
export interface RosterEntry {
  part: string
  block: string
  number: string
  name: string
  /** How the person relates to the unit, or empty when the file does not say; the person then enters as owner. */
  kind: ResidentKind | ''
  email: string
  phone: string
  /** What the automatic reading was unsure about in this line. */
  note: string
  /** Whether the e-mail or the phone was not found in the file as written. */
  unverified: boolean
}

/** A line of a roster after the API checked it against the building. */
export interface RosterLine extends RosterEntry {
  unitExists: boolean
  /** What happens to the person: none in the line, left out for lack of e-mail, new in the building or already in it. */
  person: 'None' | 'LeftOut' | 'New' | 'Known'
  linkExists: boolean
  problems: RosterProblem[]
  blocked: boolean
}

export interface Roster {
  /** How the lines were taken from the file: straight from the columns, or by the language model. */
  source: 'Table' | 'Model' | null
  lines: RosterLine[]
}

export interface RosterOutcome {
  unitsCreated: number
  unitsExisting: number
  peopleAdded: number
  peopleKnown: number
  linksCreated: number
  linksExisting: number
  peopleLeftOut: number
}

export interface Dashboard {
  units: number
  unitsWithoutResident: number
  residents: number
}

export interface UnitResident {
  userId: string
  kind: ResidentKind
}

export interface Unit {
  id: string
  /** The condo of the building the unit is in (residential, commercial, parking); empty in a single condo. */
  part: string
  block: string
  number: string
  residents: UnitResident[]
}

export interface MyUnit {
  id: string
  part: string
  block: string
  number: string
  kind: ResidentKind
}
