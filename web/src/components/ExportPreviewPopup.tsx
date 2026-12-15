import './exportPreviewPopup.css'

interface ExportPreviewPopupFile {
  name: string
  thumbnails: string[]
}

interface ExportPreviewPopupProps {
  files: ExportPreviewPopupFile[]
  onConfirm: () => void
  onCancel: () => void
}

export function ExportPreviewPopup({ files, onConfirm, onCancel }: ExportPreviewPopupProps) {
  return (
    <div
      className="export-preview-popup__backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
    >
      <div className="export-preview-popup">
        <div className="export-preview-popup__header">
          <h2>匯出預覽</h2>
          <button type="button" onClick={onCancel} title="關閉">
            ✕
          </button>
        </div>

        <div className="export-preview-popup__body">
          {files.map((file) => (
            <div key={file.name} className="export-preview-popup__file">
              {files.length > 1 && <p className="export-preview-popup__filename">{file.name}</p>}
              <div className="export-preview-popup__thumbnails">
                {file.thumbnails.map((thumbnail, index) => (
                  <img key={index} src={thumbnail} alt={`${file.name} 第 ${index + 1} 頁`} />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="export-preview-popup__actions">
          <button type="button" onClick={onCancel}>
            取消
          </button>
          <button type="button" className="btn-primary" onClick={onConfirm}>
            確認下載
          </button>
        </div>
      </div>
    </div>
  )
}
