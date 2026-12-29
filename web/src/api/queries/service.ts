// The service of the management company: the contract, the brand, the visits and the surveys.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, upload } from '../client'
import type { Brand, Contract, Survey, SurveyComment, Visit, VisitPhoto, Visits } from '../types'
import { everyMinute, keys } from './shared'

/** The contract, with how each written commitment was marked in a month. */
export function useContract(month?: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.service, 'contract', month ?? 'now'],
    queryFn: () => api<Contract>(month ? `/service/contract?month=${month}` : '/service/contract'),
    enabled,
  })
}

export type ContractInput = Omit<Contract, 'custom' | 'updatedAt'> & { custom: { id?: string; text: string }[] }

export function useMarkCommitment(month: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, kept }: { id: string; kept: boolean | null }) =>
      api<Contract>(`/service/commitments/${id}/marks/${month}`, { method: 'PUT', body: { kept } }),
    onSuccess: () => void client.invalidateQueries({ queryKey: [...keys.service, 'contract'] }),
  })
}

/** New terms change the target of the requests and the quotes asked of each hiring, so everything is read again. */
export function useChangeContract() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: ContractInput) => api<Contract>('/service/contract', { method: 'PUT', body }),
    onSuccess: () => void client.invalidateQueries(),
  })
}

/** The address of a stored logo. A new logo has a new address, so a cached one is never shown in its place. */
export const logoPath = (id: string) => `/service/brand/logo/${id}`

export function useBrand() {
  return useQuery({ queryKey: [...keys.service, 'brand'], queryFn: () => api<Brand>('/service/brand') })
}

/** Each change answers the whole brand, which takes the place of the one read. */
function useBrandChange<T>(mutationFn: (input: T) => Promise<Brand>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSuccess: (brand) => client.setQueryData([...keys.service, 'brand'], brand) })
}

export const useRenameBrand = () => useBrandChange((name: string) => api<Brand>('/service/brand', { method: 'PUT', body: { name } }))

export const useUploadLogo = () => useBrandChange((file: File) => upload<Brand>('/service/brand/logo', file))

export const useRemoveLogo = () => useBrandChange(() => api<Brand>('/service/brand/logo', { method: 'DELETE' }))

export function useVisits(month: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.service, 'visits', month],
    queryFn: () => api<Visits>(month ? `/service/visits?month=${month}` : '/service/visits'),
    enabled,
    refetchInterval: everyMinute,
  })
}

export function useSurveys(enabled = true) {
  return useQuery({ queryKey: [...keys.service, 'surveys'], queryFn: () => api<Survey[]>('/service/surveys'), enabled, refetchInterval: everyMinute })
}

export function useSurveyComments(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...keys.service, 'surveys', id, 'comments'], queryFn: () => api<SurveyComment[]>(`/service/surveys/${id}/comments`), enabled })
}

/** Every change to visits or surveys invalidates both. */
function useRefreshService() {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: keys.service })
}

/** Sends the photos of a visit one at a time and returns how many could not be sent. */
async function sendPhotos(visitId: string, photos: File[]): Promise<number> {
  let failed = 0
  for (const photo of photos) {
    await upload<VisitPhoto>(`/service/visits/${visitId}/photos`, photo).catch(() => { failed += 1 })
  }
  return failed
}

export function useRecordVisit() {
  const onSettled = useRefreshService()
  return useMutation({
    /** The visit is recorded first; a photo that fails does not undo it and is counted in `failedPhotos`. */
    mutationFn: async ({ date, notes, photos }: { date: string; notes: string; photos: File[] }) => {
      const visit = await api<Visit>('/service/visits', { method: 'POST', body: { date, notes } })
      return { visit, failedPhotos: await sendPhotos(visit.id, photos) }
    },
    onSettled,
  })
}

export function useAddVisitPhotos() {
  const onSettled = useRefreshService()
  return useMutation({
    mutationFn: async ({ id, photos }: { id: string; photos: File[] }) => ({ failedPhotos: await sendPhotos(id, photos) }),
    onSettled,
  })
}

export function useVoidVisit() {
  const onSuccess = useRefreshService()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api<Visit>(`/service/visits/${id}/void`, { method: 'PUT', body: { reason } }),
    onSuccess,
  })
}

export function useOpenSurvey() {
  const onSuccess = useRefreshService()
  return useMutation({ mutationFn: (body: { title: string }) => api<Survey>('/service/surveys', { method: 'POST', body }), onSuccess })
}

export function useCloseSurvey() {
  const onSuccess = useRefreshService()
  return useMutation({ mutationFn: (id: string) => api<Survey>(`/service/surveys/${id}/close`, { method: 'PUT' }), onSuccess })
}

export function useAnswerSurvey() {
  const onSuccess = useRefreshService()
  return useMutation({
    mutationFn: ({ id, score, comment }: { id: string; score: number; comment: string }) =>
      api<Survey>(`/service/surveys/${id}/answer`, { method: 'PUT', body: { score, comment } }),
    onSuccess,
  })
}
