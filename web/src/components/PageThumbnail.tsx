import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useMemo, useRef, useState, type MouseEvent, type TouchEvent } from 'react'
import { colorForSource } from '../workbench/colors'
import { renderPdfPageThumbnail } from '../workbench/pdfThumbnails'
import type { WorkbenchFile } from '../workbench/types'
import type { Page, Stamp } from '../core/types'
import { StampOverlay } from './StampOverlay'

interface PageThumbnailProps {
  page: Page
  file: WorkbenchFile
  index: number
  isSelected: boolean
  isSplitBefore: boolean
  stamps: Stamp[]
  onSelect: (pageId: string, event: MouseEvent) => void
  onRotate: (pageId: string) => void
  onDelete: (pageId: string) => void
  onToggleSplit: (pageId: string) => void
  onRadialPress: (pageId: string, inputType: 'mouse' | 'touch', clientX: number, clientY: number) => void
  onStampChange: (stampId: string, changes: Partial<Omit<Stamp, 'id'>>) => void
  onStampRemove: (stampId: string) => void
}

const THUMBNAIL_WIDTH = 160

export function PageThumbnail({
  page,
  file,
  index,
  isSelected,
  isSplitBefore,
  stamps,
  onSelect,
  onRotate,
  onDelete,
  onToggleSplit,
  onRadialPress,
  onStampChange,
  onStampRemove,
}: PageThumbnailProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: page.id,
  })
  const observedRef = useRef<HTMLDivElement | null>(null)
  const imageWrapRef = useRef<HTMLDivElement | null>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [pdfThumbnailUrl, setPdfThumbnailUrl] = useState<string | null>(null)

  useEffect(() => {
    const el = observedRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setIsVisible(true)
      },
      { rootMargin: '200px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isVisible || file.kind !== 'pdf') return
    let cancelled = false
    renderPdfPageThumbnail(file.id, file.bytes, page.sourcePageIndex, THUMBNAIL_WIDTH).then((url) => {
      if (!cancelled) setPdfThumbnailUrl(url)
    })
    return () => {
      cancelled = true
    }
  }, [isVisible, file, page.sourcePageIndex])

  const imageObjectUrl = useMemo(() => {
    if (!isVisible || file.kind !== 'image') return null
    return URL.createObjectURL(new Blob([file.bytes as BlobPart]))
  }, [isVisible, file])

  useEffect(() => {
    return () => {
      if (imageObjectUrl) URL.revokeObjectURL(imageObjectUrl)
    }
  }, [imageObjectUrl])

  const previewSrc = file.kind === 'pdf' ? pdfThumbnailUrl : imageObjectUrl

  return (
    <div
      ref={(node) => {
        setNodeRef(node)
        observedRef.current = node
      }}
      className={['page-thumb', isSelected && 'page-thumb--selected', isDragging && 'page-thumb--dragging']
        .filter(Boolean)
        .join(' ')}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        borderColor: colorForSource(page.sourceFileId),
        ...(isSplitBefore ? { borderLeftWidth: 8, borderLeftColor: '#ef4444' } : {}),
      }}
      onClick={(event) => onSelect(page.id, event)}
      onContextMenu={(event) => event.preventDefault()}
      onMouseDown={(event) => {
        if (event.button !== 2) return
        onRadialPress(page.id, 'mouse', event.clientX, event.clientY)
      }}
      onTouchStart={(event: TouchEvent) => {
        const touch = event.touches[0]
        if (touch) onRadialPress(page.id, 'touch', touch.clientX, touch.clientY)
      }}
      {...attributes}
      {...listeners}
      title="拖拉排序"
    >
      <div className="page-thumb__handle">⠿</div>
      <div className="page-thumb__image-wrap" ref={imageWrapRef}>
        {previewSrc ? (
          <img src={previewSrc} alt={`第 ${index + 1} 頁`} style={{ transform: `rotate(${page.rotation}deg)` }} />
        ) : (
          <div className="page-thumb__placeholder">第 {index + 1} 頁</div>
        )}
        {/* Stamps are positioned relative to the page's raw (unrotated) content, matching the export
            engine. At rotation 0 this lines up exactly with what's shown; at other rotations this
            thumbnail preview is a known approximation (the actual exported PDF is always correct). */}
        {stamps.map((stamp) => (
          <StampOverlay
            key={stamp.id}
            stamp={stamp}
            containerRef={imageWrapRef}
            onChange={(changes) => onStampChange(stamp.id, changes)}
            onRemove={() => onStampRemove(stamp.id)}
          />
        ))}
      </div>
      <div className="page-thumb__footer">
        <span className="page-thumb__index">{index + 1}</span>
        <div className="page-thumb__controls">
          <button
            type="button"
            title="在此頁前插入分隔線"
            className={isSplitBefore ? 'is-active' : ''}
            onClick={(event) => {
              event.stopPropagation()
              onToggleSplit(page.id)
            }}
          >
            ⋮
          </button>
          <button
            type="button"
            title="旋轉 90°"
            onClick={(event) => {
              event.stopPropagation()
              onRotate(page.id)
            }}
          >
            ⟳
          </button>
          <button
            type="button"
            title="刪除"
            onClick={(event) => {
              event.stopPropagation()
              onDelete(page.id)
            }}
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  )
}
