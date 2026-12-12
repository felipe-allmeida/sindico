import type { ReactElement } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useCurrentUser } from '../app/me'
import { session } from '../app/session'
import { ThemePicker } from '../components/composed/ThemePicker'
import { LogoutIcon } from '../components/icons'
import { roleLabel } from '../lib/labels'
import { useSignOut } from './useSignOut'

/** The top of the panel: the building, the person and their role, the theme and the way out. */
export function LayoutHeader(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const signOut = useSignOut()
  const client = useQueryClient()
  const navigate = useNavigate()

  function backToBuildings() {
    const back = session.backToAdmin()
    client.clear()
    navigate(back ? '/admin' : '/login', { replace: true })
  }

  return (
    <>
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
          <b className="block truncate font-display text-title leading-tight">{me.condoName}</b>
          <span className="text-caption text-muted">{t('Condo panel')}</span>
        </div>
        <div className="flex items-center gap-3 text-caption">
          <ThemePicker className="max-md:hidden" />
          <span className="text-right leading-tight">
            <b className="block font-semibold">{me.name}</b>
            <span className="text-muted">{roleLabel(me.role)}</span>
          </span>
          <button type="button" onClick={signOut} className="hidden min-h-[40px] items-center gap-1.5 rounded-full border border-line px-3 font-semibold hover:bg-accent-soft md:flex">
            <LogoutIcon width={16} height={16} /> {t('Sign out')}
          </button>
        </div>
      </header>
    </>
  )
}
