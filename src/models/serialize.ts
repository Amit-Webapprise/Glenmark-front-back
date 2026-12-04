/**
 * Recursively converts Prisma BigInt / Decimal / Date values into JSON-safe primitives.
 */
export function serializeData<T>(data: T): T {
  if (data === null || data === undefined) {
    return data
  }
  if (typeof data === 'bigint') {
    const asNumber = Number(data)
    return (Number.isSafeInteger(asNumber) ? asNumber : data.toString()) as unknown as T
  }
  if (data instanceof Date) {
    return data.toISOString() as unknown as T
  }
  if (typeof data === 'object') {
    // Prisma Decimal objects expose toNumber() or d/e/s internals
    const maybeDecimal = data as { toNumber?: () => number; constructor?: { name?: string } }
    if (typeof maybeDecimal.toNumber === 'function') {
      return maybeDecimal.toNumber() as unknown as T
    }
    if (Array.isArray(data)) {
      return data.map((item) => serializeData(item)) as unknown as T
    }
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      out[k] = serializeData(v)
    }
    return out as T
  }
  return data
}
