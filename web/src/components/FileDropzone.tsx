import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { detectSourceKind } from '../workbench/fileKind'
import type { IncomingFile } from '../workbench/useWorkbench'

interface FileDropzoneProps {
  onFilesAccepted: (files: IncomingFile[]) => void
}

export function FileDropzone({ onFilesAccepted }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [rejected, setRejected] = useState<string[]>([])

  async function handleFiles(fileList: FileList | null) {
    if (!fileList) return

    const accepted: IncomingFile[] = []
    const rejectedNames: string[] = []
    for (const file of Array.from(fileList)) {
      const kind = detectSourceKind(file)
      if (kind === 'unsupported') {
        rejectedNames.push(file.name)
        continue
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      accepted.push({ name: file.name, kind, bytes })
    }

    setRejected(rejectedNames)
    if (accepted.length > 0) onFilesAccepted(accepted)
  }

  return (
    <div
      className={`dropzone${isDragging ? ' dropzone--active' : ''}`}
      onClick={() => inputRef.current?.click()}
      onDragOver={(event: DragEvent) => {
        event.preventDefault()
        setIsDragging(true)
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event: DragEvent) => {
        event.preventDefault()
        setIsDragging(false)
        void handleFiles(event.dataTransfer.files)
      }}
    >
      <p>拖放 PDF / JPG / PNG 檔案到這裡，或點擊選擇檔案</p>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/png,image/jpeg"
        multiple
        hidden
        onChange={(event: ChangeEvent<HTMLInputElement>) => void handleFiles(event.target.files)}
      />
      {rejected.length > 0 && (
        <p className="dropzone__rejected">
          不支援的檔案（目前只支援 PDF / JPG / PNG，Office 檔案要等桌面版或雲端轉檔服務）：
          {rejected.join('、')}
        </p>
      )}
    </div>
  )
}
