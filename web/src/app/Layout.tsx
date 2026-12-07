import { NavLink, Outlet, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useMe } from '../api/queries'
import { errorMessage } from '../api/client'
import { BellIcon, BuildingIcon, CalendarIcon, ChatIcon, FolderIcon, HomeIcon, LogoutIcon, PeopleIcon, QuotesIcon, WalletIcon } from '../components/icons'
import { ErrorNote, Loading, cx } from '../components/ui'
import { Permission } from '../api/types'
import { roleLabel } from '../lib/labels'
import { MeContext, withPermissions } from './me'
import { session } from './session'

export function Layout() {
  const { t } = useTranslation()
  const me = useMe()
  const navigate = useNavigate()
  const client = useQueryClient()

  function logout() {
    session.clear()
    client.clear()
    navigate('/login', { replace: true })
  }

  if (me.isPending) return <div className="p-8"><Loading /></div>
  if (me.isError) return <div className="p-8"><ErrorNote>{errorMessage(me.error)}</ErrorNote></div>

  const value = withPermissions(me.data)
  const links = [
    { to: '/', label: t('Home'), icon: HomeIcon, end: true, show: true },
    { to: '/tickets', label: value.can(Permission.TicketsHandle) ? t('Requests') : t('My requests'), icon: ChatIcon, end: false, show: value.can(Permission.TicketsOpen) },
    { to: '/notices', label: t('Notices'), icon: BellIcon, end: false, show: value.can(Permission.BuildingRead) },
    { to: '/accounts', label: t('Accounts'), icon: WalletIcon, end: false, show: value.can(Permission.FinanceRead) },
    { to: '/procurements', label: t('Hirings'), icon: QuotesIcon, end: false, show: value.can(Permission.FinanceRead) },
    { to: '/obligations', label: t('Obligations'), icon: CalendarIcon, end: false, show: value.can(Permission.BuildingRead) },
    { to: '/documents', label: t('Documents'), icon: FolderIcon, end: false, show: value.can(Permission.BuildingRead) },
    { to: '/units', label: t('Units'), icon: BuildingIcon, end: false, show: value.can(Permission.UnitsRead) },
    { to: '/people', label: t('People'), icon: PeopleIcon, end: false, show: value.can(Permission.MembersRead) },
  ].filter((link) => link.show)

  return (
    <MeContext.Provider value={value}>
      <div className="min-h-full md:grid md:grid-cols-[216px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-4 bg-rail px-3.5 py-4 text-rail-ink md:sticky md:top-0 md:h-screen md:gap-6 md:py-5">
          <div className="flex items-center justify-between gap-3 md:block">
            <div>
              <b className="block font-display text-[18px] leading-tight">{value.condoName}</b>
              <span className="text-[13.5px] opacity-75">{t('Condo panel')}</span>
            </div>
            <button type="button" onClick={logout} className="flex items-center gap-1.5 text-[13.5px] underline underline-offset-4 md:hidden">
              {t('Sign out')}
            </button>
          </div>
          <nav aria-label={t('Screens')} className="-mx-1 flex gap-1 overflow-x-auto px-1 md:mx-0 md:flex-col md:overflow-visible md:px-0">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cx('flex flex-none items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 py-2 font-semibold opacity-80 hover:bg-rail-soft hover:opacity-100', isActive && 'bg-rail-soft opacity-100')
                }
              >
                <Icon />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-auto hidden flex-col gap-1 text-[13.5px] md:flex">
            <span className="font-semibold">{value.name}</span>
            <span className="opacity-75">{roleLabel(value.role)}</span>
            <button type="button" onClick={logout} className="mt-2 flex items-center gap-1.5 self-start underline underline-offset-4">
              <LogoutIcon width={16} height={16} /> {t('Sign out')}
            </button>
          </div>
        </aside>

        <div className="min-w-0">
          <main className="px-4 pb-12 pt-5 md:px-8 md:pt-7">
            <Outlet />
          </main>
        </div>
      </div>
    </MeContext.Provider>
  )
}
