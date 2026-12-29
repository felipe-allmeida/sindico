

/** A name in code, small and set apart from the text. */
export const code = { fontFamily: 'monospace', typography: 'caption', fontWeight: 600 } as const

/** The groups of the reference screen, in the order they are shown. */
export type DesignGroup = 'foundations' | 'structure' | 'actions' | 'forms' | 'feedback' | 'data' | 'calendar'

/**
 * Where a sample sits on the reference screen: its group, its turn inside the group (lower comes first) and whether
 * it takes the whole width. Samples side by side in turn share two columns on a wide screen.
 */
export type DesignPlace = { group: DesignGroup; order: number; wide?: boolean }
