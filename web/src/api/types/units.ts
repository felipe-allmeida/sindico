// The units of the building: the map, the cards, one unit, creating them, the roster and who lives in each.
import type { Role } from './people'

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
  /** The condos the lines name that the building does not have yet; saving creates them only when confirmed. */
  newParts?: string[]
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

/** How a building calls its constructions. */
export type BlockWord = 'Block' | 'Tower'

/** One of the condos that share a building, such as the residential and the commercial ones. */
export type BuildingPart = { id: string; name: string; units: number }

/** How the building is laid out: its condos, in the order the team gave them, and how it calls its towers. */
export type UnitLayout = { blockWord: BlockWord; parts: BuildingPart[]; units: number }

/** A unit on the map of its tower: the line it is drawn on, how many people it has and whether a phone is missing. */
export type MapUnit = { id: string; number: string; group: string; people: number; missingPhone: boolean }

/** One tower of the building, unit by unit, with the counts of the whole building. No name comes with it. */
export type UnitMap = {
  blockWord: BlockWord
  parts: string[]
  counts: { all: number; empty: number; missingPhone: number }
  part: string
  blocks: string[]
  block: string
  units: MapUnit[]
}

/** What narrows the units of the building to the ones that lack something. */
export type UnitFilter = 'Empty' | 'MissingPhone'

export type CardPerson = { userId: string; name: string; kind: ResidentKind; livesHere: boolean; missingPhone: boolean }

/** A unit with the names of its people, as a floor, a filter or a search lists it. */
export type UnitCard = { id: string; part: string; block: string; number: string; people: CardPerson[] }

/** One page of the units found, sixty at a time. */
export type UnitCards = { total: number; units: UnitCard[] }

export type UnitPerson = { userId: string; name: string; kind: ResidentKind; livesHere: boolean; phone: string | null; email: string; role: Role }

/** One unit with its people and their contacts. */
export type UnitDetails = { id: string; part: string; block: string; number: string; people: UnitPerson[] }

/** What leaving a unit does to a person: they leave the building too, or stay by another unit or by their role. */
export type UnitExit = { access: 'Lost' | 'OtherUnit' | 'Role'; bookings: number }

/** A range of units as the team types it. */
export type UnitRange = { part: string; blocks: string; first: string; last: string; mode: 'Floor' | 'Sequence' | ''; missing: string }

/** What a range of units creates, floor by floor and tower by tower. */
export type UnitPlan = {
  canChooseMode: boolean
  mode: 'Floor' | 'Sequence'
  floors: { floor: number | null; first: string | null; last: string | null; count: number }[]
  blocks: { block: string; fresh: number; existing: number }[]
  fresh: number
  existing: number
  outside: string[]
}
