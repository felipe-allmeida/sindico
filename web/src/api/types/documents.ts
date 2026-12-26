// The documents of the building.
export type DocumentCategory = 'Minutes' | 'Rules' | 'Reports' | 'Insurance' | 'Contracts' | 'Accounts' | 'Other'

export interface BuildingDocument {
  id: string
  title: string
  category: DocumentCategory
  fileName: string
  contentType: string
  size: number
  uploadedAt: string
  /** Whether the WhatsApp assistant may answer residents from this document. */
  useInAnswers: boolean
  reading: 'NotRead' | 'Waiting' | 'Ready' | 'Failed' | 'NoText'
}
