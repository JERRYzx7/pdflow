import { useCallback, useState } from 'react'
import { exportOperationList, type ExportResult } from '../core/export'
import { createHistory, pushState, redo as redoHistory, undo as undoHistory, type History } from '../core/history'
import { pageFromImage, pagesFromPdf } from '../core/ingest'
import {
  addStamp,
  deletePages,
  movePages,
  removeStamp,
  rotatePages,
  setOutput,
  setSplits,
  updateStamp,
} from '../core/operations'
import type { OperationListState, OutputSettings, SourceKind, Stamp } from '../core/types'
import { toggleSplitBefore } from './splitToggle'
import { toSourceFile, type WorkbenchFile } from './types'

const EMPTY_STATE: OperationListState = {
  pages: [],
  splitPoints: [],
  stamps: [],
  output: { mode: 'merge', format: 'pdf' },
}

let nextFileId = 0
function createFileId(): string {
  nextFileId += 1
  return `file-${nextFileId}`
}

let nextStampId = 0
function createStampId(): string {
  nextStampId += 1
  return `stamp-${nextStampId}`
}

export interface IncomingFile {
  name: string
  kind: SourceKind
  bytes: Uint8Array
}

export function useWorkbench() {
  const [files, setFiles] = useState<WorkbenchFile[]>([])
  const [history, setHistory] = useState<History<OperationListState>>(() => createHistory(EMPTY_STATE))

  const state = history.present

  const applyReducer = useCallback((reducer: (state: OperationListState) => OperationListState) => {
    setHistory((h) => pushState(h, reducer(h.present)))
  }, [])

  const addFiles = useCallback(
    async (incoming: IncomingFile[]) => {
      const newFiles: WorkbenchFile[] = incoming.map((f) => ({
        id: createFileId(),
        name: f.name,
        kind: f.kind,
        bytes: f.bytes,
      }))
      const pagesPerFile = await Promise.all(
        newFiles.map((f) =>
          f.kind === 'pdf' ? pagesFromPdf(toSourceFile(f)) : Promise.resolve([pageFromImage(toSourceFile(f))]),
        ),
      )
      const newPages = pagesPerFile.flat()

      setFiles((prev) => [...prev, ...newFiles])
      applyReducer((s) => ({ ...s, pages: [...s.pages, ...newPages] }))
    },
    [applyReducer],
  )

  const move = useCallback(
    (pageIds: string[], beforePageId: string | null) => applyReducer((s) => movePages(s, pageIds, beforePageId)),
    [applyReducer],
  )
  const remove = useCallback((pageIds: string[]) => applyReducer((s) => deletePages(s, pageIds)), [applyReducer])
  const rotate = useCallback(
    (pageIds: string[], by: number) => applyReducer((s) => rotatePages(s, pageIds, by)),
    [applyReducer],
  )
  const toggleSplit = useCallback(
    (pageId: string) =>
      applyReducer((s) => setSplits(s, toggleSplitBefore(s.splitPoints.map((sp) => sp.beforePageId), pageId))),
    [applyReducer],
  )
  const setOutputMode = useCallback(
    (output: OutputSettings) => applyReducer((s) => setOutput(s, output)),
    [applyReducer],
  )

  const addStampToPage = useCallback(
    (pageId: string, imageBytes: Uint8Array, rect: { x: number; y: number; width: number; height: number }) => {
      const stamp: Stamp = {
        id: createStampId(),
        pageId,
        imageBytes,
        ...rect,
      }
      applyReducer((s) => addStamp(s, stamp))
    },
    [applyReducer],
  )
  const updateStampRect = useCallback(
    (stampId: string, changes: Partial<Omit<Stamp, 'id'>>) =>
      applyReducer((s) => updateStamp(s, stampId, changes)),
    [applyReducer],
  )
  const removeStampById = useCallback(
    (stampId: string) => applyReducer((s) => removeStamp(s, stampId)),
    [applyReducer],
  )

  const applyState = useCallback((next: OperationListState) => applyReducer(() => next), [applyReducer])

  const undo = useCallback(() => setHistory(undoHistory), [])
  const redo = useCallback(() => setHistory(redoHistory), [])

  const exportNow = useCallback((): Promise<ExportResult> => {
    return exportOperationList(state, files.map(toSourceFile))
  }, [state, files])

  return {
    files,
    state,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    addFiles,
    move,
    remove,
    rotate,
    toggleSplit,
    setOutputMode,
    addStampToPage,
    updateStampRect,
    removeStampById,
    applyState,
    undo,
    redo,
    exportNow,
  }
}
