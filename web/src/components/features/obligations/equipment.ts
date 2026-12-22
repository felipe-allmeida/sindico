import type { TFunction } from 'i18next'
import type { BuildingProfile } from '../../../api/types'

type Equipment = Exclude<keyof BuildingProfile, 'onboarded'>

/** The five questions about what the building has, which decide what of the obligation catalog applies to it. */
export function equipmentQuestions(t: TFunction): { field: Equipment; label: string }[] {
  return [
    { field: 'hasElevator', label: t('Elevator') },
    { field: 'hasPipedGas', label: t('Piped gas') },
    { field: 'hasGenerator', label: t('Generator') },
    { field: 'hasPool', label: t('Pool') },
    { field: 'hasOwnStaff', label: t('Employees of its own') },
  ]
}
