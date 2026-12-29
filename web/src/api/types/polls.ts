// The polls of the building.
/** What a vote of a poll stands for: one per unit, or one per person. */
export type PollCounting = 'Unit' | 'Person'

export interface PollOption {
  id: string
  text: string
}

/** The count of a poll that can be shown: only with at least five people behind it. */
export interface PollResult {
  /** Whether the poll is still open, so the latest votes may not be in the count yet. */
  partial: boolean
  votes: number
  /** The votes of each option, in the order of the options. */
  counts: number[]
}

/** A vote the reader can give: for one of their units, or their own. */
export interface MyVote {
  voterId: string
  voted: boolean
  /** The option, only when the reader is who chose it: people of the same unit do not see each other's vote. */
  optionId: string | null
}

/** A question of the team to the whole building, as one person sees it. */
export interface Poll {
  id: string
  question: string
  explanation: string
  counting: PollCounting
  ownersOnly: boolean
  openedAt: string
  /** The last day of the vote, as YYYY-MM-DD; it closes at 20:00 of this day in Brasília. */
  lastDay: string
  endsAt: string
  isOpen: boolean
  closedAt: string | null
  options: PollOption[]
  /** How many units or people voted, as the poll counts. */
  voted: number
  /** How many units or people can vote, the ones that voted included. */
  voters: number
  /** Null while fewer than five people are behind the count. */
  result: PollResult | null
  /** Empty when the reader cannot vote in this poll. */
  mine: MyVote[]
}

/** Who voted and who did not, as units or people, without what anybody chose. */
export interface PollTurnout {
  voted: string[]
  missing: string[]
  /** The units nobody can vote for yet. */
  unitsWithoutVoter: string[]
}
