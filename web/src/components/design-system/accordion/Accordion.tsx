import MuiAccordion from '@mui/material/Accordion'
import type { AccordionProps as MuiAccordionProps } from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { Icon } from '../icon/Icon'

export type AccordionProps = {
  title: string
  headingLevel?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  children: ReactNode
} & (
  | ({ native?: false } & Pick<MuiAccordionProps, 'id' | 'defaultExpanded' | 'expanded' | 'disabled' | 'onChange' | 'disableGutters' | 'variant'>)
  | ({ native: true } & Pick<MuiAccordionProps, 'defaultExpanded'>)
)

export function Accordion({ title, headingLevel = 'h3', children, native, ...props }: AccordionProps): ReactElement {
  const generatedId = useId()

  if (native) {
    return (
      <Box component="details" open={props.defaultExpanded} sx={{
        bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2,
        '& > summary svg': { transform: 'rotate(90deg)' },
        '&[open] > summary svg': { transform: 'rotate(-90deg)' },
      }}>
        <Box component="summary" sx={{
          cursor: 'pointer', listStyle: 'none', px: 2, py: 1.5, borderRadius: 2,
          '&::-webkit-details-marker': { display: 'none' },
          '&:hover': { bgcolor: 'primary.soft' },
        }}>
          <Typography component={headingLevel} variant="title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
            {title}
            <Box component="span" sx={{ flexShrink: 0 }}><Icon name="Chevron" size={20} /></Box>
          </Typography>
        </Box>
        <Box sx={{ px: 2, pb: 2, color: 'text.secondary' }}>{children}</Box>
      </Box>
    )
  }

  const id = 'id' in props ? props.id ?? generatedId : generatedId

  return (
    <MuiAccordion {...props} slotProps={{ heading: { component: headingLevel } }}>
      <AccordionSummary id={`${id}-summary`} aria-controls={`${id}-panel`} expandIcon={<span aria-hidden="true">▾</span>}>
        {title}
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </MuiAccordion>
  )
}
