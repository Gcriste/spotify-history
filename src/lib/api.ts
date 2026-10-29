export const errorFrom = async (response: Response, fallback: string) => {
  const payload = (await response.json().catch(() => null)) as {
    error?: string
  } | null
  return new Error(payload?.error ?? `${fallback} (${response.status})`)
}
