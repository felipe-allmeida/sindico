import type { TFunction } from 'i18next'
import type { AddMenuItem } from '../../design-system/add-menu/AddMenu'
import { unitsAddress } from '../../../lib/units'

/**
 * The ways to add units to a building, each on its own screen.
 * @remarks The condo and the tower open on the list go along, so the form starts where the person was. The
 * spreadsheet also brings the residents, so it asks for the permission to manage people.
 */
export function addWays(t: TFunction, place: { part: string; block: string }, canImport: boolean): AddMenuItem[] {
  const asked = unitsAddress(place.part, place.block).slice('/units'.length)
  return [
    { label: t('One unit'), detail: t('Tower and number. The resident can be registered right after.'), icon: 'Building', to: `/units/new${asked}` },
    { label: t('Several at once'), detail: t('From the first to the last, in one or more towers.'), icon: 'Checklist', to: `/units/new/range${asked}` },
    ...(canImport ? [{ label: t('Spreadsheet'), detail: t('Excel, CSV or PDF, with the units and the residents.'), icon: 'Folder' as const, to: '/units/import' }] : []),
  ]
}
