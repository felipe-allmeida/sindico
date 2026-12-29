import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Row } from '../../features/design/Row'
import { Tag } from '../tag/Tag'
import { StatusTag } from './StatusTag'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'feedback', order: 50 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="StatusTag, Tag" use={t('StatusTag says how something stands, always with words: right, attention, failure, or not judged. Tag is a neutral label, with no state.')}>
      <Row>
        <StatusTag tone="good">{t('Filled in')}</StatusTag>
        <StatusTag tone="wait">{t('To fill in')}</StatusTag>
        <StatusTag tone="bad">{t('Overdue')}</StatusTag>
        <StatusTag tone="off">{t('Nothing to measure')}</StatusTag>
        <Tag>PDF</Tag>
      </Row>
    </Piece>
  )
}
