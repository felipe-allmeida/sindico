import Button, { type ButtonProps } from '@mui/material/Button'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../components/design-system/icon/Icon'

type ProposalButtonProps = Pick<ButtonProps, 'sx'> & {
  href: string
  variant?: 'contained' | 'outlined'
}

/** The landing page's WhatsApp link for requesting a proposal. */
export function ProposalButton({ href, variant = 'contained', sx }: ProposalButtonProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Button href={href} variant={variant} size="large" startIcon={<Icon name="WhatsApp" size={20} />} sx={sx}>
      {t('Request a proposal')}
    </Button>
  )
}
