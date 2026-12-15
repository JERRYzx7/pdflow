import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import SignaturePad from 'signature_pad'
import { dataUrlToBytes } from '../workbench/imageBytes'
import './signaturePanel.css'

interface SignaturePanelProps {
  pendingImage: Uint8Array | null
  onPendingImageChange: (imageBytes: Uint8Array | null) => void
  onComplete: (imageBytes: Uint8Array) => void
  canPlaceOnCurrentPage: boolean
  onPlaceOnCurrentPage: () => void
  onClose: () => void
}

type Mode = 'draw' | 'upload'

async function fileToBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer())
}

export function SignaturePanel({
  pendingImage,
  onPendingImageChange,
  onComplete,
  canPlaceOnCurrentPage,
  onPlaceOnCurrentPage,
  onClose,
}: SignaturePanelProps) {
  const [mode, setMode] = useState<Mode>('draw')
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const padRef = useRef<SignaturePad | null>(null)
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    if (mode !== 'draw' || !canvasRef.current) return
    const pad = new SignaturePad(canvasRef.current)
    padRef.current = pad
    return () => {
      pad.off()
      padRef.current = null
    }
  }, [mode])

  useEffect(() => {
    if (!pendingImage) {
      setPendingPreviewUrl(null)
      return
    }
    // Created and revoked within the same effect (not via useMemo) so React's dev-only
    // Strict Mode double-invoke can't leave the committed <img> pointing at a URL that
    // an earlier, discarded invocation already revoked.
    const url = URL.createObjectURL(new Blob([pendingImage as BlobPart]))
    setPendingPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [pendingImage])

  function handleClearDraw() {
    padRef.current?.clear()
  }

  function handleDoneDraw() {
    const pad = padRef.current
    if (!pad || pad.isEmpty()) return
    const bytes = dataUrlToBytes(pad.toDataURL('image/png'))
    onPendingImageChange(bytes)
    onComplete(bytes)
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const bytes = await fileToBytes(file)
    onPendingImageChange(bytes)
    onComplete(bytes)
  }

  return (
    <div className="signature-panel">
      <div className="signature-panel__header">
        <h2>簽名</h2>
        <button type="button" onClick={onClose} title="關閉">
          ✕
        </button>
      </div>

      <div className="signature-panel__tabs">
        <button type="button" className={mode === 'draw' ? 'is-active' : ''} onClick={() => setMode('draw')}>
          手寫
        </button>
        <button type="button" className={mode === 'upload' ? 'is-active' : ''} onClick={() => setMode('upload')}>
          上傳圖片
        </button>
      </div>

      {mode === 'draw' ? (
        <div className="signature-panel__draw">
          <canvas ref={canvasRef} width={280} height={140} />
          <div className="signature-panel__draw-actions">
            <button type="button" onClick={handleClearDraw}>
              清除
            </button>
            <button type="button" className="btn-primary" onClick={handleDoneDraw}>
              完成
            </button>
          </div>
        </div>
      ) : (
        <div className="signature-panel__upload">
          <input type="file" accept="image/png,image/jpeg" onChange={(event) => void handleUpload(event)} />
        </div>
      )}

      {pendingPreviewUrl && (
        <div className="signature-panel__pending">
          <p>預覽：</p>
          <img src={pendingPreviewUrl} alt="待加入的簽名" />
          <button type="button" className="btn-primary" disabled={!canPlaceOnCurrentPage} onClick={onPlaceOnCurrentPage}>
            蓋到目前頁面
          </button>
          <p>已經蓋到目前預覽的頁面，可以直接拖曳調整位置；換一頁後按「蓋到目前頁面」可以再蓋一次。</p>
        </div>
      )}
    </div>
  )
}
