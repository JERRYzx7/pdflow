import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import SignaturePad from 'signature_pad'
import type { Page } from '../core/types'
import './signaturePanel.css'

interface SignaturePanelProps {
  pages: Page[]
  pendingImage: Uint8Array | null
  onPendingImageChange: (imageBytes: Uint8Array | null) => void
  onAddToPage: (pageId: string, imageBytes: Uint8Array) => void
  onClose: () => void
}

type Mode = 'draw' | 'upload'

async function fileToBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer())
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? ''
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function SignaturePanel({
  pages,
  pendingImage,
  onPendingImageChange,
  onAddToPage,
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
    onPendingImageChange(dataUrlToBytes(pad.toDataURL('image/png')))
  }

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    onPendingImageChange(await fileToBytes(file))
  }

  function handlePickPage(pageId: string) {
    if (!pendingImage) return
    onAddToPage(pageId, pendingImage)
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
          {pages.length === 0 ? (
            <p>還沒有頁面可以加入。</p>
          ) : (
            <>
              <p>點選要加入簽名的頁面：</p>
              <div className="signature-panel__page-list">
                {pages.map((page, index) => (
                  <button key={page.id} type="button" onClick={() => handlePickPage(page.id)}>
                    第 {index + 1} 頁
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
