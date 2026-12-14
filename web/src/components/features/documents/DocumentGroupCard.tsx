import type { ReactElement } from 'react'
import type { BuildingDocument, DocumentCategory } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { documentCategoryLabel } from '../../../lib/labels'
import { DocumentRow } from './DocumentRow'

type DocumentGroupCardProps = {
  category: DocumentCategory
  items: BuildingDocument[]
  writes: boolean
}

export function DocumentGroupCard({ category, items, writes }: DocumentGroupCardProps): ReactElement {
  return (
    <Card title={documentCategoryLabel(category)}>
      <List dividers>
        {items.map((document) => <DocumentRow key={document.id} document={document} writes={writes} />)}
      </List>
    </Card>
  )
}
