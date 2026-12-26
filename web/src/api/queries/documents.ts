// The documents of the building.
import { useMutation, useQuery } from '@tanstack/react-query'
import { api, upload } from '../client'
import type { BuildingDocument, DocumentCategory, Obligation } from '../types'
import { everyMinute, keys, useRefreshBuilding } from './shared'

export function useDocuments() {
  // While the text of a document is being read the list is asked again every few seconds.
  return useQuery({
    queryKey: [...keys.building, 'documents'], queryFn: () => api<BuildingDocument[]>('/building/documents'),
    refetchInterval: (query) => (query.state.data?.some((d) => d.reading === 'Waiting') ? 5_000 : everyMinute),
  })
}

export interface NewCompletion {
  id: string
  doneOn: string
  note: string
  /** The proof, stored as a document of the building under this title before the completion is recorded. */
  proof: { file: File; title: string } | null
}

export function useCompleteObligation() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: async ({ id, doneOn, note, proof }: NewCompletion) => {
      const documentId = proof
        ? (await upload<BuildingDocument>('/building/documents', proof.file, { title: proof.title, category: 'Reports' })).id
        : null
      return api<Obligation>(`/building/obligations/${id}/completion`, { method: 'PUT', body: { doneOn, note, documentId } })
    },
    onSuccess,
  })
}

export function useUploadDocument() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ file, title, category, useInAnswers }: { file: File; title: string; category: DocumentCategory; useInAnswers: boolean }) =>
      upload<BuildingDocument>('/building/documents', file, { title, category, useInAnswers: useInAnswers ? 'true' : 'false' }),
    onSuccess,
  })
}

export function useAnswerFromDocument() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, use }: { id: string; use: boolean }) => api<BuildingDocument>(`/building/documents/${id}/answers`, { method: 'PUT', body: { use } }),
    onSuccess,
  })
}

export function useRemoveDocument() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (id: string) => api<void>(`/building/documents/${id}/remove`, { method: 'PUT' }), onSuccess })
}
