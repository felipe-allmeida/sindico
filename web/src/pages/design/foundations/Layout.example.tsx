import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { List } from '../../../components/design-system/list/List'
import type { DesignPlace } from '../../../components/features/design/design'
import { Fact } from '../../../components/features/design/Fact'
import { Piece } from '../../../components/features/design/Piece'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'foundations', order: 60 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names={t('Layout and depth')} use={t('How a screen sits on a display, and how one surface is told from another.')}>
      <List dividers>
        <Fact name="100%">{t('Every screen takes the whole width, in columns. Only long text and short fields have a maximum width.')}</Fact>
        <Fact name="md · 768px">{t('From here the menu goes to the side.')}</Fact>
        <Fact name="lg · 1024px">{t('From here a screen may have two columns.')}</Fact>
        <Fact name="xl · 1280px">{t('From here a grid of cards gets one more column.')}</Fact>
        <Fact name="borderColor divider">{t('A line tells one surface from another. There are no shadows.')}</Fact>
        <Fact name=":focus-visible">{t('What the keyboard is on gets a ring of 2 pixels in the accent colour.')}</Fact>
      </List>
    </Piece>
  )
}
