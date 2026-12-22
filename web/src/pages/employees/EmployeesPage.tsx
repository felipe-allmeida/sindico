import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../api/client'
import { useEmployees, useUnits } from '../../api/queries'
import { Permission, type EmployeeDetails } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Done, useDone } from '../../components/design-system/done/Done'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { SearchField } from '../../components/design-system/search-field/SearchField'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { EmployeeForm } from '../../components/features/employees/EmployeeForm'
import { ManagementTeamAccounts } from '../../components/features/employees/ManagementTeamAccounts'
import { folded, PageFooter, perPage } from '../../components/features/units/PageFooter'
import { employeeFunctionLabel, unitLabel } from '../../lib/labels'
import { phoneLabel } from '../../lib/phone'

/** The employees of the building, ten at a time, and the form to add or correct one. The address keeps the search and the page. */
export function EmployeesPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canRead = me.can(Permission.BuildingRead)
  const canManage = me.can(Permission.MembersManage)
  const employees = useEmployees(canRead, canManage)
  const units = useUnits(canManage && me.can(Permission.UnitsRead))
  const [form, setForm] = useState<'new' | EmployeeDetails | null>(null)
  const [notice, setNotice] = useDone()
  const [removed, setRemoved] = useDone()
  const address = useAddress()
  const query = address.text('q')
  const page = address.page
  const setQuery = (value: string) => address.change({ q: value })
  const setPage = (next: number) => address.change({ page: next })

  if (!canRead) return <ErrorNote>{t('You do not have permission to do this.')}</ErrorNote>

  if (canManage && form) {
    const employee = form === 'new' ? undefined : form
    return (
      <Page>
        <PageHeader title={employee ? t('Correct {{name}}', { name: employee.name }) : t('Add employee')} />
        <Box sx={{ width: '100%', maxWidth: 820 }}>
          <EmployeeForm employee={employee} units={units.data} onClose={() => setForm(null)} onDone={(message) => {
            setForm(null)
            if (employee) setRemoved(message)
            else { setNotice(message); setQuery('') }
          }} />
          {units.isError && <ErrorNote>{errorMessage(units.error)}</ErrorNote>}
        </Box>
      </Page>
    )
  }

  const unitLabels = new Map(units.data?.map((unit) => [unit.id, unitLabel(unit)]))
  const search = folded(query.trim())
  const found = employees.data?.filter((employee) =>
    folded(`${employee.name} ${employeeFunctionLabel(employee.jobFunction)}`).includes(search)) ?? []
  const shown = Math.min(page, Math.max(1, Math.ceil(found.length / perPage)))
  const visible = found.slice((shown - 1) * perPage, shown * perPage)
  const add = canManage && (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
      {notice && <Done>{notice}</Done>}
      <Button variant="contained" onClick={() => { setForm('new'); setNotice(null); setRemoved(null) }}>{t('Add employee')}</Button>
    </Box>
  )

  return (
    <Page>
      <PageHeader title={t('Employees')}>
        {!employees.isPending && employees.data?.length !== 0 && add}
      </PageHeader>
      {removed && <Done>{removed}</Done>}
      {employees.isPending && <Skeleton rows={4} label={t('Loading the employees')} />}
      {employees.isError && <ErrorNote>{errorMessage(employees.error)}</ErrorNote>}
      {employees.data?.length === 0 && <EmptyState action={add}>{t('No employees registered yet.')}</EmptyState>}
      {!!employees.data?.length && (
        <Box sx={{ display: 'flex' }}>
          <SearchField label={t('Search by name or job function')} value={query} onChange={setQuery} />
        </Box>
      )}
      {!!employees.data?.length && !visible.length && (
        <EmptyState action={<Button variant="outlined" color="inherit" onClick={() => setQuery('')}>{t('Clear the search')}</Button>}>
          {t('No employees found.')}
        </EmptyState>
      )}
      {visible.length > 0 && (
        <Card>
          <List dividers aria-label={t('Employees')}>
            {visible.map((employee) => {
              const details = canManage && 'email' in employee ? employee : null
              const unit = details?.unitId ? unitLabels.get(details.unitId) : undefined
              return (
                <ListItem key={employee.id}>
                  <Box sx={{ width: '100%', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography variant="title">{employee.name}</Typography>
                      <Typography variant="body2">{employeeFunctionLabel(employee.jobFunction)}</Typography>
                      {details && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{details.email}</Typography>}
                      {employee.phone && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{phoneLabel(employee.phone)}</Typography>}
                      {unit && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Unit {{number}}', { number: unit })}</Typography>}
                    </Box>
                    {details && <Button variant="outlined" color="inherit" size="small" aria-label={t('Correct {{name}}', { name: details.name })}
                      onClick={() => { setForm(details); setNotice(null) }}>{t('Correct')}</Button>}
                  </Box>
                </ListItem>
              )
            })}
          </List>
          <PageFooter page={shown} total={found.length} label={t('Pages of the employees')} onPage={setPage} />
        </Card>
      )}
      {canManage && <ManagementTeamAccounts units={units.data} />}
    </Page>
  )
}
