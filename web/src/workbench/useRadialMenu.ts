import { useCallback, useEffect, useRef, useState } from 'react'
import { clampMenuCenter, sectorAt, type RadialSector } from './radialSectors'

const HOLD_THRESHOLD_MS = 250
const DEAD_ZONE_RADIUS = 24
export const RADIAL_MENU_RADIUS = 110

type InputType = 'mouse' | 'touch'

interface PendingPress {
  inputType: InputType
  targetPageIds: string[]
  origin: { x: number; y: number }
  timer: ReturnType<typeof setTimeout>
}

interface ActivePress {
  targetPageIds: string[]
  center: { x: number; y: number }
  hoveredSector: RadialSector | null
}

export type RadialMenuView =
  | { status: 'idle' }
  // Holding, waiting to cross the threshold — renders the same as idle.
  | { status: 'pending' }
  | { status: 'active'; center: { x: number; y: number }; hoveredSector: RadialSector | null }
  | { status: 'quick-menu'; origin: { x: number; y: number }; targetPageIds: string[] }

/**
 * Press-and-hold gesture for the radial menu: holding past the threshold opens
 * the pie at the press origin; releasing early (mouse only) falls back to a
 * plain list menu with the same options, for accessibility/keyboard parity.
 */
export function useRadialMenu(onCommit: (sector: RadialSector, targetPageIds: string[]) => void) {
  const pendingRef = useRef<PendingPress | null>(null)
  const activeRef = useRef<ActivePress | null>(null)
  const [view, setView] = useState<RadialMenuView>({ status: 'idle' })

  const cancel = useCallback(() => {
    if (pendingRef.current) {
      clearTimeout(pendingRef.current.timer)
      pendingRef.current = null
    }
    activeRef.current = null
    setView({ status: 'idle' })
  }, [])

  const startPress = useCallback(
    (inputType: InputType, clientX: number, clientY: number, targetPageIds: string[]) => {
      if (pendingRef.current) clearTimeout(pendingRef.current.timer)
      activeRef.current = null

      const origin = clampMenuCenter(clientX, clientY, RADIAL_MENU_RADIUS, window.innerWidth, window.innerHeight)
      const timer = setTimeout(() => {
        pendingRef.current = null
        activeRef.current = { targetPageIds, center: origin, hoveredSector: null }
        setView({ status: 'active', center: origin, hoveredSector: null })
      }, HOLD_THRESHOLD_MS)
      pendingRef.current = { inputType, targetPageIds, origin, timer }
      setView({ status: 'pending' })
    },
    [],
  )

  const handleMove = useCallback((clientX: number, clientY: number) => {
    if (!activeRef.current) return
    const { center, targetPageIds } = activeRef.current
    const sector = sectorAt(clientX - center.x, clientY - center.y, DEAD_ZONE_RADIUS)
    activeRef.current = { targetPageIds, center, hoveredSector: sector }
    setView({ status: 'active', center, hoveredSector: sector })
  }, [])

  const release = useCallback(() => {
    if (activeRef.current) {
      const { hoveredSector, targetPageIds } = activeRef.current
      activeRef.current = null
      setView({ status: 'idle' })
      if (hoveredSector) onCommit(hoveredSector, targetPageIds)
      return
    }
    if (pendingRef.current) {
      const { inputType, targetPageIds, origin, timer } = pendingRef.current
      clearTimeout(timer)
      pendingRef.current = null
      setView(inputType === 'mouse' ? { status: 'quick-menu', origin, targetPageIds } : { status: 'idle' })
    }
  }, [onCommit])

  const selectFromQuickMenu = useCallback(
    (sector: RadialSector) => {
      if (view.status !== 'quick-menu') return
      const { targetPageIds } = view
      setView({ status: 'idle' })
      onCommit(sector, targetPageIds)
    },
    [view, onCommit],
  )

  useEffect(() => {
    if (view.status === 'idle') return

    function onMouseMove(e: MouseEvent) {
      handleMove(e.clientX, e.clientY)
    }
    function onMouseUp() {
      release()
    }
    function onTouchMove(e: TouchEvent) {
      const touch = e.touches[0]
      if (touch) handleMove(touch.clientX, touch.clientY)
    }
    function onTouchEnd() {
      release()
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') cancel()
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
    window.addEventListener('touchmove', onTouchMove)
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [view.status, handleMove, release, cancel])

  return { view, startPress, cancel, selectFromQuickMenu }
}
