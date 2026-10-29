import { showErrorToast } from '@/components/common/toast-store'
import type { Mutation, Query } from '@tanstack/react-query'

export type ErrorToastMeta = {
  /** Set false where the error is already shown beside the control that retries it. */
  errorToast?: false
  toastId?: string
}

const FALLBACK_MESSAGE = 'Something went wrong. Please try again.'

const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : FALLBACK_MESSAGE

const metaOf = (meta: unknown) => (meta ?? {}) as ErrorToastMeta

export const reportQueryError = (
  error: unknown,
  query: Query<unknown, unknown, unknown>
) => {
  const meta = metaOf(query.meta)
  if (meta.errorToast === false) return

  showErrorToast(messageOf(error), meta.toastId)
}

export const reportMutationError = (
  error: unknown,
  _variables: unknown,
  _onMutateResult: unknown,
  mutation: Mutation<unknown, unknown, unknown>
) => {
  const meta = metaOf(mutation.meta)
  if (meta.errorToast === false) return

  showErrorToast(messageOf(error), meta.toastId)
}
