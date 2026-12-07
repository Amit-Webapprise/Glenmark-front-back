export async function postWebinarManagementAction<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> | FormData,
  isMultipart = false
): Promise<{ message: string } & T> {
  const res = await fetch(`/api/webinars/management/${action}`, {
    method: 'POST',
    ...(isMultipart
      ? { body: payload as FormData }
      : {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.success === false) {
    throw new Error(json.error || json.message || 'Action failed')
  }
  return { message: 'Success', ...json }
}

export async function getWebinarManagementAction<T = Record<string, unknown>>(
  action: string,
  queryParams: Record<string, string | number>
): Promise<T> {
  const sp = new URLSearchParams()
  for (const [key, val] of Object.entries(queryParams)) {
    sp.set(key, String(val))
  }
  const res = await fetch(`/api/webinars/management/${action}?${sp.toString()}`)
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.success === false) {
    throw new Error(json.error || json.message || 'Failed to fetch data')
  }
  return json as T
}
