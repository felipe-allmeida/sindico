/** A notice being written: what the person typed, the files they chose and when it goes out. */
export type NoticeDraft = { title: string; body: string; files: File[]; when: 'now' | 'later'; day: string; time: string }

const empty: NoticeDraft = { title: '', body: '', files: [], when: 'now', day: '', time: '' }
let kept: NoticeDraft = empty

/**
 * The notice being written, kept while the page is open: leaving the form or the screen and coming back finds it as it
 * was. It is not stored anywhere, so reloading the page starts over.
 */
export const noticeDraft = {
  read: (): NoticeDraft => kept,
  keep: (draft: NoticeDraft): void => { kept = draft },
  clear: (): void => { kept = empty },
}
