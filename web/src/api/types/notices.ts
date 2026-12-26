// The notices of the building.
export interface Notice {
  id: string
  title: string
  body: string
  publishedAt: string
  attachments?: NoticeAttachment[]
  /** How the sending by WhatsApp went. Only the team receives it, and only after the sending finished. */
  delivery?: NoticeDelivery | null
}

export interface NoticeAttachment {
  id: string
  fileName: string
  contentType: string
  size: number
}

export interface NoticeDelivery {
  sent: number
  waiting: number
  failed: number
  noPhone: number
}
