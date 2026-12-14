import type { ReactElement, ReactNode } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link } from 'react-router'
import { Loading } from '../../design-system/loading/Loading'
import { Ring } from '../../design-system/ring/Ring'
import { box, blockName, linkSx } from './commitmentStyles'

type CommitmentProps = {
  title: string
  value?: string
  percent?: number | null
  unit?: string
  to: string
  link: string
  loading: boolean
  children: ReactNode
}

export function Commitment({ title, value, percent, unit, to, link, loading, children }: CommitmentProps): ReactElement {
  return (
    <Box component="section" sx={[box, { display: 'flex', flexDirection: 'column' }]}>
      <Typography component="h2" sx={blockName}>{title}</Typography>
      {loading ? <Loading /> : (
        <>
          {percent !== undefined ? <Box sx={{ mt: 1.5 }}><Ring percent={percent} size={104} /></Box> : (
            <Typography sx={{ mt: 1, display: 'flex', alignItems: 'baseline', gap: 1 }}>
              <Typography component="b" variant="hero" sx={{ lineHeight: 1 }}>{value}</Typography>
              {unit && <Box component="span" sx={{ color: 'text.secondary' }}>{unit}</Box>}
            </Typography>
          )}
          <Typography variant="body2" component="div" sx={{ mt: 1.5 }}>{children}</Typography>
        </>
      )}
      <MuiLink component={Link} to={to} variant="body2" sx={[linkSx, { mt: 'auto', pt: 1.5 }]}>{link} ›</MuiLink>
    </Box>
  )
}
