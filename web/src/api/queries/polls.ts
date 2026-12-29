// The polls of the building.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../client'
import type { Poll, PollCounting, PollTurnout } from '../types'
import { everyMinute, keys } from './shared'

export function usePolls(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'polls'], queryFn: () => api<Poll[]>('/building/polls'), enabled, refetchInterval: everyMinute })
}

/** Who voted in a poll and who did not, without what anybody chose. Only the team reads it. */
export function usePollTurnout(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...keys.building, 'polls', id, 'turnout'], queryFn: () => api<PollTurnout>(`/building/polls/${id}/turnout`), enabled })
}

/** A poll as the team writes it. */
export interface NewPoll {
  question: string
  explanation: string
  options: string[]
  counting: PollCounting
  ownersOnly: boolean
  lastDay: string
}

/** Every change to a poll reloads the polls and who voted in them. */
function useRefreshPolls() {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: [...keys.building, 'polls'] })
}

export function useOpenPoll() {
  const onSuccess = useRefreshPolls()
  return useMutation({ mutationFn: (body: NewPoll) => api<Poll>('/building/polls', { method: 'POST', body }), onSuccess })
}

export function useVoteInPoll() {
  const onSuccess = useRefreshPolls()
  return useMutation({
    mutationFn: ({ id, optionId }: { id: string; optionId: string }) => api<Poll>(`/building/polls/${id}/vote`, { method: 'PUT', body: { optionId } }),
    onSuccess,
  })
}

export function useChangePollLastDay() {
  const onSuccess = useRefreshPolls()
  return useMutation({
    mutationFn: ({ id, lastDay }: { id: string; lastDay: string }) => api<Poll>(`/building/polls/${id}/last-day`, { method: 'PUT', body: { lastDay } }),
    onSuccess,
  })
}

export function useClosePoll() {
  const onSuccess = useRefreshPolls()
  return useMutation({ mutationFn: (id: string) => api<Poll>(`/building/polls/${id}/close`, { method: 'PUT' }), onSuccess })
}
