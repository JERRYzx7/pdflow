import { useState } from 'react'
import { downloadExportResult } from '../workbench/download'
import { useCapabilities } from '../workbench/useCapabilities'
import { useWorkbench } from '../workbench/useWorkbench'
import { FileDropzone } from './FileDropzone'
import { PageGrid } from './PageGrid'
import { Toolbar } from './Toolbar'
import './workbench.css'

export function Workbench() {
  const workbench = useWorkbench()
  const capabilities = useCapabilities()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  async function handleExport() {
    const result = await workbench.exportNow()
    downloadExportResult(result)
  }

  return (
    <div className="workbench">
      <Toolbar
        canUndo={workbench.canUndo}
        canRedo={workbench.canRedo}
        onUndo={workbench.undo}
        onRedo={workbench.redo}
        output={workbench.state.output}
        onOutputModeChange={(mode) => workbench.setOutputMode({ ...workbench.state.output, mode })}
        selectedCount={selectedIds.size}
        onRotateSelected={() => workbench.rotate(Array.from(selectedIds), 90)}
        onDeleteSelected={() => {
          workbench.remove(Array.from(selectedIds))
          setSelectedIds(new Set())
        }}
        onExport={() => void handleExport()}
        canExport={workbench.state.pages.length > 0}
        capabilities={capabilities}
      />

      <FileDropzone onFilesAccepted={(files) => void workbench.addFiles(files)} />

      {workbench.state.pages.length === 0 ? (
        <p className="workbench__empty">還沒有任何頁面，上傳檔案開始。</p>
      ) : (
        <PageGrid
          state={workbench.state}
          files={workbench.files}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onMove={workbench.move}
          onRotate={(pageIds) => workbench.rotate(pageIds, 90)}
          onDelete={(pageIds) => {
            workbench.remove(pageIds)
            setSelectedIds(new Set())
          }}
          onToggleSplit={workbench.toggleSplit}
        />
      )}
    </div>
  )
}
