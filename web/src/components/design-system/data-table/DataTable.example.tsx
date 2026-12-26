import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { DataTable } from './DataTable'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 30 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="DataTable" use={t('A table for a wide screen, with a caption for screen readers. On a phone the same rows become a list.')}>
      <DataTable caption={t('Units')} getRowId={(row) => row.unit}
        columns={[{ id: 'unit', header: t('Unit'), renderCell: (row) => row.unit, rowHeader: true }, { id: 'people', header: t('People'), renderCell: (row) => row.people, align: 'right' }]}
        rows={[{ unit: '101', people: 2 }, { unit: '102', people: 1 }]} />
    </Piece>
  )
}
