export type Rotation = 0 | 90 | 180 | 270

export interface Page {
  id: string
  sourceFileId: string
  sourcePageIndex: number
  rotation: Rotation
}

export interface SplitPoint {
  /** Output starts a new document at this page. */
  beforePageId: string
}

export interface Stamp {
  id: string
  pageId: string
  imageBytes: Uint8Array
  /** Position and size as a fraction (0-1) of the page's width/height. */
  x: number
  y: number
  width: number
  height: number
}

export type OutputFormat = 'pdf'

export interface OutputSettings {
  mode: 'merge' | 'split'
  format: OutputFormat
}

export interface OperationListState {
  pages: Page[]
  splitPoints: SplitPoint[]
  stamps: Stamp[]
  output: OutputSettings
}

export type SourceKind = 'pdf' | 'image'

export interface SourceFile {
  id: string
  kind: SourceKind
  bytes: Uint8Array
}
