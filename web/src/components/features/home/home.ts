

/** A list drawn without bullets or the space the browser gives it. */
export const bare = { listStyle: 'none', m: 0, p: 0 } as const

/** Text cut after two lines. */
export const twoLines = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } as const

/** A ring beside the words about it. */
export const ringRow = { display: 'flex', alignItems: 'center', gap: 2 } as const

export const ringText = { minWidth: 0, typography: 'body2' } as const

/** A strong link inside a card that leads to its next step. */
export const stepLink = { mt: 1.5, display: 'inline-block', fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 } as const
