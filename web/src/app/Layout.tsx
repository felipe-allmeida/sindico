import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { features } from './features'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useMe } from '../api/queries'
import { errorMessage } from '../api/client'
import { BellIcon, BuildingIcon, CalendarIcon, ChatBubbleIcon, CheckIcon, ChecklistIcon, PinIcon, StarIcon, FolderIcon, HomeIcon, InfoIcon, LogoutIcon, MailOpenIcon, MenuIcon, PeopleIcon, QuotesIcon, WalletIcon } from '../components/icons'
import { Button, ErrorNote, Loading, Page, ThemePicker, cx } from '../components/ui'
import { ErrorBoundary } from './ErrorBoundary'
import { Permission } from '../api/types'
import { roleLabel } from '../lib/labels'
import { MeContext, withPermissions } from './me'
import { session } from './session'

/** The phone bar shows three screen shortcuts alongside More. */
const onPhoneBar = 3
const navItemClass = 'flex min-h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-box px-1 py-1.5 text-center text-caption font-medium leading-tight md:flex-none'

export function Layout() {
  const { t } = useTranslation()
  const me = useMe()
  const navigate = useNavigate()
  const location = useLocation()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)

  function logout() {
    session.clear()
    client.clear()
    navigate('/login', { replace: true })
  }

  function backToBuildings() {
    const back = session.backToAdmin()
    client.clear()
    navigate(back ? '/admin' : '/login', { replace: true })
  }

  if (me.isPending) return <div className="p-8"><Loading /></div>
  if (me.isError) return <div className="p-8"><ErrorNote>{errorMessage(me.error)}</ErrorNote></div>

  const value = withPermissions(me.data)
  const links = [
    { to: '/', label: t('Home'), icon: HomeIcon, end: true, show: true },
    { to: '/tickets', label: value.can(Permission.TicketsHandle) ? t('Requests') : t('My requests'), icon: MailOpenIcon, end: false, show: value.can(Permission.TicketsOpen) },
    { to: '/conversations', label: t('Conversations'), icon: ChatBubbleIcon, end: false, show: value.can(Permission.TicketsHandle) },
    { to: '/commitments', label: t('Commitments'), icon: CheckIcon, end: false, show: value.can(Permission.ServiceRead) },
    { to: '/notices', label: t('Notices'), icon: BellIcon, end: false, show: value.can(Permission.BuildingRead) },
    { to: '/accounts', label: t('Accounts'), icon: WalletIcon, end: false, show: features.accounts && value.can(Permission.FinanceRead) },
    { to: '/procurements', label: t('Hirings'), icon: QuotesIcon, end: false, show: features.procurements && value.can(Permission.FinanceRead) },
    { to: '/obligations', label: t('Obligations'), icon: ChecklistIcon, end: false, show: value.can(Permission.BuildingRead) },
    { to: '/visits', label: t('Visits'), icon: PinIcon, end: false, show: features.visits && value.can(Permission.ServiceRead) },
    { to: '/survey', label: t('Survey'), icon: StarIcon, end: false, show: features.survey && value.can(Permission.ServiceRead) },
    { to: '/documents', label: t('Documents'), icon: FolderIcon, end: false, show: features.documents && value.can(Permission.BuildingRead) },
    { to: '/info', label: t('Information'), icon: InfoIcon, end: false, show: value.can(Permission.BuildingRead) },
    { to: '/areas', label: t('Common areas'), icon: StarIcon, end: false, show: value.can(Permission.BuildingRead) },
    { to: '/reservations', label: t('Bookings'), icon: CalendarIcon, end: false, show: value.can(Permission.BuildingRead) },
    { to: '/units', label: t('Units'), icon: BuildingIcon, end: false, show: value.can(Permission.UnitsRead) },
    { to: '/people', label: t('People'), icon: PeopleIcon, end: false, show: value.can(Permission.MembersRead) },
  ].filter((link) => link.show)

  const shortcuts = links.slice(0, onPhoneBar)
  const others = links.slice(onPhoneBar)
  const role = roleLabel(value.role)
  const link = ({ to, label, icon: Icon, end }: (typeof links)[number]) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      onClick={() => setOpen(false)}
      className={({ isActive }) =>
        cx(navItemClass,
          isActive ? 'bg-accent-soft text-accent' : 'opacity-85 hover:bg-rail-soft hover:opacity-100')
      }
    >
      <Icon width={22} height={22} />
      <span className="max-w-full">{label}</span>
    </NavLink>
  )

  return (
    <MeContext.Provider value={value}>
      <div className="min-h-full md:grid md:grid-cols-[108px_minmax(0,1fr)] print:block">
        <aside className="z-20 print:hidden bg-rail text-rail-ink max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:border-t max-md:border-rail-soft md:sticky md:top-0 md:h-screen md:overflow-y-auto md:py-3">
          <nav aria-label={t('Screens')} className="relative flex gap-1 px-1.5 py-1 md:flex-col md:px-2 md:py-0">
            {shortcuts.map(link)}
            <button type="button" aria-expanded={open} aria-controls="more-navigation" onClick={() => setOpen(!open)}
              className={cx(navItemClass, 'md:hidden', open ? 'bg-rail-soft' : 'opacity-85')}>
              <MenuIcon width={22} height={22} />
              {t('More')}
            </button>
            <div id="more-navigation" className={cx(open ? 'max-md:grid' : 'max-md:hidden',
              'max-md:absolute max-md:inset-x-0 max-md:bottom-full max-md:max-h-[75dvh] max-md:grid-cols-3 max-md:gap-1 max-md:overflow-y-auto max-md:rounded-t-card max-md:border-t max-md:border-rail-soft max-md:bg-rail max-md:p-3 md:contents')}>
              <p className="col-span-3 border-b border-rail-soft px-2 pb-3 text-small leading-tight md:hidden">
                <b className="block font-semibold">{value.name}</b>
                <span className="opacity-85">{role}</span>
              </p>
              {others.map(link)}
              <label className="col-span-3 flex items-center justify-between gap-3 px-2 py-1 text-small font-semibold md:hidden">
                {t('Theme')}
                <ThemePicker />
              </label>
              <button type="button" onClick={logout} className={cx(navItemClass, 'opacity-85 hover:bg-rail-soft hover:opacity-100 md:hidden')}>
                <LogoutIcon width={22} height={22} />
                <span className="max-w-full">{t('Sign out')}</span>
              </button>
            </div>
          </nav>
        </aside>

        <div className="min-w-0">
          {session.cameFromAdmin() && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-rail px-4 py-2 print:hidden text-caption text-rail-ink md:px-8">
              <span>{t('You are in this building as administrator, with the powers of the manager.')}</span>
              <button type="button" onClick={backToBuildings} className="min-h-[36px] rounded-full border border-rail-soft px-3 font-semibold hover:bg-rail-soft">
                {t('Back to buildings')}
              </button>
            </div>
          )}
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line bg-surface px-4 py-3 print:hidden md:px-8">
            <div className="min-w-0">
              <b className="block truncate font-display text-title leading-tight">{value.condoName}</b>
              <span className="text-caption text-muted">{t('Condo panel')}</span>
            </div>
            <div className="flex items-center gap-3 text-caption">
              <ThemePicker className="max-md:hidden" />
              <span className="text-right leading-tight">
                <b className="block font-semibold">{value.name}</b>
                <span className="text-muted">{role}</span>
              </span>
              <button type="button" onClick={logout} className="hidden min-h-[40px] items-center gap-1.5 rounded-full border border-line px-3 font-semibold hover:bg-accent-soft md:flex">
                <LogoutIcon width={16} height={16} /> {t('Sign out')}
              </button>
            </div>
          </header>
          <main className="px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-7">
            <ErrorBoundary resetKey={location.pathname} fallback={(retry) => <PageFailure retry={retry} />}>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </MeContext.Provider>
  )
}

/** What a screen shows when it fails to draw. The menu and the header stay, so the person can go elsewhere. */
function PageFailure({ retry }: { retry: () => void }) {
  const { t } = useTranslation()
  return (
    <Page>
      <ErrorNote>{t('This screen could not be shown. The menu still works.')}</ErrorNote>
      <div><Button onClick={retry}>{t('Try again')}</Button></div>
    </Page>
  )
}
