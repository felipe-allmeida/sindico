import MuiAccordion from '@mui/material/Accordion'
import type { AccordionProps as MuiAccordionProps } from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import { useId } from 'react'
import type { ReactElement, ReactNode } from 'react'

export type AccordionProps = Pick<MuiAccordionProps, 'defaultExpanded' | 'expanded' | 'disabled' | 'onChange'> & {
  title: string
  headingLevel?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  children: ReactNode
}

export function Accordion({ title, headingLevel = 'h3', children, ...props }: AccordionProps): ReactElement {
  const id = useId()

  return (
    <MuiAccordion {...props} slotProps={{ heading: { component: headingLevel } }}>
      <AccordionSummary id={`${id}-summary`} aria-controls={`${id}-panel`} expandIcon={<span aria-hidden="true">▾</span>}>
        {title}
      </AccordionSummary>
      <AccordionDetails>{children}</AccordionDetails>
    </MuiAccordion>
  )
}
