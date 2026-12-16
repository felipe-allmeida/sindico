import { type ChangeEvent, type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useBrand, useRemoveLogo, useRenameBrand, useUploadLogo } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Brand } from '../../../api/types'
import { visuallyHidden } from '../../../theme/theme'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Confirm } from '../../design-system/confirm/Confirm'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Loading } from '../../design-system/loading/Loading'
import { acceptedPhotos } from '../files/Photo'
import { pill, muted } from '../areas/look'
import { BrandLogo } from '../report/BrandLogo'

/** The most characters of the name, as the API enforces. */
const nameMaxLength = 120

/** Where the manager registers the name and the logo that the report of the month carries at its top. */
export function BrandCard(): ReactElement {
  const { t } = useTranslation()
  const brand = useBrand()

  return (
    <Card title={t('Brand on the report')} action={{ label: t('See the report'), to: '/report' }}>
      <Typography variant="body2" sx={{ mb: 1.5, ...muted }}>
        {t('The name and the logo of the company or of the professional manager go at the top of the report of the month, also on paper.')}
      </Typography>
      {brand.isPending && <Loading />}
      {brand.isError && <ErrorNote>{errorMessage(brand.error)}</ErrorNote>}
      {brand.data && <BrandForm brand={brand.data} />}
    </Card>
  )
}

function BrandForm({ brand }: { brand: Brand }): ReactElement {
  const { t } = useTranslation()
  const rename = useRenameBrand()
  const upload = useUploadLogo()
  const remove = useRemoveLogo()
  const [name, setName] = useState(brand.name ?? '')
  const [done, setDone] = useDone()
  const changed = name.trim() !== (brand.name ?? '')

  return (
    <Stack sx={{ gap: 2 }}>
      <Stack component="form" noValidate sx={{ gap: 1 }}
        onSubmit={(event) => { event.preventDefault(); rename.mutate(name, { onSuccess: () => setDone(t('Saved')) }) }}>
        <Field label={t('Name of the company or of the manager')} htmlFor="brand-name">
          <Input id="brand-name" maxLength={nameMaxLength} placeholder={t('Prime Condo Management')} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        {rename.isError && <ErrorNote>{errorMessage(rename.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          {changed && (
            <Button variant="contained" type="submit" fullWidth={false} disabled={rename.isPending} aria-label={t('Save the name')}>
              {rename.isPending ? t('Sending…') : t('Save')}
            </Button>
          )}
          {!changed && done && <Done>{done}</Done>}
        </Box>
      </Stack>

      <Stack sx={{ gap: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, ...muted }}>{t('Logo')}</Typography>
        {brand.logo
          ? (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ p: 1, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
                <BrandLogo id={brand.logo.id} label={t('Logo')} height={64} />
              </Box>
              <Confirm as="link" label={t('Remove')} name={t('Remove the logo')} yes={t('Yes, remove it')} pending={remove.isPending} onConfirm={() => remove.mutate()} />
            </Box>
          )
          : <Typography variant="body2" sx={muted}>{t('No logo yet.')}</Typography>}
        <Typography component="label" variant="body2" sx={pill}>
          {upload.isPending ? t('Sending…') : brand.logo ? t('Change the logo') : t('Send a logo')}
          <Box component="input" type="file" accept={acceptedPhotos} sx={visuallyHidden} disabled={upload.isPending}
            aria-label={brand.logo ? t('Change the logo') : t('Send a logo')}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) upload.mutate(file)
            }} />
        </Typography>
        <Typography variant="caption" component="p" sx={muted}>{t('A PNG, JPG or WebP image of up to 10 MB.')}</Typography>
        {upload.isError && <ErrorNote>{errorMessage(upload.error)}</ErrorNote>}
        {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
      </Stack>
    </Stack>
  )
}
