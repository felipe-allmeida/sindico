import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { DataTable } from './DataTable'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 40 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="DataTable" use={t('A table for a wide screen, with a caption for screen readers. On a phone the same rows become a list. With group, each run of rows comes under a line with its name, such as the day.')}>
      <DataTable caption={t('Units')} getRowId={(row) => row.unit} group={(row) => t('Block {{block}}', { block: row.block })}
        columns={[{ id: 'unit', header: t('Unit'), renderCell: (row) => row.unit, rowHeader: true }, { id: 'people', header: t('People'), renderCell: (row) => row.people, align: 'right' }]}
        rows={[{ block: 'A', unit: '101', people: 2 }, { block: 'A', unit: '102', people: 1 }, { block: 'B', unit: '201', people: 3 }]} />
    </Piece>
  )
}
