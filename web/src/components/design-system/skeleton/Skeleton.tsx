import MuiSkeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

export type SkeletonProps = {
  /** How many lines the list will have, about; the shape keeps the page from jumping when the data arrives. */
  rows?: number
  /** What is on its way, for a screen reader. */
  label?: string
}

/** The shape of a list while it loads: grey lines where the rows will be, so the page does not jump when they come. */
export function Skeleton({ rows = 5, label }: SkeletonProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Stack role="status" aria-label={label ?? t('Loading…')} spacing={1}>
      {Array.from({ length: rows }, (_, i) => (
        <MuiSkeleton key={i} variant="rounded" height={52} animation="pulse" sx={{ bgcolor: 'background.raised', borderRadius: 1.5 }} />
      ))}
    </Stack>
  )
}
