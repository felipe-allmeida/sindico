// What the list of areas and the page of one area share: the address of a photo and the look of the small actions.

export const photoPath = (areaId: string, photoId: string) => `/building/areas/${areaId}/photos/${photoId}/file`

/** A small action drawn as a rounded outline that takes the brand colour under the pointer. */
export const pill = {
  width: 'fit-content', cursor: 'pointer', borderRadius: 999, border: 1, borderColor: 'divider', px: 1.5, py: 0.75,
  fontWeight: 600, color: 'inherit', textDecoration: 'none', '&:hover': { borderColor: 'primary.main' },
} as const

/** A small action inside a line of text: underlined, the size of the text around it. */
export const smallLink = { width: 'fit-content', textUnderlineOffset: 4 } as const

/** A note under a field or a card, in the muted colour. */
export const muted = { color: 'text.secondary' } as const
