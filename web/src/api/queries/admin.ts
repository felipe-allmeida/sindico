// The administrator of the service: the buildings, entering one and the simulated conversation.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../client'
import type { AdminCondo, Session } from '../types'
import { keys } from './shared'

export function useAdminCondos() {
  return useQuery({ queryKey: keys.adminCondos, queryFn: () => api<AdminCondo[]>('/admin/condos') })
}

/** Sends a message as if it came from a phone on WhatsApp and returns the replies. Nothing goes to Meta. */
export function useSimulateChat() {
  return useMutation({
    mutationFn: (body: { phone: string; text: string }) => api<{ replies: string[] }>('/admin/chat', { method: 'POST', body }),
  })
}

export function useCreateCondo() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { condoName: string; managerName: string; managerEmail: string }) =>
      api<{ condoId: string }>('/admin/condos', { method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.adminCondos }),
  })
}

/** Asks for a session inside the building; the caller swaps the sessions. */
export function useEnterCondo() {
  return useMutation({ mutationFn: (id: string) => api<Session>(`/admin/condos/${id}/enter`, { method: 'POST', body: {} }) })
}
