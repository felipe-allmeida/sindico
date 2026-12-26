// The information of the building that residents ask about.
/** Something residents ask about the building. `topic` is set for the topics every building has. */
export interface BuildingInfo {
  id: string
  topic: string | null
  title: string
  text: string
  updatedAt: string
}
