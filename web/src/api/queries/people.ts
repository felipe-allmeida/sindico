// The members of the building and the directory of employees.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../client'
import type { EmployeeContact, EmployeeDetails, EmployeeFunction, Member, Role } from '../types'
import { everyMinute, keys, useRefresh } from './shared'

export function useMembers(enabled = true) {
  return useQuery({ queryKey: keys.members, queryFn: () => api<Member[]>('/members'), enabled, refetchInterval: everyMinute })
}

export function useEmployees(enabled: boolean, canManage: boolean) {
  return useQuery({
    queryKey: [...keys.employees, canManage],
    queryFn: () => api<(EmployeeContact | EmployeeDetails)[]>('/members/employees'), enabled, refetchInterval: everyMinute,
  })
}

export function useSaveEmployee(id?: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; email: string; phone?: string; jobFunction: EmployeeFunction; unitId?: string; showContact: boolean }) =>
      id ? api<void>(`/members/employees/${id}`, { method: 'PUT', body }) : api<void>('/members/employees', { method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.employees }),
  })
}

export function useRemoveEmployee() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api<void>(`/members/employees/${id}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.employees }),
  })
}

/** Takes a person out of the building, with the links to its units; their requests stay. */
export function useRemoveMember() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (userId: string) => api<void>(`/members/${userId}`, { method: 'DELETE' }),
    onSuccess,
  })
}

export function useChangeRole() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: Role }) => api<void>(`/members/${userId}/role`, { method: 'PUT', body: { role } }),
    onSuccess,
  })
}

/** Changes the e-mail a person signs in with. */
export function useChangeEmail() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: ({ userId, email }: { userId: string; email: string }) => api<void>(`/members/${userId}/email`, { method: 'PUT', body: { email } }),
    onSuccess,
  })
}

export function useAddMember() {
  const onSuccess = useRefresh()
  return useMutation({
    // A phone that is not sent stays as it is; an empty one is cleared.
    mutationFn: (body: { name: string; email: string; role: Role; phone?: string }) =>
      api<{ userId: string; role: Role }>('/members', { method: 'POST', body }),
    onSuccess,
  })
}
