import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Stack from '@mui/material/Stack'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { ProviderButton } from './ProviderButton'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'actions', order: 30 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  return (
    <Piece names="ProviderButton" use={t('Signs in with an account of Apple or Facebook: a pill the width of the form, with the mark and the colours of the provider. Google draws its own button.')}>
      <Stack spacing={1.5}>
        <ProviderButton provider="apple" onClick={() => {}} />
        <ProviderButton provider="facebook" onClick={() => {}} />
      </Stack>
    </Piece>
  )
}
