import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'

/** A heading the size of the text around it, in the font of the headings. */
const smallHeading = { fontWeight: 600, fontFamily: (theme: Theme) => theme.typography.title.fontFamily } as const

type ShownProps = {
  title: string
  text: string
}

export function Shown({ title, text }: ShownProps): ReactElement {
  return (
    <>
      <Typography component="h3" sx={smallHeading}>{title}</Typography>
      <Typography sx={{ whiteSpace: 'pre-line' }}>{text}</Typography>
    </>
  )
}
