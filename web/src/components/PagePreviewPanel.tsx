import { useEffect, useMemo, useRef, useState } from 'react'
import { renderPdfPageThumbnail } from '../workbench/pdfThumbnails'
import type { WorkbenchFile } from '../workbench/types'
import type { Page, Stamp } from '../core/types'
import { StampOverlay } from './StampOverlay'
import './pagePreviewPanel.css'

const PREVIEW_WIDTH = 420

interface PagePreviewPanelProps {
  page: Page | null
  file: WorkbenchFile | undefined
  stamps: Stamp[]
  onStampChange: (stampId: string, changes: Partial<Omit<Stamp, 'id'>>) => void
  onStampRemove: (stampId: string) => void
}

export function PagePreviewPanel({ page, file, stamps, onStampChange, onStampRemove }: PagePreviewPanelProps) {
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

  return (
    <div className="page-preview-panel">
      <div className="page-preview-panel__image-wrap" ref={imageWrapRef}>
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
