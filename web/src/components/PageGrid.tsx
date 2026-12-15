import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { rectSortingStrategy, SortableContext } from '@dnd-kit/sortable'
import { useState, type MouseEvent } from 'react'
import { computeRangeSelection } from '../workbench/selection'
import type { WorkbenchFile } from '../workbench/types'
import type { OperationListState, Stamp } from '../core/types'
import { PageThumbnail } from './PageThumbnail'

interface PageGridProps {
  state: OperationListState
  files: WorkbenchFile[]
  selectedIds: Set<string>
  onSelectionChange: (next: Set<string>) => void
  onMove: (pageIds: string[], beforePageId: string | null) => void
  onRotate: (pageIds: string[]) => void
  onDelete: (pageIds: string[]) => void
  onToggleSplit: (pageId: string) => void
  onRadialPress: (targetPageIds: string[], inputType: 'mouse' | 'touch', clientX: number, clientY: number) => void
  onStampChange: (stampId: string, changes: Partial<Omit<Stamp, 'id'>>) => void
  onStampRemove: (stampId: string) => void
  onPreviewPage: (pageId: string) => void
}

export function PageGrid({
  state,
  files,
  selectedIds,
  onSelectionChange,
  onMove,
  onRotate,
  onDelete,
  onToggleSplit,
  onRadialPress,
  onStampChange,
  onStampRemove,
  onPreviewPage,
}: PageGridProps) {
  const [anchorId, setAnchorId] = useState<string | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const filesById = new Map(files.map((f) => [f.id, f]))
  const splitBeforeIds = new Set(state.splitPoints.map((s) => s.beforePageId))
  const pageIds = state.pages.map((p) => p.id)

  function handleSelect(pageId: string, event: MouseEvent) {
    onPreviewPage(pageId)
    if (event.shiftKey && anchorId) {
      onSelectionChange(new Set(computeRangeSelection(pageIds, anchorId, pageId)))
      return
    }
    if (event.ctrlKey || event.metaKey) {
      const next = new Set(selectedIds)
      if (next.has(pageId)) {
        next.delete(pageId)
      } else {
        next.add(pageId)
      }
      onSelectionChange(next)
      setAnchorId(pageId)
      return
    }
    onSelectionChange(new Set([pageId]))
    setAnchorId(pageId)
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    const activeId = String(active.id)
    const overId = over ? String(over.id) : null

    const movingIds = selectedIds.has(activeId) && selectedIds.size > 1 ? Array.from(selectedIds) : [activeId]
    if (overId && movingIds.includes(overId)) return

    onMove(movingIds, overId)
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <SortableContext items={pageIds} strategy={rectSortingStrategy}>
        <div className="page-grid">
          {state.pages.map((page, index) => {
            const file = filesById.get(page.sourceFileId)
            if (!file) return null
            return (
              <PageThumbnail
                key={page.id}
                page={page}
                file={file}
                index={index}
                isSelected={selectedIds.has(page.id)}
                isSplitBefore={splitBeforeIds.has(page.id)}
                stamps={state.stamps.filter((s) => s.pageId === page.id)}
                onStampChange={onStampChange}
                onStampRemove={onStampRemove}
                onSelect={handleSelect}
                onRotate={(pageId) => onRotate(selectedIds.has(pageId) ? Array.from(selectedIds) : [pageId])}
                onDelete={(pageId) => onDelete(selectedIds.has(pageId) ? Array.from(selectedIds) : [pageId])}
                onToggleSplit={onToggleSplit}
                onRadialPress={(pageId, inputType, clientX, clientY) =>
                  onRadialPress(
                    selectedIds.has(pageId) ? Array.from(selectedIds) : [pageId],
                    inputType,
                    clientX,
                    clientY,
                  )
                }
              />
            )
          })}
        </div>
      </SortableContext>
    </DndContext>
  )
}
