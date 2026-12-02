import type { UseCapabilitiesResult } from '../workbench/useCapabilities'
import type { OutputSettings } from '../core/types'

interface ToolbarProps {
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  output: OutputSettings
  onOutputModeChange: (mode: OutputSettings['mode']) => void
  selectedCount: number
  onRotateSelected: () => void
  onDeleteSelected: () => void
  onExport: () => void
  canExport: boolean
  capabilities: UseCapabilitiesResult
  isAssistantOpen: boolean
  onToggleAssistant: () => void
  isSignatureOpen: boolean
  onToggleSignature: () => void
}

function capabilitiesLabel(capabilities: UseCapabilitiesResult): string {
  if (capabilities.status === 'loading') return '偵測後端中…'
  if (capabilities.status === 'unavailable') return '後端：未連接（網頁版基本功能仍可用）'
  return `後端：${capabilities.capabilities.mode === 'desktop' ? '桌面版（本機）' : '雲端轉檔服務'}`
}

export function Toolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  output,
  onOutputModeChange,
  selectedCount,
  onRotateSelected,
  onDeleteSelected,
  onExport,
  canExport,
  capabilities,
  isAssistantOpen,
  onToggleAssistant,
  isSignatureOpen,
  onToggleSignature,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="toolbar__group">
        <button type="button" onClick={onUndo} disabled={!canUndo}>
          復原
        </button>
        <button type="button" onClick={onRedo} disabled={!canRedo}>
          重做
        </button>
      </div>

      <div className="toolbar__group">
        <label>
          <input
            type="radio"
            name="output-mode"
            checked={output.mode === 'merge'}
            onChange={() => onOutputModeChange('merge')}
          />
          合併成一份 PDF
        </label>
        <label>
          <input
            type="radio"
            name="output-mode"
            checked={output.mode === 'split'}
            onChange={() => onOutputModeChange('split')}
          />
          依分隔線拆分（ZIP）
        </label>
      </div>

      <div className="toolbar__group">
        <button type="button" onClick={onRotateSelected} disabled={selectedCount === 0}>
          旋轉所選（{selectedCount}）
        </button>
        <button type="button" onClick={onDeleteSelected} disabled={selectedCount === 0}>
          刪除所選（{selectedCount}）
        </button>
      </div>

      <div className="toolbar__group toolbar__group--end">
        <span className="toolbar__capabilities">{capabilitiesLabel(capabilities)}</span>
        <button type="button" className={isSignatureOpen ? 'is-active' : ''} onClick={onToggleSignature}>
          簽名
        </button>
        <button type="button" className={isAssistantOpen ? 'is-active' : ''} onClick={onToggleAssistant}>
          AI 助理
        </button>
        <button type="button" className="toolbar__export" onClick={onExport} disabled={!canExport}>
          匯出
        </button>
      </div>
    </div>
  )
}
