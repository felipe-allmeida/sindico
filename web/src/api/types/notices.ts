// The notices of the building.
export interface Notice {
  id: string
  title: string
  body: string
  publishedAt: string
  attachments?: NoticeAttachment[]
  /** How the sending by WhatsApp went. Only the team receives it, and only after the sending finished. */
  delivery?: NoticeDelivery | null
  /** The name of who published it. Only the team receives it. */
  publishedBy?: string | null
  /** False while the notice waits for the time chosen for it. Only the team receives a notice that waits. */
  sent?: boolean
  /** The time chosen for the notice to go out, when one was chosen. */
  scheduledFor?: string | null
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
  /** People the whole notice was sent to by e-mail: who has no phone, who WhatsApp refused and who got only part of it there. */
  emailed: number
  /** People the e-mail could not be sent to. */
  emailFailed: number
  /** People who got the notice by no way at all. */
  missed: number
}

/** Who a notice sent now would go to, counted by the rule of the sending. */
export interface NoticeReach {
  byPhone: number
  noPhone: number
  /** People the whole notice goes to by e-mail. Zero when the server cannot send e-mail. */
  byEmail: number
  /** Whether the server can send e-mail. When it cannot, who has no phone does not get the notice. */
  emailOn: boolean
}
