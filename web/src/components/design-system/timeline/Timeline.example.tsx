import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Timeline } from './Timeline'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 50 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="Timeline" use={t('Timeline tells what happened to something, from the oldest event to the newest, each with who did it and when. The last mark is where things stand.')}>
      <Timeline label={t('Progress')} items={[
        { id: 'opened', title: t('Opened as urgent'), detail: `Bruno Reis · ${t('yesterday')}` },
        { id: 'alerted', title: t('Team alerted by e-mail'), detail: t('yesterday') },
        { id: 'answered', title: t('First answer'), detail: `Paula Teixeira · ${t('today')}` },
      ]} />
    </Piece>
  )
}
