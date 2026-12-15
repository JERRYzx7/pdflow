# 預覽側欄改浮動面板 + 匯出前先預覽確認 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `PagePreviewPanel` 從版面內的 flex 子元素改成跟 `AssistantPanel`/`SignaturePanel` 一樣貼左浮動的面板；並把 Toolbar「匯出」從「按下立即下載」改成「按下先真的跑一次匯出、把結果渲染成頁面縮圖顯示在 pop up 裡，使用者按『確認下載』才真的觸發下載」。

**Architecture:** Part 1 純粹是 CSS 定位方式 + JSX 掛載位置的調整，不影響任何既有行為介面。Part 2 新增一個純 TS 函式（`extractPreviewFiles`，從 `ExportResult` 拆出各個預覽用檔案）、一個 pdf.js 渲染函式（`renderAllPageThumbnails`）、一個新元件（`ExportPreviewPopup`），並把 `Workbench.tsx` 的 `handleExport` 從「算完結果就下載」拆成「算完結果→存進 state 顯示 pop up→使用者確認才下載」。

**Tech Stack:** React + TypeScript、pdf-lib（既有，`core/export.ts`）、pdf.js（既有，`workbench/pdfThumbnails.ts`）、JSZip（既有，`core/export.ts` 已使用）、Vitest。

**Spec:** [docs/superpowers/specs/2026-12-15-preview-overlay-export-confirm-design.md](../specs/2026-12-15-preview-overlay-export-confirm-design.md)

## Global Constraints

- 不修改 `web/src/core/export.ts`。
- `web/src/core` 維持不碰 DOM/React。
- 沿用 `web/src/workbench/pdfThumbnails.ts` 既有的 pdf.js worker 設定，不重複設定第二份。
- `PagePreviewPanel` 的拖曳調寬範圍（280–700px）、預設寬度（420px）、點擊啟用畫筆/文字/簽名的行為、簽名放置的 `isPreviewOpen`/`previewPage` 判斷邏輯全部不變。
- 匯出渲染期間，除「匯出」按鈕本身 disabled 外，其餘編輯動作（復原/重做/旋轉/刪除所選/新增檔案）不鎖定；「確認下載」用的必須是按下「匯出」當下算出的那份 `ExportResult`，不可重新計算。
- 徑向選單（radial menu）針對單一頁面的快速匯出（`exportPagesAsPdf`/`exportPagesAsImages`）維持原樣，不加預覽步驟。

## Review Focus

- 初次載入（零頁面）時 `isPreviewOpen` 預設為 `true`，但浮動預覽面板不能顯示出來、也不能跟「還沒有任何頁面，上傳檔案開始。」的文字疊在一起。
- 拆分 ZIP 匯出超過 9 個檔案時，預覽清單必須依頁面實際順序（數字排序：`output-2.pdf` 在 `output-10.pdf` 前面）顯示，不能用字串排序。
- 取消匯出預覽（點 ✕ 或背景遮罩）必須不觸發任何下載，且下一次按「匯出」要能正常重新跑一次（state 有乾淨重置，不會卡住舊的預覽內容）。
- 「匯出」按鈕在 `isExporting` 為真期間必須 disabled 並顯示「匯出中…」，防止使用者重複點擊、同時觸發兩次匯出渲染。
- 匯出預覽 pop up（z-index 950）必須蓋在任何已開啟的浮動面板（預覽/AI助理/簽名，z-index 900）最上層；三者中任何一個開著時按匯出，pop up 都要正確顯示在最上層，不被其他面板擋住。

---

### Task 1: 預覽面板改浮動定位

**Files:**
- Modify: `web/src/components/pagePreviewPanel.css`
- Modify: `web/src/components/Workbench.tsx`

**Interfaces:**
- Consumes: 無（純內部重構）
- Produces: 無新介面供其他 Task 使用（Task 1 與 Task 2/3 互不依賴，可任意順序執行）

- [ ] **Step 1: 修改 `.page-preview-panel` 的 CSS 規則**

把 `web/src/components/pagePreviewPanel.css` 裡的 `.page-preview-panel` 規則改成：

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

其餘規則（`.page-preview-panel__resize-handle` 等）不動。

- [ ] **Step 2: 把 `PagePreviewPanel` 搬出 `.workbench__main`，並加上零頁面保護**

在 `web/src/components/Workbench.tsx`，把目前位於 `.workbench__main` 內部的：

```tsx
{isPreviewOpen && (
  <PagePreviewPanel
    key={previewPage?.id ?? 'none'}
    ...
  />
)}
```

整塊搬到 `.workbench__main` 區塊外面（例如緊接在 `<RadialMenu ... />` 之後），跟 `{isAssistantOpen && <AssistantPanel .../>}` 平行。渲染條件從 `isPreviewOpen` 改成 `isPreviewOpen && workbench.state.pages.length > 0`（原本因為只會出現在 `workbench.state.pages.length === 0 ? ... : <div className="workbench__main">` 的 `.workbench__main` 分支裡，所以零頁面時原本就不可能渲染；搬出來後這個隱性保護會消失，必須明確補上）。Props 內容不變。

- [ ] **Step 3: Typecheck**

Run: `cd web && npm run typecheck`
Expected: 無錯誤

- [ ] **Step 4: 手動瀏覽器驗證**

用 `claude-in-chrome`（或等效的瀏覽器自動化工具）對本地 dev server 操作，逐項確認：

1. 開啟乾淨狀態（還沒上傳任何檔案）：確認畫面上沒有 `.page-preview-panel` 元素（即使 `isPreviewOpen` 預設是 `true`），也沒有跟「還沒有任何頁面，上傳檔案開始。」文字重疊的東西。
2. 上傳一份多頁 PDF，確認 `.page-preview-panel` 以 `position: fixed` 貼在畫面左緣出現（用 `getBoundingClientRect()` 確認 `left === 0`）。
3. 記錄此時 `.page-grid` 的 `getBoundingClientRect().width`；切換「預覽」開關關閉面板，再次量測 `.page-grid` 的寬度 — 兩次寬度必須相同（確認不再擠壓版面，這是本次任務的核心目標）。
4. 重新打開預覽面板，拖曳調寬把手到接近 700px；再次量測 `.page-grid` 寬度，必須跟步驟 3 的寬度相同（寬度變化不影響頁面縮圖區）。確認拖曳仍然 clamp 在 280–700 之間（跟之前的行為一致）。
5. 快速regression檢查：點擊 T/✏ 仍可正常啟用文字/畫筆工具；Toolbar 的「簽名」仍可正常開啟、畫簽名、蓋到目前頁面。
6. 檢查瀏覽器 console 沒有新的錯誤。

- [ ] **Step 5: 跑測試套件**

Run: `cd web && npm test`
Expected: 全綠（本任務未新增自動化測試，純粹確認沒有破壞既有測試）

- [ ] **Step 6: Commit**

```bash
git add web/src/components/pagePreviewPanel.css web/src/components/Workbench.tsx
git commit -m "Make the page preview panel a left-docked floating overlay"
```

---

### Task 2: `extractPreviewFiles` 純函式

**Files:**
- Create: `web/src/workbench/exportPreview.ts`
- Test: `web/src/workbench/exportPreview.test.ts`

**Interfaces:**
- Consumes: `ExportResult`（`web/src/core/export.ts` 既有型別，`{ kind: 'pdf'; bytes: Uint8Array } | { kind: 'zip'; bytes: Uint8Array }`）
- Produces: `interface ExportPreviewFile { name: string; bytes: Uint8Array }`、`extractPreviewFiles(result: ExportResult): Promise<ExportPreviewFile[]>` — Task 3 會 import 並呼叫這個函式與型別。

- [ ] **Step 1: 寫失敗的測試**

```typescript
import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { extractPreviewFiles } from './exportPreview'
import type { ExportResult } from '../core/export'

describe('extractPreviewFiles', () => {
  it('wraps a pdf result as a single output.pdf file', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    const result: ExportResult = { kind: 'pdf', bytes }

    const files = await extractPreviewFiles(result)

    expect(files).toEqual([{ name: 'output.pdf', bytes }])
  })

  it('extracts zip entries in numeric filename order, not string order', async () => {
    const zip = new JSZip()
    for (const n of [1, 10, 11, 2]) {
      zip.file(`output-${n}.pdf`, new Uint8Array([n]))
    }
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const result: ExportResult = { kind: 'zip', bytes }

    const files = await extractPreviewFiles(result)

    expect(files.map((f) => f.name)).toEqual(['output-1.pdf', 'output-2.pdf', 'output-10.pdf', 'output-11.pdf'])
    expect(files.map((f) => Array.from(f.bytes))).toEqual([[1], [2], [10], [11]])
  })
})
```

- [ ] **Step 2: 執行測試確認失敗**

Run: `cd web && npx vitest run src/workbench/exportPreview.test.ts`
Expected: FAIL（`exportPreview` 模組不存在 / `extractPreviewFiles` 未定義）

- [ ] **Step 3: 實作 `extractPreviewFiles(result: ExportResult): Promise<ExportPreviewFile[]>`，於 `web/src/workbench/exportPreview.ts`**

`kind === 'pdf'` 直接回傳 `[{ name: 'output.pdf', bytes: result.bytes }]`。`kind === 'zip'` 用 `JSZip.loadAsync(result.bytes)` 讀回 ZIP，取出所有非目錄項目，用數字感知的排序（例如 `a.localeCompare(b, undefined, { numeric: true })` 比較檔名字串），再對每個項目 `await file.async('uint8array')` 取出 bytes。

- [ ] **Step 4: 執行測試確認通過**

Run: `cd web && npx vitest run src/workbench/exportPreview.test.ts`
Expected: PASS（2 個測試）

- [ ] **Step 5: Commit**

```bash
git add web/src/workbench/exportPreview.ts web/src/workbench/exportPreview.test.ts
git commit -m "Add extractPreviewFiles for splitting an ExportResult into preview files"
```

---

### Task 3: 匯出預覽確認流程

**Files:**
- Modify: `web/src/workbench/pdfThumbnails.ts`
- Create: `web/src/components/ExportPreviewPopup.tsx`
- Create: `web/src/components/exportPreviewPopup.css`
- Modify: `web/src/components/Toolbar.tsx`
- Modify: `web/src/components/Workbench.tsx`

**Interfaces:**
- Consumes: Task 2 的 `extractPreviewFiles(result: ExportResult): Promise<ExportPreviewFile[]>` 與 `ExportPreviewFile { name, bytes }`。
- Produces: `renderAllPageThumbnails(bytes: Uint8Array, maxWidth: number): Promise<string[]>`（`pdfThumbnails.ts`）；`ExportPreviewPopup` 元件，props `{ files: { name: string; thumbnails: string[] }[]; onConfirm: () => void; onCancel: () => void }`；`Toolbar` 新增 `isExporting: boolean` prop。

- [ ] **Step 1: 在 `web/src/workbench/pdfThumbnails.ts` 新增 `renderAllPageThumbnails`**

```typescript
export async function renderAllPageThumbnails(bytes: Uint8Array, maxWidth: number): Promise<string[]>
```

不經過既有的 `documentCache`（這裡每次都是一份一次性、匯出用的全新文件，沒有穩定的 key 可快取）：直接 `pdfjsLib.getDocument({ data: bytes.slice() }).promise` 載入，依 `doc.numPages` 迴圈，每頁比照 `renderPdfPageThumbnail` 的手法（`scale = maxWidth / baseViewport.width`，畫到 canvas，`toDataURL()`）渲染成縮圖字串，回傳陣列。

- [ ] **Step 2: 新增 `ExportPreviewPopup` 元件與樣式**

`web/src/components/ExportPreviewPopup.tsx`：

```typescript
interface ExportPreviewPopupFile {
  name: string
  thumbnails: string[]
}

interface ExportPreviewPopupProps {
  files: ExportPreviewPopupFile[]
  onConfirm: () => void
  onCancel: () => void
}

export function ExportPreviewPopup({ files, onConfirm, onCancel }: ExportPreviewPopupProps)
```

置中 modal + 半透明背景遮罩。點擊背景遮罩或標題列 ✕ 都呼叫 `onCancel`。內容：`files` 每個項目一個區塊；只有 1 個檔案時不顯示檔名（PDF 合併模式）；超過 1 個檔案時每區塊標題顯示 `name`（ZIP 拆分模式）。每區塊內用縮圖網格展示 `thumbnails`（純展示 `<img>`，不需要互動功能）。底部兩顆按鈕：「取消」（`onCancel`）、「確認下載」（`btn-primary`，`onConfirm`）。

`web/src/components/exportPreviewPopup.css`：背景遮罩 `position: fixed; inset: 0;` 半透明深色背景，置中顯示面板本體；面板本體與遮罩的 `z-index` 要高於浮動面板的 `900`（例如 `950`），`max-height` 搭配 `overflow-y: auto` 避免頁數多時撐爆畫面。

- [ ] **Step 3: 在 `Toolbar.tsx` 新增 `isExporting` prop**

`ToolbarProps` 新增 `isExporting: boolean`。「匯出」按鈕的 `disabled` 條件改成 `!canExport || isExporting`；`isExporting` 為真時按鈕文字顯示「匯出中…」，否則顯示「匯出」。

- [ ] **Step 4: 改寫 `Workbench.tsx` 的匯出流程**

新增狀態：

```typescript
const [isExporting, setIsExporting] = useState(false)
const [exportPreview, setExportPreview] = useState<{
  result: ExportResult
  files: { name: string; thumbnails: string[] }[]
} | null>(null)
```

`handleExport` 改寫成：先 `setIsExporting(true)`，`try/finally` 包住本體（`finally` 裡 `setIsExporting(false)`），本體依序 `await workbench.exportNow()` 取得 `result`、`await extractPreviewFiles(result)` 取得各檔案 bytes、對每個檔案 `await renderAllPageThumbnails(f.bytes, 200)` 取得縮圖陣列，最後 `setExportPreview({ result, files })`（不再呼叫 `downloadExportResult`）。

新增 `confirmExportDownload`（`exportPreview` 非 null 時 `downloadExportResult(exportPreview.result)` 並 `setExportPreview(null)`）與 `cancelExportPreview`（直接 `setExportPreview(null)`）。

`<Toolbar>` 傳入 `isExporting={isExporting}`。JSX 新增（跟 `AssistantPanel`/`SignaturePanel` 平行放置）：

```tsx
{exportPreview && (
  <ExportPreviewPopup
    files={exportPreview.files}
    onConfirm={confirmExportDownload}
    onCancel={cancelExportPreview}
  />
)}
```

- [ ] **Step 5: Typecheck**

Run: `cd web && npm run typecheck`
Expected: 無錯誤

- [ ] **Step 6: 手動瀏覽器驗證**

1. 上傳多頁 PDF（合併模式），點「匯出」：確認按鈕立刻變成 disabled 且文字顯示「匯出中…」；稍待後跳出 pop up，顯示單一區塊（無檔名標題）、每頁一張縮圖，縮圖張數與頁數一致；「匯出」按鈕同時恢復可點擊狀態（不是永遠卡住）。
2. 點「確認下載」：確認瀏覽器觸發下載，檔名/內容與目前直接下載的行為一致；pop up 關閉。
3. 再次點「匯出」，這次點 ✕ 或背景遮罩取消：確認沒有觸發任何下載，pop up 關閉，編輯器狀態（頁面、選取狀態）完全沒變。
4. 取消後再按一次「匯出」：確認可以正常重新跑一次、正常顯示新的 pop up（state 有乾淨重置，不會顯示上一輪殘留的內容）。
5. 切到「依分隔線拆分（ZIP）」模式，加一個分隔線，點「匯出」：確認 pop up 顯示多個區塊，每個區塊有檔名標題（例如 `output-1.pdf`、`output-2.pdf`），各自縮圖對應正確的頁面子集合、順序正確。
6. 快速連續點擊「匯出」兩次：確認因為 disabled，只觸發一次匯出渲染（不會同時跳出兩個 pop up 或造成例外）。
7. 分別在「預覽面板開啟」「AI 助理面板開啟」「簽名面板開啟」三種狀態下各自點一次「匯出」：確認 pop up 都正確顯示在最上層，沒有被其他浮動面板擋住。
8. 檢查瀏覽器 console 全程沒有新的錯誤。

- [ ] **Step 7: 跑測試套件**

Run: `cd web && npm test`
Expected: 全綠

- [ ] **Step 8: Lint**

Run: `cd web && npm run lint`
Expected: 沒有新增警告（跟目前 3 個既有的 `react(set-state-in-effect)` 警告數量一致）

- [ ] **Step 9: Commit**

```bash
git add web/src/workbench/pdfThumbnails.ts web/src/components/ExportPreviewPopup.tsx web/src/components/exportPreviewPopup.css web/src/components/Toolbar.tsx web/src/components/Workbench.tsx
git commit -m "Preview the export result and require confirmation before downloading"
```
