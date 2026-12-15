import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router'
import { useConfirmImport, useImports, usePreviewImport, useStatement } from '../../api/queries'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Split } from '../../components/design-system/split/Split'
import { AccountsTabs } from '../../components/features/accounts/AccountsTabs'
import { StatementFileCard } from '../../components/features/import-statement/StatementFileCard'
import { StatementConfirmationCard } from '../../components/features/import-statement/StatementConfirmationCard'
import { StatementLinesCard } from '../../components/features/import-statement/StatementLinesCard'
import { ImportedStatementsCard } from '../../components/features/import-statement/ImportedStatementsCard'
import { ImportSteps } from '../../components/features/import-statement/ImportSteps'

export { namesAnotherAccount } from '../../components/features/import-statement/Overview'

export function ImportStatementPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  // The statement of the current month is only asked for the list of accounts of the building.
  const accounts = useStatement('', writes).data?.accounts ?? []
  const imports = useImports(writes)
  const preview = usePreviewImport()
  const confirm = useConfirmImport()
  const [file, setFile] = useState<File | null>(null)
  const [account, setAccount] = useState('')
  // Changing this key empties the file field, which the browser does not let the page set.
  const [round, setRound] = useState(0)

  if (!writes) return <Navigate to="/accounts" replace />

  const restart = () => { setFile(null); preview.reset(); confirm.reset(); setRound(round + 1) }
  const choose = (chosen: File | null) => { setFile(chosen); preview.reset(); confirm.reset() }
  const done = confirm.data
  const shown = done ?? preview.data
  const fund = shown?.book === 'ReserveFund'

  return (
    <Page>
      <PageHeader title={t('Accounts')}
        description={t('Send the statement of the administrator, in Excel or PDF. You check the entries first, and nothing is recorded before you confirm.')} />
      <AccountsTabs current="import" />
      <ImportSteps current={done ? 'record' : shown ? 'check' : 'send'} done={done !== undefined} />

      <Split aside={<ImportedStatementsCard imports={imports.data} failed={imports.isError} error={imports.error} accounts={accounts} />}>
        {!done && (
          <StatementFileCard file={file} preview={preview} account={account} accounts={accounts} setAccount={setAccount} round={round} choose={choose} />
        )}

        {shown && (
          <StatementConfirmationCard done={done} shown={shown} accounts={accounts} confirm={confirm} fund={fund} file={file} account={account} restart={restart} />
        )}

        {shown && !done && !fund && (
          <StatementLinesCard lines={shown.lines} />
        )}
      </Split>
    </Page>
  )
}
