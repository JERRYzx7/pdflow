import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { moveStampByPixels, resizeStampByPixels } from '../workbench/stampDrag'
import type { Stamp } from '../core/types'

interface StampOverlayProps {
  stamp: Stamp
  containerRef: RefObject<HTMLDivElement | null>
  onChange: (changes: Partial<Omit<Stamp, 'id'>>) => void
  onRemove: () => void
}

interface DragState {
  startX: number
  startY: number
  containerWidth: number
  containerHeight: number
  // Tracks the stamp's own position/size as it moves, independent of the `stamp` prop:
  // several pointermove events can fire before React commits the re-render that would
  // otherwise refresh that prop, which would make each step compute its delta against
  // the same stale base and under-accumulate fast movement.
  current: { x: number; y: number; width: number; height: number }
}

export function StampOverlay({ stamp, containerRef, onChange, onRemove }: StampOverlayProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  useEffect(() => {
    // Created and revoked within the same effect (not via useMemo) so React's dev-only
    // Strict Mode double-invoke can't leave the committed <img> pointing at a URL that
    // an earlier, discarded invocation already revoked.
    const url = URL.createObjectURL(new Blob([stamp.imageBytes as BlobPart]))
    setImageUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [stamp.imageBytes])

  const dragRef = useRef<DragState | null>(null)

  function beginDrag(event: ReactPointerEvent<HTMLElement>) {
    event.stopPropagation()
    const container = containerRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      containerWidth: rect.width,
      containerHeight: rect.height,
      current: { x: stamp.x, y: stamp.y, width: stamp.width, height: stamp.height },
    }
    // setPointerCapture/releasePointerCapture can throw NotFoundError (e.g. the pointer
    // already lifted) — that's not a reason to abort the drag, which tracks its own state.
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // ignore
    }
  }

  function endDrag(event: ReactPointerEvent<HTMLElement>) {
    dragRef.current = null
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // ignore
    }
  }

  function handleMove(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current
    if (!drag) return
    event.stopPropagation()
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    const next = moveStampByPixels(drag.current, dx, dy, drag.containerWidth, drag.containerHeight)
    drag.current = { ...drag.current, ...next }
    onChange(next)
    drag.startX = event.clientX
    drag.startY = event.clientY
  }

  function handleResize(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current
    if (!drag) return
    event.stopPropagation()
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    const next = resizeStampByPixels(drag.current, dx, dy, drag.containerWidth, drag.containerHeight)
    drag.current = { ...drag.current, ...next }
    onChange(next)
    drag.startX = event.clientX
    drag.startY = event.clientY
  }

  return (
    <div
      className="stamp-overlay"
      style={{
        left: `${stamp.x * 100}%`,
        top: `${stamp.y * 100}%`,
        width: `${stamp.width * 100}%`,
        height: `${stamp.height * 100}%`,
      }}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <img
        src={imageUrl ?? undefined}
        alt="簽名"
        draggable={false}
        onPointerDown={beginDrag}
        onPointerMove={handleMove}
        onPointerUp={endDrag}
      />
      <button
        type="button"
        className="stamp-overlay__delete"
        title="移除簽名"
        onClick={(event) => {
          event.stopPropagation()
          onRemove()
        }}
      >
        ×
      </button>
      <div
        className="stamp-overlay__resize-handle"
        onPointerDown={beginDrag}
        onPointerMove={handleResize}
        onPointerUp={endDrag}
      />
    </div>
  )
}
