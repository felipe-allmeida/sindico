// Signing in and the account of the person: the ways in, the profile, the password and the remembered devices.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { session } from '../../app/session/session'
import { api } from '../client'
import type { Me, RememberedDevice, Session, SignInOptions } from '../types'
import { everyMinute, keys } from './shared'

/** Asks for a session in another building of the person; the caller swaps the sessions. */
export function useSwitchCondo() {
  return useMutation({ mutationFn: (condoId: string) => api<Session>('/auth/switch-condo', { method: 'POST', body: { condoId } }) })
}

/** Asks the server which ways of signing in it offers. Without an answer the screen offers the e-mail code. */
export function useSignInOptions() {
  return useQuery({ queryKey: ['sign-in-options'], queryFn: () => api<SignInOptions>('/auth/options'), staleTime: Infinity, retry: false })
}

/**
 * Asks for a link to create or change the password, sent to the e-mail given.
 * @remarks The server answers the same whether the e-mail is registered or not, so the answer says nothing about it.
 */
export function useRequestPasswordLink() {
  return useMutation({ mutationFn: (email: string) => api<void>('/auth/password-link', { method: 'POST', body: { email } }) })
}

export function useMe(enabled = true) {
  return useQuery({ queryKey: keys.me, queryFn: () => api<Me>('/me'), enabled, staleTime: 5 * everyMinute })
}

/**
 * Changes the name and the phone of the person signed in. The phone is sent every time: an empty one removes it.
 * @remarks The e-mail does not change here; it needs a code sent to the new address.
 */
export function useUpdateMe() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; phone: string | null }) => api<{ name: string; email: string; phone: string | null }>('/me', { method: 'PUT', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.me }),
  })
}

/**
 * Creates the password of the person signed in, or replaces the one they have.
 * @remarks Who has a password sends the current one; who has none sends only the new one.
 */
export function useChangePassword() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { current?: string; password: string }) => api<void>('/me/password', { method: 'PUT', body }),
    onSuccess: () => {
      // The server ends every device remembered before the new password, this one too; the list of them is read again with the person.
      session.forget()
      return client.invalidateQueries({ queryKey: keys.me })
    },
  })
}

/** The devices on which the person stays signed in to this building. */
export function useDevices() {
  return useQuery({ queryKey: keys.devices, queryFn: () => api<RememberedDevice[]>('/me/devices') })
}

/** Ends a remembered device, which then asks to sign in again. */
export function useEndDevice() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api<void>(`/me/devices/${id}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.devices }),
  })
}
