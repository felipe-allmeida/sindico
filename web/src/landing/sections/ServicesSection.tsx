import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { services } from '../content'
import { CardGridSection } from './CardGridSection'

/** The work the manager takes on and the scope that stays with the administrator. */
export function ServicesSection(): ReactElement {
  const { t } = useTranslation()
  return <CardGridSection id="services" title={t('What our manager does')} items={services()} />
}
