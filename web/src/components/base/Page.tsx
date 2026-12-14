import Stack from '@mui/material/Stack'
import type { ReactElement, ReactNode } from 'react'

export type PageProps = { children: ReactNode }

/** A screen: its name, what it is for, its main action, and its content one block under the other. */
export function Page({ children }: PageProps): ReactElement {
  return <Stack spacing={2.5}>{children}</Stack>
}
