import type { SourceKind } from '../core/types'

export type DetectedKind = SourceKind | 'unsupported'

export function detectSourceKind(file: { name: string; type: string }): DetectedKind {
  const name = file.name.toLowerCase()

  if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf'
  }
  if (
    file.type === 'image/png' ||
    file.type === 'image/jpeg' ||
    name.endsWith('.png') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg')
  ) {
    return 'image'
  }
  return 'unsupported'
}
