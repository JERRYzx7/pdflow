export const SOURCE_COLOR_PALETTE = [
  '#f97316',
  '#3b82f6',
  '#22c55e',
  '#a855f7',
  '#ef4444',
  '#14b8a6',
  '#eab308',
  '#ec4899',
]

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

export function colorForSource(sourceFileId: string): string {
  const index = hashString(sourceFileId) % SOURCE_COLOR_PALETTE.length
  return SOURCE_COLOR_PALETTE[index]
}
