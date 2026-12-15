import { useState } from 'react'
import { useAssistant } from '../ai/useAssistant'
import type { FractionRect } from '../workbench/dropPosition'
import { downloadBlob, downloadExportResult } from '../workbench/download'
import { exportPagesAsImages } from '../workbench/radialImageExport'
import { exportPagesAsPdf } from '../workbench/radialPdfExport'
import type { RadialSector } from '../workbench/radialSectors'
import { wordSectorAvailability } from '../workbench/radialWordAvailability'
import { toSourceFile } from '../workbench/types'
import { useCapabilities } from '../workbench/useCapabilities'
import { useRadialMenu } from '../workbench/useRadialMenu'
import { useWorkbench } from '../workbench/useWorkbench'
import { AssistantPanel } from './AssistantPanel'
import { FileDropzone } from './FileDropzone'
import { Header } from './Header'
import { PageGrid } from './PageGrid'
import { PagePreviewPanel } from './PagePreviewPanel'
import { RadialMenu } from './RadialMenu'
import { SignaturePanel } from './SignaturePanel'
import { Toolbar } from './Toolbar'
import './workbench.css'

export function Workbench() {
  const workbench = useWorkbench()
  const capabilities = useCapabilities()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [previewPageId, setPreviewPageId] = useState<string | null>(null)
  const [isAssistantOpen, setIsAssistantOpen] = useState(false)
  const [isSignatureOpen, setIsSignatureOpen] = useState(false)
  const [isPreviewOpen, setIsPreviewOpen] = useState(true)
  const [previewWidth, setPreviewWidth] = useState(420)
  const [pendingSignatureImage, setPendingSignatureImage] = useState<Uint8Array | null>(null)
  const [pendingSignatureDrop, setPendingSignatureDrop] = useState<{ pageId: string; rect: FractionRect } | null>(
    null,
  )
  const wordAvailability = wordSectorAvailability(capabilities)
  const assistant = useAssistant({
    state: workbench.state,
    files: workbench.files,
    onConfirm: workbench.applyState,
    pendingSignatureImage,
  })

  async function handleExport() {
    const result = await workbench.exportNow()
    downloadExportResult(result)
  }

  async function handleRadialCommit(sector: RadialSector, targetPageIds: string[]) {
    if (sector === 'word') return // gated by capabilities; wired up once the backend exists (Phase 5)

    const targetPages = workbench.state.pages.filter((p) => targetPageIds.includes(p.id))
    const sources = workbench.files.map(toSourceFile)

    if (sector === 'pdf') {
      downloadExportResult(await exportPagesAsPdf(targetPages, sources))
      return
    }

    const sourceMap = new Map(sources.map((s) => [s.id, s]))
    const result = await exportPagesAsImages(targetPages, sourceMap, sector)
    downloadBlob(result.blob, result.filename)
  }

  const radialMenu = useRadialMenu((sector, targetPageIds) => void handleRadialCommit(sector, targetPageIds))

  const previewPage = workbench.state.pages.find((p) => p.id === previewPageId) ?? null
  const previewFile = previewPage ? workbench.files.find((f) => f.id === previewPage.sourceFileId) : undefined

  function clearPreviewIfDeleted(pageIds: string[]) {
    if (previewPageId && pageIds.includes(previewPageId)) setPreviewPageId(null)
  }

  function closeSignaturePanel() {
    setIsSignatureOpen(false)
    setPendingSignatureDrop(null)
  }

  return (
    <div className="workbench">
      <Header capabilities={capabilities} />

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
          clearPreviewIfDeleted(Array.from(selectedIds))
          workbench.remove(Array.from(selectedIds))
          setSelectedIds(new Set())
        }}
        onExport={() => void handleExport()}
        canExport={workbench.state.pages.length > 0}
        isAssistantOpen={isAssistantOpen}
        onToggleAssistant={() => setIsAssistantOpen((open) => !open)}
        isSignatureOpen={isSignatureOpen}
        onToggleSignature={() => (isSignatureOpen ? closeSignaturePanel() : setIsSignatureOpen(true))}
        isPreviewOpen={isPreviewOpen}
        onTogglePreview={() => setIsPreviewOpen((open) => !open)}
      />

      <FileDropzone onFilesAccepted={(files) => void workbench.addFiles(files)} />

      {workbench.state.pages.length === 0 ? (
        <p className="workbench__empty">還沒有任何頁面，上傳檔案開始。</p>
      ) : (
        <div className="workbench__main">
          {isPreviewOpen && (
            <PagePreviewPanel
              key={previewPage?.id ?? 'none'}
              width={previewWidth}
              onResize={(next) => setPreviewWidth(Math.min(Math.max(next, 280), 700))}
              page={previewPage}
              file={previewFile}
              stamps={previewPage ? workbench.state.stamps.filter((s) => s.pageId === previewPage.id) : []}
              onStampChange={workbench.updateStampRect}
              onStampRemove={workbench.removeStampById}
              onSignatureDrop={(pageId, rect) => {
                if (pendingSignatureImage) {
                  workbench.addStampToPage(pageId, pendingSignatureImage, rect)
                } else {
                  setPendingSignatureDrop({ pageId, rect })
                  setIsSignatureOpen(true)
                }
              }}
              onTextDrop={(pageId, imageBytes, rect) => workbench.addStampToPage(pageId, imageBytes, rect)}
              onBrushDrop={(pageId, imageBytes, rect) => workbench.addStampToPage(pageId, imageBytes, rect)}
            />
          )}
          <PageGrid
            state={workbench.state}
            files={workbench.files}
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            onPreviewPage={setPreviewPageId}
            onMove={workbench.move}
            onRotate={(pageIds) => workbench.rotate(pageIds, 90)}
            onDelete={(pageIds) => {
              clearPreviewIfDeleted(pageIds)
              workbench.remove(pageIds)
              setSelectedIds(new Set())
            }}
            onToggleSplit={workbench.toggleSplit}
            onRadialPress={(targetPageIds, inputType, clientX, clientY) =>
              radialMenu.startPress(inputType, clientX, clientY, targetPageIds)
            }
            onStampChange={workbench.updateStampRect}
            onStampRemove={workbench.removeStampById}
          />
        </div>
      )}

      <RadialMenu
        view={radialMenu.view}
        wordAvailability={wordAvailability}
        onSelect={radialMenu.selectFromQuickMenu}
        onDismiss={radialMenu.cancel}
      />

      {isAssistantOpen && <AssistantPanel assistant={assistant} onClose={() => setIsAssistantOpen(false)} />}

      {isSignatureOpen && (
        <SignaturePanel
          pendingImage={pendingSignatureImage}
          onPendingImageChange={setPendingSignatureImage}
          onComplete={(imageBytes) => {
            if (pendingSignatureDrop) {
              workbench.addStampToPage(pendingSignatureDrop.pageId, imageBytes, pendingSignatureDrop.rect)
              setPendingSignatureDrop(null)
            }
          }}
          onClose={closeSignaturePanel}
        />
      )}
    </div>
  )
}
