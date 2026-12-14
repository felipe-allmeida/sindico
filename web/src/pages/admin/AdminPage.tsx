import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { ChatSimulator } from '../../components/features/conversations/ChatSimulator'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAdminCondos, useEnterCondo } from '../../api/queries'
import { errorMessage } from '../../api/client'
import type { AdminCondo } from '../../api/types'
import { session } from '../../app/session/session'
import { Icon } from '../../components/design-system/icon/Icon'
import { Button } from '../../components/design-system/button/Button'
import { Done, useDone } from '../../components/design-system/done/Done'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { NewCondo } from '../../components/features/admin/NewCondo'
import { CondoList } from '../../components/features/admin/CondoList'

/** The screen of the people who run the service: every building, a way in and a way to create one. */
export function AdminPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const client = useQueryClient()
  const condos = useAdminCondos()
  const enter = useEnterCondo()
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useDone(10000)

  function logout() {
    session.clear()
    client.clear()
    navigate('/login', { replace: true })
  }

  async function open(condo: AdminCondo) {
    const inside = await enter.mutateAsync(condo.id).catch(() => null)
    if (!inside) return
    session.enter(inside)
    client.clear()
    navigate('/', { replace: true })
  }

  return (
    <Box sx={{ minHeight: '100%' }}>
      <Box component="header" sx={{
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5,
        bgcolor: 'rail.main', color: 'rail.contrastText', px: { xs: 2, md: 4 }, py: 1.5,
      }}>
        <div>
          <Typography component="b" variant="title" sx={{ display: 'block', lineHeight: 1.25 }}>{t('Service administration')}</Typography>
          <Typography component="span" variant="caption" sx={{ opacity: 0.85 }}>{t('Above every building')}</Typography>
        </div>
        <ButtonBase type="button" onClick={logout}
          sx={{ display: 'flex', minHeight: 40, alignItems: 'center', gap: 0.75, borderRadius: 999, border: 1, borderColor: 'rail.soft', px: 1.5, typography: 'caption', fontWeight: 600, '&:hover': { bgcolor: 'rail.soft' } }}>
          <Icon name="Logout" size={16} /> {t('Sign out')}
        </ButtonBase>
      </Box>

      <Box component="main" sx={{ mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2.5, maxWidth: 980, px: { xs: 2, md: 4 }, py: { xs: 3, md: 4 } }}>
        <PageHeader title={t('Buildings')} description={condos.data && t('{{count}} buildings', { count: condos.data.length })}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            {notice && <Done>{notice}</Done>}
            {!adding && <Button variant="contained" onClick={() => { setAdding(true); setNotice(null) }}>{t('New building')}</Button>}
          </Box>
        </PageHeader>

        {adding && <NewCondo onClose={() => setAdding(false)} onDone={(name) => { setNotice(t('{{name}} was created. The manager signs in with the e-mail given.', { name })); setAdding(false) }} />}
        {enter.isError && <ErrorNote>{errorMessage(enter.error)}</ErrorNote>}

        {condos.isPending && <Loading />}
        {condos.isError && <ErrorNote>{errorMessage(condos.error)}</ErrorNote>}
        {condos.data && (
          <CondoList condos={condos.data} open={open} entering={enter.isPending} />
        )}
        <Typography component="p" variant="caption" sx={{ color: 'text.secondary' }}>{t('Entering a building gives you the powers of its manager. Each entry is written to the access log of that building.')}</Typography>
        <ChatSimulator />
      </Box>
    </Box>
  )
}
