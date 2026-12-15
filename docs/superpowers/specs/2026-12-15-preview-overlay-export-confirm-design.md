# 預覽側欄改浮動面板 + 匯出前先預覽確認 — 設計文件

## 緣由 / Why

目前 `PagePreviewPanel` 是 `.workbench__main` flex row 裡的一個子元素：開關它、拖曳調寬它，都會直接擠壓旁邊 `PageGrid`（頁面縮圖區）的版面寬度。使用者希望它改成跟 `AssistantPanel`（AI 助理）、`SignaturePanel`（簽名）一樣「浮動蓋在畫面最上層」的面板，只是方向貼左邊，這樣開關/調寬都不會再影響頁面縮圖區的版面。

另外，目前按 Toolbar 的「匯出」會立刻觸發瀏覽器下載，使用者看不到結果長怎樣才下載。使用者想要先跳出一個 pop up 預覽「匯出後的檔案會長怎樣」，確認沒問題後再按一次才真的下載。

這兩件事都牽涉 `Workbench.tsx` 的版面/狀態，放在同一份設計文件一起處理，但彼此實作互不依賴，可視為兩個獨立的子任務。

## 目標 (Goals)

1. `PagePreviewPanel` 從 flex-inline 版面參與者，改成 `position: fixed` 貼左浮動面板，比照 `AssistantPanel`/`SignaturePanel` 的做法（兩者都是貼右浮動），開關與拖曳調寬都不再影響 `PageGrid` 的版面寬度。拖曳調寬範圍（280–700px）、預設寬度（420px）、點擊啟用畫筆/文字/簽名等行為全部不變。
2. Toolbar 的「匯出」按鈕改成「先預覽、使用者確認後才真的下載」：按下後先真的跑一次匯出邏輯，把結果（合併 PDF 或拆分 ZIP）用 pdf.js 渲染成頁面縮圖，顯示在一個置中 pop up 裡；使用者在 pop up 裡按「確認下載」才觸發瀏覽器下載，按「取消」或背景/✕ 則整個匯出作廢（不下載），回到原本畫面。

## 非目標 (Non-goals)

- 徑向選單（radial menu）上針對單一頁面的快速匯出（PDF／圖片，`exportPagesAsPdf`/`exportPagesAsImages`）維持原樣，仍然立即下載，不加預覽步驟 — 這次只改 Toolbar 主要的「匯出」按鈕。
- 不新增鍵盤快捷鍵（例如 Esc 關閉 pop up）。
- 匯出預覽渲染中（跑 pdf-lib 組裝 + pdf.js 渲染縮圖的這段時間）沒有「中途取消」的路徑，使用者只能等它跑完，在跳出的 pop up 裡按取消。
- 渲染或匯出過程中若拋出例外，不另外做精緻的錯誤提示 UI（沿用這個專案目前對「理論上不該發生」的例外狀況不特別處理的慣例）；但見下方 Anti-goals，「按鈕卡住」本身要避免。
- `PagePreviewPanel` 內部的工具列行為、簽名放置的 `isPreviewOpen`/`previewPage` 判斷邏輯完全不變，這次只動它外層的 CSS 定位方式。
- 匯出渲染（`await workbench.exportNow()` 加上縮圖渲染）進行中，除了「匯出」按鈕本身會 disabled，其餘編輯動作（復原/重做/旋轉/刪除所選/新增檔案）不鎖定。若使用者在這段等待期間編輯了頁面，最後 pop up 顯示、以及「確認下載」後拿到的，仍然是按下「匯出」當下那份 `ExportResult`，不會自動重算，也不會鎖編輯介面。

## 反目標 (Anti-goals) — 技術上能動，但以下情況視為失敗

- Pop up 裡顯示的預覽縮圖，跟使用者按「確認下載」後真正下載到的檔案內容不一致（例如確認時重新跑一次匯出、拿到不同的 bytes）。按下「匯出」當下算出來的 `ExportResult` 必須是唯一一份、全程沿用到下載為止。
- 浮動後的預覽面板蓋住 Header/Toolbar，導致使用者按不到「預覽」切換鈕把它關掉。
- 匯出渲染若拋出例外，「匯出」按鈕從此卡在 disabled／轉圈狀態，使用者無法再次嘗試。

## 限制 (Constraints)

- 沿用 `web/src/workbench/pdfThumbnails.ts` 既有的 pdf.js worker 設定（`pdfjsLib.GlobalWorkerOptions.workerSrc`），不要重複設定第二份。
- 不修改 `web/src/core/export.ts`：這是純 TS、無 DOM 依賴的核心匯出邏輯，兩邊共用（網頁版/桌面版）。從 ZIP 結果裡拆出各個檔案供預覽用的邏輯，放在 `web/src/workbench/`（這層本來就是純 TS 的，連接 core 與 UI）。
- `web/src/core` 維持不碰 DOM/React。

## 考慮過的做法 (Approaches)

**預覽面板定位方式：**
- A（採用）：改成 `position: fixed` 浮動面板，比照 `AssistantPanel`/`SignaturePanel`。開關/調寬都不影響 `PageGrid` 版面。
- B：維持 flex-inline、只改外觀（卡片樣式、陰影）貼近 AI 助理的視覺，但保留「會推擠版面」的行為。
- 使用者已選 A。

**匯出預覽畫面怎麼產生：**
- A（採用）：按下「匯出」先真的跑一次 `workbench.exportNow()`，把拿到的 `ExportResult`（PDF 或 ZIP）用 pdf.js 渲染成縮圖 — 100% 準確反映即將下載的檔案，拆分 ZIP 時也能正確顯示每個檔案各自有哪些頁。缺點是頁數多時渲染需要一點時間。
- B：直接拿編輯器裡已經有的頁面縮圖拼出預覽，速度快，但是「模擬」的，且無法反映拆分 ZIP 時的分檔結果。
- 使用者已選 A。

## 決定的介面 (給 builder 的確切規格)

### Part 1：預覽面板改浮動

**`web/src/components/pagePreviewPanel.css`** — `.page-preview-panel` 規則改成：

```css
.page-preview-panel {
  position: fixed;
  left: 0;
  top: 0;
  bottom: 0;
  z-index: 900;
  overflow-y: auto;
  background: var(--surface);
  border-right: 1px solid var(--border);
  border-radius: 0;
  box-shadow: var(--shadow-lg);
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
```

（`z-index: 900`、`box-shadow: var(--shadow-lg)` 直接比照 `assistantPanel.css` 的 `.assistant-panel`；`border-right` 取代原本四邊的 `border`，因為現在是貼齊畫面左緣的面板，不再是版面裡的卡片。新增 `overflow-y: auto`，因為面板高度固定為整個視窗高，內容若比視窗高就要能內部捲動，而不是撐開版面。）

`.page-preview-panel__resize-handle` 等其餘規則不變 — 它們是用 `position: absolute` 相對於 `.page-preview-panel` 定位，父層從 `position: relative` 改成 `position: fixed` 不影響這套定位邏輯（兩者都會建立 containing block）。

**`web/src/components/Workbench.tsx`** — 把 `{isPreviewOpen && <PagePreviewPanel ... />}` 這塊 JSX 從 `.workbench__main` 內部，搬到 `.workbench__main` 區塊外面，跟 `AssistantPanel`/`SignaturePanel` 平行（例如緊接在 `<RadialMenu ... />` 之後、`{isAssistantOpen && ...}` 之前都可以，順序不影響行為）。Props 完全不變。

目前 `PagePreviewPanel` 只會出現在 `workbench.state.pages.length === 0 ? <空狀態訊息> : <div className="workbench__main">...</div>` 這個三元判斷式的 `.workbench__main` 分支裡，所以「完全沒有頁面」時它原本就不可能被渲染出來。搬到 `.workbench__main` 外面、變成跟 `AssistantPanel` 一樣的頂層條件渲染後，這個隱性保護會消失 —— `isPreviewOpen` 預設是 `true`，不會因為沒有頁面就自動變 `false`。所以渲染條件要明確改成 `{isPreviewOpen && workbench.state.pages.length > 0 && <PagePreviewPanel ... />}`，避免一開始（還沒上傳任何檔案）時，畫面同時出現「還沒有任何頁面，上傳檔案開始。」文字跟一個空的浮動預覽面板疊在一起。這跟 Toolbar「預覽」切換鈕本來就有的 `disabled={!canExport}`（`canExport = workbench.state.pages.length > 0`）邏輯一致。

不需要幫 `PageGrid` 加左邊距/padding 來「讓位」給浮動面板 — 這跟 `AssistantPanel`/`SignaturePanel` 目前在右側的行為一致（浮動面板本來就可能蓋住底下內容，這是這個專案已經接受的既有模式，不在這次範圍內調整）。

`.workbench__main` 的 CSS 不用動 — 拿掉 `PagePreviewPanel` 這個 flex item 後，裡面只剩 `PageGrid` 一個子元素，`display:flex` 在單一子元素情況下是 no-op，不影響外觀。

### Part 2：匯出預覽 pop up

**新增 `web/src/workbench/exportPreview.ts`**（純 TS，`web/src/core` 的 `ExportResult` 類型為輸入）：

```ts
export interface ExportPreviewFile {
  name: string
  bytes: Uint8Array
}

export async function extractPreviewFiles(result: ExportResult): Promise<ExportPreviewFile[]>
```

- `result.kind === 'pdf'`：回傳單一元素 `[{ name: 'output.pdf', bytes: result.bytes }]`。
- `result.kind === 'zip'`：用 `JSZip.loadAsync(result.bytes)` 讀回剛剛產生的 ZIP，取出所有非目錄項目（對應 `core/export.ts` 裡 `output-${index + 1}.pdf` 的命名），排序後各自 `await file.async('uint8array')` 取出 bytes，回傳陣列。

  排序不能用預設的字串排序（`Array.prototype.sort()`）—— `output-10.pdf` 字串序會排在 `output-2.pdf` 前面，拆成 10 段以上時預覽順序會跟實際頁面順序不一致（下載的檔案本身不受影響，純粹是預覽顯示順序錯誤）。要用數字感知的排序，例如先用 `localeCompare(b, undefined, { numeric: true })`，或從檔名擷取 `output-(\d+)\.pdf` 的數字直接比較大小。

**在 `web/src/workbench/pdfThumbnails.ts` 新增一個函式**（跟既有的 `loadDocument`/`renderPdfPageToCanvas`/`renderPdfPageThumbnail` 放在一起，沿用同一份 `pdfjsLib`/worker 設定，但不走 `documentCache`，因為這裡每次都是一份一次性、匯出用的全新文件，沒有穩定的 `sourceFileId` 可以當快取 key）：

```ts
/** Renders every page of a one-off PDF (e.g. an export result) to thumbnail data URLs. */
export async function renderAllPageThumbnails(bytes: Uint8Array, maxWidth: number): Promise<string[]>
```

- 直接 `pdfjsLib.getDocument({ data: bytes.slice() }).promise` 載入（不經過 `documentCache`），依 `doc.numPages` 迴圈，每頁用跟 `renderPdfPageThumbnail` 相同的手法（抓 `scale = maxWidth / baseViewport.width`、畫到 canvas、`toDataURL()`）渲染成縮圖，回傳字串陣列。

**新增 `web/src/components/ExportPreviewPopup.tsx` + `exportPreviewPopup.css`**：

```ts
interface ExportPreviewPopupFile {
  name: string
  thumbnails: string[]
}

interface ExportPreviewPopupProps {
  files: ExportPreviewPopupFile[]
  onConfirm: () => void
  onCancel: () => void
}
```

- 置中 modal + 背景遮罩（`position: fixed; inset: 0;` 的半透明背景 + 置中的面板本體），`z-index` 要高於浮動面板的 `900`（例如 `950`），這樣不管此時 AI 助理／簽名／預覽面板有沒有開著，pop up 都蓋在最上層。
- 點擊背景遮罩或標題列的 ✕ 都等同 `onCancel`。
- 內容：每個 `files` 項目一個區塊；只有 1 個檔案（PDF 模式）時不用特別顯示檔名；多個檔案（ZIP 拆分模式）時每區塊標題顯示 `name`（如 `output-1.pdf`）。每區塊內用類似 `page-grid` 的縮圖排版（不需要互動功能，純展示用 `<img>`）展示該檔案的每一頁縮圖。
- 底部兩顆按鈕：「取消」（`onCancel`）、「確認下載」（`btn-primary`，`onConfirm`）。

**`web/src/components/Toolbar.tsx`** — 新增一個 prop：

```ts
isExporting: boolean
```

「匯出」按鈕的 `disabled` 條件改成 `!canExport || isExporting`；`isExporting` 為真時按鈕文字顯示「匯出中…」取代「匯出」（避免使用者重複點擊、也讓等待渲染縮圖的過程有視覺回饋）。

**`web/src/components/Workbench.tsx`** — 狀態與 `handleExport` 改寫：

```ts
const [isExporting, setIsExporting] = useState(false)
const [exportPreview, setExportPreview] = useState<{
  result: ExportResult
  files: { name: string; thumbnails: string[] }[]
} | null>(null)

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
```

`<Toolbar onExport={() => void handleExport()} isExporting={isExporting} ... />` — `onExport` 的呼叫方式不變，只是現在不再直接下載，而是把結果放進 `exportPreview` state 來打開 pop up。

JSX 新增（跟 `AssistantPanel`/`SignaturePanel` 平行放置）：

```tsx
{exportPreview && (
  <ExportPreviewPopup
    files={exportPreview.files}
    onConfirm={confirmExportDownload}
    onCancel={cancelExportPreview}
  />
)}
```

縮圖寬度 `200`（px）是設計文件的選定值，比 `PagePreviewPanel` 預設 420px 小，因為 pop up 要同時排好幾個縮圖，不需要跟主預覽面板一樣大。

匯出邏輯本身（`workbench.exportNow()` 走到 `core/export.ts` 的 `exportOperationList`）完全不變 — 這次只是把「算出結果」跟「觸發下載」這兩步，拆成「算出結果→顯示預覽→使用者確認→才下載」。

## 留給 builder 的部分

- `ExportPreviewPopup`/`exportPreviewPopup.css` 的確切 class 命名、縮圖排版用的 grid/flex 細節，只要符合「每個檔案一個區塊、多檔案時顯示檔名、底部取消/確認下載」即可。
- `isExporting` 時「匯出中…」文字以外，要不要加 spinner 圖示，由 builder 判斷（功能上不影響本次目標）。
- `renderAllPageThumbnails` 的縮圖 `maxWidth` 的實際排版 CSS（每行幾個、間距）由 builder 決定，只要是讀得出內容即可，不必跟 `page-grid` 用一模一樣的 class。
