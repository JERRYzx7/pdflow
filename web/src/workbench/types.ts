import type { SourceFile, SourceKind } from '../core/types'

export interface WorkbenchFile {
  id: string
  name: string
  kind: SourceKind
  bytes: Uint8Array
}

export function toSourceFile(file: WorkbenchFile): SourceFile {
  return { id: file.id, kind: file.kind, bytes: file.bytes }
}
