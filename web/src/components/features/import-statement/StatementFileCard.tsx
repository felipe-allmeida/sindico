import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { usePreviewImport } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { FileField, acceptedStatements } from '../files/FileField'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Select } from '../../design-system/select/Select'
import { accountLabel } from '../../../lib/labels'

type StatementFileCardProps = {
  file: File | null
  preview: ReturnType<typeof usePreviewImport>
  account: string
  accounts: string[]
  setAccount: (account: string) => void
  round: number
  choose: (file: File | null) => void
}

export function StatementFileCard({ file, preview, account, accounts, setAccount, round, choose }: StatementFileCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('1. Choose the file')}>
      <Box component="form" onSubmit={(event) => { event.preventDefault(); if (file) preview.mutate({ file, account }) }} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {accounts.length > 0 && (
          <Select id="import-account" label={t('Account of this statement')} helperText={t('The administrator has one statement for each account and each month. General is what every part of the building shares.')}
            value={account} onChange={(chosen) => { setAccount(chosen); preview.reset() }}
            options={['', ...accounts].map((option) => ({ value: option, label: accountLabel(option) }))} />
        )}
        <Field label={t('Statement file')} htmlFor="import-file" hint={t('The Excel (.xlsx) exported by the panel of the administrator, or the closed statement in PDF. Up to 10 MB. Sending the same file twice does not repeat any entry.')}>
          <FileField key={round} id="import-file" accept={acceptedStatements} onChange={choose} />
        </Field>
        {preview.isError && <ErrorNote>{errorMessage(preview.error)}</ErrorNote>}
        {!preview.data && (
          <Box>
            <Button variant="contained" type="submit" fullWidth={false} disabled={!file || preview.isPending}>{preview.isPending ? t('Reading…') : t('Check the file')}</Button>
          </Box>
        )}
      </Box>
    </Card>
  )
}
