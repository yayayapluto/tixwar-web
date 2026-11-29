import type { components } from '@api-types'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  getDebugLoadProgressByRunId,
  getDebugStream,
  postDebugChaos,
  postDebugLoad,
} from '@/lib/client'
import { useSse } from '@/lib/sse'

export type DebugLoadRequest = components['schemas']['DebugLoadRequest']
export type DebugChaosRequest = components['schemas']['DebugChaosRequest']
export type LoadProgress = components['schemas']['LoadProgress']

// Live progress of an in-flight load run. Polls every 250 ms while the run
// is active; the API keeps a run's progress for a few minutes after it ends.
export function useDebugLoadProgress(runId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['debug-load-progress', runId],
    queryFn: async (): Promise<LoadProgress | null> => {
      if (!runId) return null
      const res = await getDebugLoadProgressByRunId({ path: { runId } })
      return res.data?.data ?? null
    },
    enabled: enabled && runId !== null,
    refetchInterval: 250,
  })
}

export function useDebugLoad() {
  return useMutation({
    mutationFn: async ({ input, signal }: { input: DebugLoadRequest; signal?: AbortSignal }) => {
      // The generated client passes `signal` through to fetch (its Config
      // extends RequestInit), so aborting cancels the in-flight request.
      const res = await postDebugLoad({ body: input, signal, throwOnError: true })
      return res
    },
  })
}

// fetch rejects an aborted request with a DOMException named AbortError;
// the client error interceptor only runs for HTTP responses, so it reaches
// the mutation untouched (and is not an ApiError, so the global
// MutationCache.onError does not toast it either).
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

export function useDebugChaos() {
  return useMutation({
    mutationFn: async (input: DebugChaosRequest) => {
      const res = await postDebugChaos({ body: input, throwOnError: true })
      return res.data
    },
  })
}

export function useDebugStream(enabled: boolean, onMessage: (trace: unknown) => void) {
  useSse(enabled, [], (signal) =>
    getDebugStream({
      signal,
      onSseEvent: (ev) => {
        if (ev.event === 'message') onMessage(ev.data)
      },
    }),
  )
}
