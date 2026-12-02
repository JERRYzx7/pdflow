import type { RadialSector } from '../workbench/radialSectors'
import type { SectorAvailability } from '../workbench/radialWordAvailability'
import type { RadialMenuView } from '../workbench/useRadialMenu'
import { RADIAL_MENU_RADIUS } from '../workbench/useRadialMenu'
import './radialMenu.css'

const SECTOR_ORDER: RadialSector[] = ['pdf', 'word', 'png', 'jpg']

const SECTOR_LABELS: Record<RadialSector, string> = {
  pdf: 'PDF',
  word: 'Word',
  png: 'PNG',
  jpg: 'JPG',
}

const SECTOR_COLORS: Record<RadialSector, string> = {
  pdf: '#ef4444',
  word: '#2563eb',
  png: '#16a34a',
  jpg: '#d97706',
}

const SECTOR_HOVER_COLORS: Record<RadialSector, string> = {
  pdf: '#f87171',
  word: '#60a5fa',
  png: '#4ade80',
  jpg: '#fbbf24',
}

const DISABLED_COLOR = '#9ca3af'

/** Sector centers, clockwise from top: pdf=NE, word=SE, png=SW, jpg=NW. */
const SECTOR_CENTER_ANGLE: Record<RadialSector, number> = { pdf: 45, word: 135, png: 225, jpg: 315 }

function isEnabled(sector: RadialSector, wordAvailability: SectorAvailability): boolean {
  return sector !== 'word' || wordAvailability.enabled
}

function sectorColor(sector: RadialSector, hoveredSector: RadialSector | null, wordAvailability: SectorAvailability): string {
  if (!isEnabled(sector, wordAvailability)) return DISABLED_COLOR
  return sector === hoveredSector ? SECTOR_HOVER_COLORS[sector] : SECTOR_COLORS[sector]
}

function labelOffset(angleDeg: number, radius: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180
  return { x: radius * Math.sin(rad), y: -radius * Math.cos(rad) }
}

interface RadialMenuProps {
  view: RadialMenuView
  wordAvailability: SectorAvailability
  onSelect: (sector: RadialSector) => void
  onDismiss: () => void
}

export function RadialMenu({ view, wordAvailability, onSelect, onDismiss }: RadialMenuProps) {
  if (view.status === 'active') {
    const gradientStops = SECTOR_ORDER.map((sector, index) => {
      const color = sectorColor(sector, view.hoveredSector, wordAvailability)
      return `${color} ${index * 90}deg ${(index + 1) * 90}deg`
    }).join(', ')

    return (
      <div
        className="radial-menu"
        style={{
          left: view.center.x - RADIAL_MENU_RADIUS,
          top: view.center.y - RADIAL_MENU_RADIUS,
          width: RADIAL_MENU_RADIUS * 2,
          height: RADIAL_MENU_RADIUS * 2,
          background: `conic-gradient(from 0deg, ${gradientStops})`,
        }}
      >
        {SECTOR_ORDER.map((sector) => {
          const offset = labelOffset(SECTOR_CENTER_ANGLE[sector], RADIAL_MENU_RADIUS * 0.6)
          const disabled = !isEnabled(sector, wordAvailability)
          return (
            <div
              key={sector}
              className="radial-menu__label"
              style={{
                left: RADIAL_MENU_RADIUS + offset.x,
                top: RADIAL_MENU_RADIUS + offset.y,
              }}
            >
              {SECTOR_LABELS[sector]}
              {disabled && sector === view.hoveredSector && (
                <span className="radial-menu__reason">{wordAvailability.reason}</span>
              )}
            </div>
          )
        })}
        <div className="radial-menu__center" />
      </div>
    )
  }

  if (view.status === 'quick-menu') {
    const left = Math.min(view.origin.x, window.innerWidth - 180)
    const top = Math.min(view.origin.y, window.innerHeight - 200)
    return (
      <>
        <div className="radial-menu__backdrop" onClick={onDismiss} onContextMenu={(e) => e.preventDefault()} />
        <ul className="radial-menu__quick" style={{ left, top }}>
          {SECTOR_ORDER.map((sector) => {
            const disabled = !isEnabled(sector, wordAvailability)
            return (
              <li key={sector}>
                <button
                  type="button"
                  disabled={disabled}
                  title={disabled ? wordAvailability.reason : undefined}
                  onClick={() => onSelect(sector)}
                >
                  {SECTOR_LABELS[sector]}
                  {disabled && <span className="radial-menu__quick-reason">{wordAvailability.reason}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      </>
    )
  }

  return null
}
