import Typography from '@mui/material/Typography'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'

export type DoneProps = { children: ReactNode }

/** A few words beside the button just pressed, saying that it worked. */
export function Done({ children }: DoneProps): ReactElement {
  return <Typography component="span" role="status" variant="body2" sx={{ fontWeight: 600, color: 'success.main' }}>{children}</Typography>
}

/** The words of a Done, which leave by themselves after a while. */
export function useDone(lasts = 6000) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    if (text === null) return
    const timer = setTimeout(() => setText(null), lasts)
    return () => clearTimeout(timer)
  }, [text, lasts])
  return [text, setText] as const
}
