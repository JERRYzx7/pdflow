import type { OperationListState, OutputSettings, Page, Rotation, Stamp } from './types'

function normalizeRotation(rotation: number): Rotation {
  const normalized = ((rotation % 360) + 360) % 360
  return normalized as Rotation
}

export function movePages(
  state: OperationListState,
  pageIds: string[],
  beforePageId: string | null,
): OperationListState {
  const moving = new Set(pageIds)
  const movedPages = state.pages.filter((p) => moving.has(p.id))
  const remaining = state.pages.filter((p) => !moving.has(p.id))

  if (beforePageId === null) {
    return { ...state, pages: [...remaining, ...movedPages] }
  }

  const targetIndex = remaining.findIndex((p) => p.id === beforePageId)
  if (targetIndex === -1) {
    return { ...state, pages: [...remaining, ...movedPages] }
  }

  const pages: Page[] = [
    ...remaining.slice(0, targetIndex),
    ...movedPages,
    ...remaining.slice(targetIndex),
  ]
  return { ...state, pages }
}

export function deletePages(state: OperationListState, pageIds: string[]): OperationListState {
  const deleting = new Set(pageIds)
  return {
    ...state,
    pages: state.pages.filter((p) => !deleting.has(p.id)),
    splitPoints: state.splitPoints.filter((s) => !deleting.has(s.beforePageId)),
    stamps: state.stamps.filter((s) => !deleting.has(s.pageId)),
  }
}

export function rotatePages(
  state: OperationListState,
  pageIds: string[],
  by: number,
): OperationListState {
  const rotating = new Set(pageIds)
  return {
    ...state,
    pages: state.pages.map((p) =>
      rotating.has(p.id) ? { ...p, rotation: normalizeRotation(p.rotation + by) } : p,
    ),
  }
}

export function setSplits(state: OperationListState, beforePageIds: string[]): OperationListState {
  const existingIds = new Set(state.pages.map((p) => p.id))
  return {
    ...state,
    splitPoints: beforePageIds.filter((id) => existingIds.has(id)).map((id) => ({ beforePageId: id })),
  }
}

export function setOutput(state: OperationListState, output: OutputSettings): OperationListState {
  return { ...state, output }
}

export function addStamp(state: OperationListState, stamp: Stamp): OperationListState {
  return { ...state, stamps: [...state.stamps, stamp] }
}

export function updateStamp(
  state: OperationListState,
  stampId: string,
  changes: Partial<Omit<Stamp, 'id'>>,
): OperationListState {
  return {
    ...state,
    stamps: state.stamps.map((s) => (s.id === stampId ? { ...s, ...changes } : s)),
  }
}

export function removeStamp(state: OperationListState, stampId: string): OperationListState {
  return { ...state, stamps: state.stamps.filter((s) => s.id !== stampId) }
}
