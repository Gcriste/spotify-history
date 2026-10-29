'use client'

import { useQuery } from '@tanstack/react-query'
import { errorFrom } from '@/lib/api'
import type { Highlight, HighlightsPayload } from '@/lib/highlights'

/** `import type` is erased, so the `server-only` guard is never tripped. */
export type { Highlight, HighlightsPayload }

/** These figures only move on `ingest:charts` + `db:refresh`. */
const STALE_TIME = 5 * 60 * 1000

export const useHighlights = () =>
  useQuery({
    queryKey: ['highlights'],
    queryFn: async (): Promise<HighlightsPayload> => {
      const response = await fetch('/api/highlights')

      if (!response.ok) {
        throw await errorFrom(response, 'Could not load highlights')
      }

      return response.json()
    },
    staleTime: STALE_TIME
  })
