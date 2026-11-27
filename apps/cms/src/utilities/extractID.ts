export function extractID(value: unknown): string | number | undefined {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'object' && 'id' in value) {
    const id = (value as { id?: unknown }).id
    if (typeof id === 'string' || typeof id === 'number') return id
    return undefined
  }
  if (typeof value === 'string' || typeof value === 'number') return value
  return undefined
}
