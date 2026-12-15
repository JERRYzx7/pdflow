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
  isExporting: boolean
  isAssistantOpen: boolean
  onToggleAssistant: () => void
  isSignatureOpen: boolean
  onToggleSignature: () => void
  isPreviewOpen: boolean
  onTogglePreview: () => void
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
  isExporting,
  isAssistantOpen,
  onToggleAssistant,
  isSignatureOpen,
  onToggleSignature,
  isPreviewOpen,
  onTogglePreview,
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
        <button type="button" className="btn-danger" onClick={onDeleteSelected} disabled={selectedCount === 0}>
          刪除所選（{selectedCount}）
        </button>
      </div>

      <div className="toolbar__group toolbar__group--end">
        <button type="button" className={isSignatureOpen ? 'is-active' : ''} onClick={onToggleSignature}>
          簽名
        </button>
        <button
          type="button"
          className={isPreviewOpen ? 'is-active' : ''}
          onClick={onTogglePreview}
          disabled={!canExport}
        >
          預覽
        </button>
        <button type="button" className={isAssistantOpen ? 'is-active' : ''} onClick={onToggleAssistant}>
          AI 助理
        </button>
        <button type="button" className="btn-primary" onClick={onExport} disabled={!canExport || isExporting}>
          {isExporting ? '匯出中…' : '匯出'}
        </button>
      </div>
    </div>
  )
}
