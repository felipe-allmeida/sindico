import { useState, type ReactElement } from 'react'
import { NavLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '../app/me'
import { isOn, routes, type AppRoute, type MenuEntry } from '../app/routes'
import { ThemePicker } from '../components/composed/ThemePicker'
import { LogoutIcon, MenuIcon } from '../components/icons'
import { cx } from '../lib/cx'
import { roleLabel } from '../lib/labels'
import { useSignOut } from './useSignOut'

/** The phone bar shows three screen shortcuts alongside More. */
const onPhoneBar = 3
const navItemClass = 'flex min-h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-box px-1 py-1.5 text-center text-caption font-medium leading-tight md:flex-none'

type Entry = AppRoute & { menu: MenuEntry }

/** The menu, from routes.tsx: a rail on the side of a wide screen, and on a phone a bar at the bottom with the rest under More. */
export function LayoutNavigation(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const signOut = useSignOut()
  const [open, setOpen] = useState(false)

  const entries = routes.filter((route): route is Entry =>
    route.menu !== undefined && isOn(route) && (route.menu.permission === null || me.can(route.menu.permission)))
  const shortcuts = entries.slice(0, onPhoneBar)
  const others = entries.slice(onPhoneBar)

  const link = ({ path, menu: { label, icon: Icon, end } }: Entry) => (
    <NavLink
      key={path}
      to={path}
      end={end}
      onClick={() => setOpen(false)}
      className={({ isActive }) =>
        cx(navItemClass,
          isActive ? 'bg-accent-soft text-accent' : 'opacity-85 hover:bg-rail-soft hover:opacity-100')
      }
    >
      <Icon width={22} height={22} />
      <span className="max-w-full">{label(t, me.can)}</span>
    </NavLink>
  )

  return (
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
            <b className="block font-semibold">{me.name}</b>
            <span className="opacity-85">{roleLabel(me.role)}</span>
          </p>
          {others.map(link)}
          <label className="col-span-3 flex items-center justify-between gap-3 px-2 py-1 text-small font-semibold md:hidden">
            {t('Theme')}
            <ThemePicker />
          </label>
          <button type="button" onClick={signOut} className={cx(navItemClass, 'opacity-85 hover:bg-rail-soft hover:opacity-100 md:hidden')}>
            <LogoutIcon width={22} height={22} />
            <span className="max-w-full">{t('Sign out')}</span>
          </button>
        </div>
      </nav>
    </aside>
  )
}
