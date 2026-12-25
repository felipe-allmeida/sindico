import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Stepper } from './Stepper'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'structure', order: 70, wide: true }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Stepper" use={t('A stepper shows the order of a process that people read from start to finish.')}>
      <Stepper steps={[
        { title: t('First conversation'), text: t('Tell us about your condominium and what needs attention right now.') },
        { title: t('Proposal for the condominium'), text: t('We send a proposal with the scope of the service, the price and how the work will be organized.') },
      ]} />
    </Piece>
  )
}
