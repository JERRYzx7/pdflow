import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import SignaturePad from 'signature_pad'
import { findAlphaBoundingBox } from '../workbench/alphaBounds'
import { computeDropRect, type FractionRect } from '../workbench/dropPosition'
import { dataUrlToBytes } from '../workbench/imageBytes'
import { renderPdfPageThumbnail } from '../workbench/pdfThumbnails'
import type { WorkbenchFile } from '../workbench/types'
import type { Page, Stamp } from '../core/types'
import { StampOverlay } from './StampOverlay'
import './pagePreviewPanel.css'

const TEXT_SIZE_OPTIONS = [12, 16, 20, 28, 36, 48]

interface PendingTextDrop {
  left: number
  top: number
}

interface PagePreviewPanelProps {
  width: number
  onResize: (width: number) => void
  page: Page | null
  file: WorkbenchFile | undefined
  stamps: Stamp[]
  onStampChange: (stampId: string, changes: Partial<Omit<Stamp, 'id'>>) => void
  onStampRemove: (stampId: string) => void
  onTextDrop: (pageId: string, imageBytes: Uint8Array, rect: FractionRect) => void
  onBrushDrop: (pageId: string, imageBytes: Uint8Array, rect: FractionRect) => void
}

export function PagePreviewPanel({
  width,
  onResize,
  page,
  file,
  stamps,
  onStampChange,
  onStampRemove,
  onTextDrop,
  onBrushDrop,
}: PagePreviewPanelProps) {
  const imageWrapRef = useRef<HTMLDivElement | null>(null)
  const brushCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const brushPadRef = useRef<SignaturePad | null>(null)
  const resizeDragRef = useRef<{ startX: number; current: number } | null>(null)
  const [pdfThumbnailUrl, setPdfThumbnailUrl] = useState<string | null>(null)
  const [pendingTextDrop, setPendingTextDrop] = useState<PendingTextDrop | null>(null)
  const [textValue, setTextValue] = useState('')
  const [textSize, setTextSize] = useState(20)
  const [textColor, setTextColor] = useState('#000000')
  const [isBrushMode, setIsBrushMode] = useState(false)
  const [brushCanvasSize, setBrushCanvasSize] = useState({ width: 0, height: 0 })
  const [brushColor, setBrushColor] = useState('#000000')

  useEffect(() => {
    if (!isBrushMode || !brushCanvasRef.current) return
    const pad = new SignaturePad(brushCanvasRef.current, { penColor: brushColor })
    brushPadRef.current = pad
    return () => {
      pad.off()
      brushPadRef.current = null
    }
    // brushColor is read once per brush session (on start); live changes are
    // applied via the color input's onChange instead of recreating the pad.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [isBrushMode])

  useEffect(() => {
    if (!page || !file || file.kind !== 'pdf') return
    let cancelled = false
    // Debounced so dragging the resize handle (which changes `width` on every
    // pointermove) doesn't re-render the page dozens of times per second.
    const timer = setTimeout(() => {
      const renderWidth = Math.round(width * window.devicePixelRatio)
      renderPdfPageThumbnail(file.id, file.bytes, page.sourcePageIndex, renderWidth).then((url) => {
        if (!cancelled) setPdfThumbnailUrl(url)
      })
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [page, file, width])

  const [imageObjectUrl, setImageObjectUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!file || file.kind !== 'image') {
      setImageObjectUrl(null)
      return
    }
    // Created and revoked within the same effect (not via useMemo) so React's dev-only
    // Strict Mode double-invoke can't leave the committed <img> pointing at a URL that
    // an earlier, discarded invocation already revoked.
    const url = URL.createObjectURL(new Blob([file.bytes as BlobPart]))
    setImageObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function handleResizeStart(event: ReactPointerEvent<HTMLDivElement>) {
    event.stopPropagation()
    resizeDragRef.current = { startX: event.clientX, current: width }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // ignore
    }
  }

  function handleResizeMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = resizeDragRef.current
    if (!drag) return
    event.stopPropagation()
    const next = drag.current + (event.clientX - drag.startX)
    onResize(next)
    resizeDragRef.current = { startX: event.clientX, current: next }
  }

  function handleResizeEnd(event: ReactPointerEvent<HTMLDivElement>) {
    resizeDragRef.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // ignore
    }
  }

  if (!page || !file) {
    return (
      <div className="page-preview-panel" style={{ flexBasis: width, width }}>
        <p className="page-preview-panel__empty">點一頁來放大檢視</p>
        <div
          className="page-preview-panel__resize-handle"
          onPointerDown={handleResizeStart}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeEnd}
        />
      </div>
    )
  }

  const previewSrc = file.kind === 'pdf' ? pdfThumbnailUrl : imageObjectUrl

  function handleTextStart() {
    const container = imageWrapRef.current?.getBoundingClientRect()
    if (!container) return
    setIsBrushMode(false)
    setPendingTextDrop({ left: container.width / 2, top: container.height / 2 })
  }

  function handleBrushStart() {
    const container = imageWrapRef.current?.getBoundingClientRect()
    if (!container) return
    setPendingTextDrop(null)
    setBrushCanvasSize({ width: container.width, height: container.height })
    setIsBrushMode(true)
  }

  function handleBrushClear() {
    brushPadRef.current?.clear()
  }

  function handleBrushCancel() {
    setIsBrushMode(false)
  }

  function handleBrushComplete() {
    const pad = brushPadRef.current
    const canvas = brushCanvasRef.current
    if (!page || !pad || !canvas || pad.isEmpty()) {
      setIsBrushMode(false)
      return
    }
    const ctx = canvas.getContext('2d')
    const bounds = ctx && findAlphaBoundingBox(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
    if (!ctx || !bounds) {
      setIsBrushMode(false)
      return
    }

    const cropWidth = bounds.right - bounds.left
    const cropHeight = bounds.bottom - bounds.top
    const cropCanvas = document.createElement('canvas')
    cropCanvas.width = cropWidth
    cropCanvas.height = cropHeight
    const cropCtx = cropCanvas.getContext('2d')
    if (!cropCtx) {
      setIsBrushMode(false)
      return
    }
    cropCtx.drawImage(canvas, bounds.left, bounds.top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight)

    const imageBytes = dataUrlToBytes(cropCanvas.toDataURL('image/png'))
    const rect: FractionRect = {
      x: bounds.left / canvas.width,
      y: bounds.top / canvas.height,
      width: cropWidth / canvas.width,
      height: cropHeight / canvas.height,
    }
    onBrushDrop(page.id, imageBytes, rect)
    setIsBrushMode(false)
  }

  function handleTextCancel() {
    setPendingTextDrop(null)
    setTextValue('')
  }

  function handleTextComplete() {
    if (!page || !pendingTextDrop) return
    const text = textValue.trim()
    if (!text) return

    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.font = `${textSize}px sans-serif`
    const metrics = ctx.measureText(text)
    canvas.width = Math.ceil(metrics.width) + 8
    canvas.height = Math.ceil(textSize * 1.4)
    ctx.font = `${textSize}px sans-serif`
    ctx.fillStyle = textColor
    ctx.fillText(text, 4, textSize)

    const imageBytes = dataUrlToBytes(canvas.toDataURL('image/png'))
    const container = imageWrapRef.current?.getBoundingClientRect()
    if (!container) return
    const rect = computeDropRect(
      pendingTextDrop.left,
      pendingTextDrop.top,
      { left: 0, top: 0, width: container.width, height: container.height },
      { width: canvas.width, height: canvas.height },
    )
    onTextDrop(page.id, imageBytes, rect)
    setPendingTextDrop(null)
    setTextValue('')
  }

  return (
    <div className="page-preview-panel" style={{ flexBasis: width, width }}>
      <div className="page-preview-panel__toolbar">
        <button type="button" onClick={handleTextStart} title="點一下在這頁插入文字">
          T
        </button>
        <button type="button" onClick={handleBrushStart} title="點一下在這頁手繪">
          ✏
        </button>
      </div>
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
        {pendingTextDrop && (
          <div
            className="page-preview-panel__text-form"
            style={{
              left: pendingTextDrop.left,
              top: pendingTextDrop.top,
            }}
          >
            <input
              type="text"
              value={textValue}
              onChange={(event) => setTextValue(event.target.value)}
              placeholder="輸入文字"
              autoFocus
            />
            <select value={textSize} onChange={(event) => setTextSize(Number(event.target.value))}>
              {TEXT_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}px
                </option>
              ))}
            </select>
            <input type="color" value={textColor} onChange={(event) => setTextColor(event.target.value)} />
            <button type="button" onClick={handleTextCancel}>
              取消
            </button>
            <button type="button" className="btn-primary" onClick={handleTextComplete}>
              完成
            </button>
          </div>
        )}
        {isBrushMode && (
          <>
            <canvas
              ref={brushCanvasRef}
              className="page-preview-panel__brush-canvas"
              width={brushCanvasSize.width}
              height={brushCanvasSize.height}
            />
            <div className="page-preview-panel__brush-controls">
              <input
                type="color"
                value={brushColor}
                onChange={(event) => {
                  setBrushColor(event.target.value)
                  if (brushPadRef.current) brushPadRef.current.penColor = event.target.value
                }}
              />
              <button type="button" onClick={handleBrushClear}>
                清除
              </button>
              <button type="button" onClick={handleBrushCancel}>
                取消
              </button>
              <button type="button" className="btn-primary" onClick={handleBrushComplete}>
                完成
              </button>
            </div>
          </>
        )}
      </div>
      <div
        className="page-preview-panel__resize-handle"
        onPointerDown={handleResizeStart}
        onPointerMove={handleResizeMove}
        onPointerUp={handleResizeEnd}
      />
    </div>
  )
}
