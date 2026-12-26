// The administrator of the service: the buildings, entering one and the simulated conversation.
/** One building in the list of the administrator. */
export interface AdminCondo {
  id: string
  name: string
  createdAt: string
  managers: string[]
  people: number
  units: number
  /** What the model cost the building this month, in reais. */
  aiSpentThisMonth: number
  /** What the conversation cost per question answered this month, in reais; null when none was answered. */
  aiCostPerAnswer: number | null
}
