import { useState } from 'react'
import { useAssistant } from '../ai/useAssistant'
import type { ExportResult } from '../core/export'
import type { FractionRect } from '../workbench/dropPosition'
import { downloadBlob, downloadExportResult } from '../workbench/download'
import { extractPreviewFiles } from '../workbench/exportPreview'
import { renderAllPageThumbnails } from '../workbench/pdfThumbnails'
import { exportPagesAsImages } from '../workbench/radialImageExport'
import { exportPagesAsPdf } from '../workbench/radialPdfExport'
import type { RadialSector } from '../workbench/radialSectors'
import { wordSectorAvailability } from '../workbench/radialWordAvailability'
import { toSourceFile } from '../workbench/types'
import { useCapabilities } from '../workbench/useCapabilities'
import { useRadialMenu } from '../workbench/useRadialMenu'
import { useWorkbench } from '../workbench/useWorkbench'
import { AssistantPanel } from './AssistantPanel'
import { ExportPreviewPopup } from './ExportPreviewPopup'
import { FileDropzone } from './FileDropzone'
import { Header } from './Header'
import { PageGrid } from './PageGrid'
import { PagePreviewPanel } from './PagePreviewPanel'
import { RadialMenu } from './RadialMenu'
import { SignaturePanel } from './SignaturePanel'
import { Toolbar } from './Toolbar'
import './workbench.css'

const DEFAULT_SIGNATURE_RECT: FractionRect = { x: 0.55, y: 0.8, width: 0.35, height: 0.15 }

export function Workbench() {
  const workbench = useWorkbench()
  const capabilities = useCapabilities()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [previewPageId, setPreviewPageId] = useState<string | null>(null)
  const [isAssistantOpen, setIsAssistantOpen] = useState(false)
  const [isSignatureOpen, setIsSignatureOpen] = useState(false)
  const [isPreviewOpen, setIsPreviewOpen] = useState(false)
  const [previewWidth, setPreviewWidth] = useState(420)
  const [assistantWidth, setAssistantWidth] = useState(340)
  const [pendingSignatureImage, setPendingSignatureImage] = useState<Uint8Array | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const [exportPreview, setExportPreview] = useState<{
    result: ExportResult
    files: { name: string; thumbnails: string[] }[]
  } | null>(null)
  const wordAvailability = wordSectorAvailability(capabilities)
  const assistant = useAssistant({
    state: workbench.state,
    files: workbench.files,
    onConfirm: workbench.applyState,
    pendingSignatureImage,
  })

  async function handleExport() {
    setIsExporting(true)
    try {
      const result = await workbench.exportNow()
      const previewFiles = await extractPreviewFiles(result)
      const files = await Promise.all(
        previewFiles.map(async (f) => ({
          name: f.name,
          thumbnails: await renderAllPageThumbnails(f.bytes, 200),
        })),
      )
      setExportPreview({ result, files })
    } finally {
      setIsExporting(false)
    }
  }

  function confirmExportDownload() {
    if (!exportPreview) return
    downloadExportResult(exportPreview.result)
    setExportPreview(null)
  }

  function cancelExportPreview() {
    setExportPreview(null)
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
  }

  function placeSignatureOnCurrentPage(imageBytes: Uint8Array) {
    if (!isPreviewOpen || !previewPage) return
    workbench.addStampToPage(previewPage.id, imageBytes, DEFAULT_SIGNATURE_RECT)
  }

  return (
    <div className="app-shell">
      {isPreviewOpen && workbench.state.pages.length > 0 && (
        <PagePreviewPanel
          key={previewPage?.id ?? 'none'}
          width={previewWidth}
          onResize={(next) => setPreviewWidth(Math.min(Math.max(next, 280), 700))}
          page={previewPage}
          file={previewFile}
          stamps={previewPage ? workbench.state.stamps.filter((s) => s.pageId === previewPage.id) : []}
          onStampChange={workbench.updateStampRect}
          onStampRemove={workbench.removeStampById}
          onTextDrop={(pageId, imageBytes, rect) => workbench.addStampToPage(pageId, imageBytes, rect)}
          onBrushDrop={(pageId, imageBytes, rect) => workbench.addStampToPage(pageId, imageBytes, rect)}
        />
      )}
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
          isExporting={isExporting}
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

        {isAssistantOpen && (
          <AssistantPanel
            assistant={assistant}
            onClose={() => setIsAssistantOpen(false)}
            width={assistantWidth}
            onResize={(next) => setAssistantWidth(Math.min(Math.max(next, 280), 700))}
          />
        )}

        {exportPreview && (
          <ExportPreviewPopup
            files={exportPreview.files}
            onConfirm={confirmExportDownload}
            onCancel={cancelExportPreview}
          />
        )}

        {isSignatureOpen && (
          <SignaturePanel
            pendingImage={pendingSignatureImage}
            onPendingImageChange={setPendingSignatureImage}
            onComplete={(imageBytes) => placeSignatureOnCurrentPage(imageBytes)}
            canPlaceOnCurrentPage={isPreviewOpen && previewPage !== null}
            onPlaceOnCurrentPage={() => {
              if (pendingSignatureImage) placeSignatureOnCurrentPage(pendingSignatureImage)
            }}
            onClose={closeSignaturePanel}
          />
        )}
      </div>
    </div>
  )
}
