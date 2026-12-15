import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { computeDropRect, type FractionRect } from '../workbench/dropPosition'
import { renderPdfPageThumbnail } from '../workbench/pdfThumbnails'
import type { WorkbenchFile } from '../workbench/types'
import type { Page, Stamp } from '../core/types'
import { StampOverlay } from './StampOverlay'
import './pagePreviewPanel.css'

const PREVIEW_WIDTH = 420
const SIGNATURE_DROP_SIZE = { width: 180, height: 70 }

interface PagePreviewPanelProps {
  page: Page | null
  file: WorkbenchFile | undefined
  stamps: Stamp[]
  onStampChange: (stampId: string, changes: Partial<Omit<Stamp, 'id'>>) => void
  onStampRemove: (stampId: string) => void
  onSignatureDrop: (pageId: string, rect: FractionRect) => void
}

export function PagePreviewPanel({
  page,
  file,
  stamps,
  onStampChange,
  onStampRemove,
  onSignatureDrop,
}: PagePreviewPanelProps) {
  const imageWrapRef = useRef<HTMLDivElement | null>(null)
  const [pdfThumbnailUrl, setPdfThumbnailUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!page || !file || file.kind !== 'pdf') return
    let cancelled = false
    renderPdfPageThumbnail(file.id, file.bytes, page.sourcePageIndex, PREVIEW_WIDTH).then((url) => {
      if (!cancelled) setPdfThumbnailUrl(url)
    })
    return () => {
      cancelled = true
    }
  }, [page, file])

  const imageObjectUrl = useMemo(() => {
    if (!file || file.kind !== 'image') return null
    return URL.createObjectURL(new Blob([file.bytes as BlobPart]))
  }, [file])

  useEffect(() => {
    return () => {
      if (imageObjectUrl) URL.revokeObjectURL(imageObjectUrl)
    }
  }, [imageObjectUrl])

  if (!page || !file) {
    return (
      <div className="page-preview-panel">
        <p className="page-preview-panel__empty">點一頁來放大檢視</p>
      </div>
    )
  }

  const previewSrc = file.kind === 'pdf' ? pdfThumbnailUrl : imageObjectUrl

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (!page) return
    const tool = event.dataTransfer.getData('text/plain')
    const container = imageWrapRef.current?.getBoundingClientRect()
    if (!container) return

    if (tool === 'signature') {
      const rect = computeDropRect(event.clientX, event.clientY, container, SIGNATURE_DROP_SIZE)
      onSignatureDrop(page.id, rect)
    }
  }

  return (
    <div className="page-preview-panel">
      <div className="page-preview-panel__toolbar">
        <button
          type="button"
          draggable
          onDragStart={(event) => event.dataTransfer.setData('text/plain', 'signature')}
          title="拖曳到預覽上放置簽名"
        >
          簽名
        </button>
      </div>
      <div
        className="page-preview-panel__image-wrap"
        ref={imageWrapRef}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {previewSrc ? (
          <img src={previewSrc} alt="放大預覽" style={{ transform: `rotate(${page.rotation}deg)` }} />
        ) : (
          <div className="page-preview-panel__placeholder">載入中…</div>
        )}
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
    </div>
  )
}
