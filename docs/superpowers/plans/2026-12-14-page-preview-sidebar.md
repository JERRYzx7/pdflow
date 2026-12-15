# 頁面放大預覽 Sidebar + 文字／畫筆工具 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在工作台加入一個常駐的放大版單頁預覽 sidebar，並新增可拖放到該預覽上的文字工具與畫筆工具，同時把簽名的放置方式從「點頁碼按鈕」改成「拖放到預覽上的精確位置」。

**Architecture:** 新增一個 `PagePreviewPanel` 元件，顯示目前選取頁的放大版本（重用現有的縮圖渲染與 `StampOverlay`）。面板上方三顆可拖曳的工具圖示（簽名／文字／畫筆）放開在預覽上時，各自把內容轉成 PNG bytes，透過既有的 `Stamp`/`addStamp` 管線加入——`core/` 完全不動。拖放座標換算成 Stamp 的 0–1 比例，由一個新的純函式 `computeDropRect` 負責（可獨立單元測試），其餘屬於 DOM 互動的部分（拖放事件本身、canvas 轉圖、簽名板）依本專案既有慣例（元件層沒有自動測試）以手動瀏覽器驗證替代。

**Tech Stack:** React + TypeScript + Vite（`web/`），`signature_pad`（已是既有依賴），vitest（純函式單元測試）。

**Spec:** `docs/superpowers/specs/2026-12-14-page-preview-sidebar-design.md`

## Global Constraints

- `web/src/core/types.ts`、`core/operations.ts`、`core/export.ts` 不得修改——文字與畫筆內容一律先轉成 PNG bytes，再走既有的 `Stamp`/`addStamp` 管線（design doc「做法 A」）。
- 介面文案一律繁體中文，用語比照現有元件（例如「刪除」「完成」「取消」）。
- 新樣式比照既有 design-token（`var(--color-primary)`、`var(--surface)` 等），不要寫死色碼；新 CSS 檔放在對應元件旁（如 `pagePreviewPanel.css`）。
- commit 前 `npm test`、`npm run typecheck` 必須全綠；不可用 `--no-verify`、不可刪測試或放寬斷言讓測試「通過」。
- 本專案現況：`core/`、`workbench/` 裡的純函式（不碰 DOM/React）才有單元測試；`useWorkbench.ts`（hook）與所有 React 元件目前完全沒有自動測試。本計畫延續這個慣例——新增的純函式要先寫失敗測試再實作（TDD），DOM/互動邏輯（拖放、canvas 繪圖、signature_pad）改用手動瀏覽器驗證（啟動 `npm run dev`，用 playwright-cli 操作並截圖確認）取代自動測試，每個任務的步驟都會明寫驗證的具體動作。

## Review Focus

- 沒有任何頁被選取（`previewPageId === null`）時把工具圖示拖到空的預覽區——不該丟出例外或憑空建立 stamp。
- 文字工具的輸入框留空就按「完成」——不該產生一個空白/零寬度的 stamp。
- 拖放點非常靠近預覽容器邊緣或四角——換算出的 stamp 必須整個留在頁面內（0–1 範圍內），不能部分跑出去。
- 目前正在預覽的頁面被刪除（工具列「刪除所選」或縮圖上的 ✕），包含刪到只剩 0 頁的情況——sidebar 要乾淨地回到空狀態，不能殘留指向不存在頁面的畫面。
- 一個工具的放置流程還沒結束（文字輸入框還開著、或正在畫筆模式中）就又拖放了另一個工具——新的操作要能乾淨地取代舊的待處理狀態，不能兩個 UI 疊在一起或互相干擾。

---

## Task 1: 拖放座標換算（純函式）

**Files:**
- Create: `web/src/workbench/dropPosition.ts`
- Test: `web/src/workbench/dropPosition.test.ts`

**Interfaces:**
- Consumes: 無（純數學）。
- Produces：
  ```ts
  export interface PixelRect { left: number; top: number; width: number; height: number }
  export interface PixelSize { width: number; height: number }
  export interface FractionRect { x: number; y: number; width: number; height: number }
  export function computeDropRect(dropClientX: number, dropClientY: number, container: PixelRect, size: PixelSize): FractionRect
  ```
  行為：把 `size`（像素）為中心、以滑鼠放開點 `(dropClientX, dropClientY)` 為中心點的框，換算成相對 `container` 的 0–1 比例座標；若框會超出 `container` 邊界則整框平移夾回邊界內；若 `size` 本身大於 `container`，`width`/`height` 夾到 1、`x`/`y` 夾到 0。Task 2–5 都會用這個函式把拖放事件換算成 `Stamp` 的 `x/y/width/height`。

- [ ] **Step 1: 寫失敗的測試**

```ts
import { describe, expect, it } from 'vitest'
import { computeDropRect } from './dropPosition'

const container = { left: 0, top: 0, width: 400, height: 300 }

describe('computeDropRect', () => {
  it('centers the given pixel size on the drop point', () => {
    const result = computeDropRect(100, 100, container, { width: 100, height: 50 })
    expect(result).toEqual({ x: 0.125, y: 0.25, width: 0.25, height: 50 / 300 })
  })

  it('clamps so the box never crosses the left/top edge', () => {
    const result = computeDropRect(0, 0, container, { width: 100, height: 50 })
    expect(result.x).toBe(0)
    expect(result.y).toBe(0)
  })

  it('clamps so the box never crosses the right/bottom edge', () => {
    const result = computeDropRect(400, 300, container, { width: 100, height: 50 })
    expect(result.x).toBeCloseTo(1 - 100 / 400)
    expect(result.y).toBeCloseTo(1 - 50 / 300)
  })

  it('clamps width/height to 1 when the pixel size exceeds the container', () => {
    const result = computeDropRect(200, 150, container, { width: 500, height: 400 })
    expect(result).toEqual({ x: 0, y: 0, width: 1, height: 1 })
  })

  it("offsets by the container's own position, not just the viewport origin", () => {
    const offsetContainer = { left: 50, top: 20, width: 400, height: 300 }
    const result = computeDropRect(150, 120, offsetContainer, { width: 100, height: 50 })
    expect(result).toEqual({ x: 0.125, y: 0.25, width: 0.25, height: 50 / 300 })
  })
})
```

- [ ] **Step 2: 執行測試確認失敗**

Run: `cd web && npx vitest run src/workbench/dropPosition.test.ts`
Expected: FAIL（`dropPosition.ts` 不存在）

- [ ] **Step 3: 實作 `computeDropRect`**

依上面的行為描述實作；平移夾回邊界用 `Math.min`/`Math.max`，邏輯跟既有 `workbench/stampDrag.ts` 的 `clamp` 風格一致（可以參考，但不用共用，兩邊職責不同）。

- [ ] **Step 4: 執行測試確認通過**

Run: `cd web && npx vitest run src/workbench/dropPosition.test.ts`
Expected: PASS（5 tests）

- [ ] **Step 5: Commit**

```bash
git add web/src/workbench/dropPosition.ts web/src/workbench/dropPosition.test.ts
git commit -m "Add pure helper to convert a drop point into a stamp's fractional rect"
```

---

## Task 2: 放大版單頁預覽 Sidebar

**Files:**
- Create: `web/src/components/PagePreviewPanel.tsx`
- Create: `web/src/components/pagePreviewPanel.css`
- Modify: `web/src/components/PageGrid.tsx`
- Modify: `web/src/components/Workbench.tsx`

**Interfaces:**
- Consumes: `workbench/pdfThumbnails.ts` 的 `renderPdfPageThumbnail`；既有 `StampOverlay` 元件；`core/types.ts` 的 `Page`/`Stamp`；`workbench/types.ts` 的 `WorkbenchFile`。
- Produces（供 Task 3–5 擴充）：
  ```ts
  interface PagePreviewPanelProps {
    page: Page | null
    file: WorkbenchFile | undefined
    stamps: Stamp[]
    onStampChange: (stampId: string, changes: Partial<Omit<Stamp, 'id'>>) => void
    onStampRemove: (stampId: string) => void
  }
  ```
  `PageGrid` 新增 prop `onPreviewPage: (pageId: string) => void`，在 `handleSelect` 的每一個分支（一般點擊、shift、ctrl/cmd）都呼叫一次，帶入這次點到的 `pageId`。
  `Workbench.tsx` 新增 `previewPageId: string | null` state 及其 setter，供 Task 3–5 使用。

本任務無自動測試（React 元件，依現有慣例）——用手動瀏覽器驗證確認行為。

- [ ] **Step 1: `PageGrid.tsx` 新增 `onPreviewPage` prop**

在 `PageGridProps` 加入 `onPreviewPage: (pageId: string) => void`；在 `handleSelect(pageId, event)` 函式最前面（三個分支共用的位置）呼叫 `onPreviewPage(pageId)`，確保任何一種點擊都會設定預覽頁，但拖曳排序（`handleDragEnd`／`onMove`）完全不呼叫它。

- [ ] **Step 2: 建立 `pagePreviewPanel.css`**

比照 `workbench.css`/`assistantPanel.css` 的 design-token 用法（`var(--surface)`、`var(--border)`、`var(--radius-md)`、`var(--shadow-sm)` 等）。版面：固定寬度（例如 420px）的直欄，內含一個空狀態區塊與一個預覽區塊（給 Step 3 的 JSX 掛 class）。

- [ ] **Step 3: 建立 `PagePreviewPanel.tsx`**

依上面的 `PagePreviewPanelProps` 寫元件：
- `page === null` 時只顯示空狀態提示（例如「點一頁來放大檢視」），不渲染工具列圖示、也不掛任何 `onDrop` 處理——Task 3–5 加的拖放工具列與 drop 容器都放在 `page !== null` 的分支裡，天生不會在沒有預覽頁時被拖放到（對應 Review Focus 的「沒有頁面被選取時拖放」情境）。
- 否則重用 `PageThumbnail.tsx` 裡已經在用的邏輯渲染放大版本：PDF 用 `renderPdfPageThumbnail(file.id, file.bytes, page.sourcePageIndex, 420)`（寬度改成比 `PageThumbnail` 的 `THUMBNAIL_WIDTH = 160` 大很多的放大寬度，例如 420）；image 檔用 `URL.createObjectURL`；旋轉用 `style={{ transform: \`rotate(${page.rotation}deg)\` }}`。
- 用一個 `ref`（`useRef<HTMLDivElement>`）包住圖片，當作 `stamps.map` 渲染的每個 `<StampOverlay containerRef={ref} ... />` 的容器——跟 `PageThumbnail.tsx` 現有模式一致，這樣這個放大版本裡也能直接拖拉調整已存在的簽名／之後的文字／畫筆疊加層。

- [ ] **Step 4: 把 `PagePreviewPanel` 接進 `Workbench.tsx`**

新增 `const [previewPageId, setPreviewPageId] = useState<string | null>(null)`；算出 `previewPage = workbench.state.pages.find(p => p.id === previewPageId) ?? null` 與對應的 `previewFile`（用 `page.sourceFileId` 查 `workbench.files`）；在 `<PageGrid>` 加 `onPreviewPage={setPreviewPageId}`；在 `<PageGrid>` 旁邊渲染 `<PagePreviewPanel page={previewPage} file={previewFile} stamps={previewPage ? workbench.state.stamps.filter(s => s.pageId === previewPage.id) : []} onStampChange={workbench.updateStampRect} onStampRemove={workbench.removeStampById} />`。

- [ ] **Step 5: 刪除頁面時清空 `previewPageId`**

在 `onDeleteSelected`（工具列「刪除所選」）與 `PageGrid` 的 `onDelete`（縮圖上的 ✕）這兩個現有的刪除處理函式裡，刪除前先檢查：若 `previewPageId` 在這次要刪除的 `pageIds` 裡，連帶 `setPreviewPageId(null)`。

- [ ] **Step 6: 手動瀏覽器驗證（playwright-cli）**

啟動 `npm run dev`，用 playwright-cli：
1. 上傳至少兩個檔案/多頁，點一頁縮圖 → 確認 sidebar 出現該頁放大版本。
2. 在小縮圖上拖曳一個既有簽名疊加層（若無，先用既有簽名流程放一個）→ 確認 sidebar 裡同一個疊加層位置同步更新；反過來在 sidebar 裡拖也要同步回小縮圖。
3. 拖曳縮圖重新排序 → 確認 sidebar 顯示的頁面**不**跟著變動。
4. 刪除目前被預覽的那一頁（含刪到剩 0 頁的情況）→ 確認 sidebar 回到空狀態、無例外。
5. 截圖存證。

- [ ] **Step 7: 跑測試與型別檢查**

Run: `cd web && npm test && npm run typecheck`
Expected: 全部 PASS，無型別錯誤。

- [ ] **Step 8: Commit**

```bash
git add web/src/components/PagePreviewPanel.tsx web/src/components/pagePreviewPanel.css web/src/components/PageGrid.tsx web/src/components/Workbench.tsx
git commit -m "Add an enlarged sidebar preview of the currently selected page"
```

---

## Task 3: 簽名改成拖放定位

**Files:**
- Modify: `web/src/workbench/useWorkbench.ts`
- Modify: `web/src/components/SignaturePanel.tsx`
- Modify: `web/src/components/PagePreviewPanel.tsx`
- Modify: `web/src/components/Workbench.tsx`

**Interfaces:**
- Consumes: Task 1 的 `computeDropRect`；Task 2 的 `PagePreviewPanelProps` 基礎介面。
- Produces：
  ```ts
  // useWorkbench.ts
  addStampToPage(pageId: string, imageBytes: Uint8Array, rect: { x: number; y: number; width: number; height: number }): void
  ```
  （取代原本寫死 `0.55/0.8/0.35/0.15` 的版本——Task 4、5 都會呼叫這個新簽名。）
  ```ts
  // PagePreviewPanel.tsx 新增 prop（FractionRect 從 Task 1 的 web/src/workbench/dropPosition.ts import）
  onSignatureDrop: (pageId: string, rect: FractionRect) => void
  ```
  ```ts
  // SignaturePanel.tsx：移除 pages / onAddToPage，改成
  interface SignaturePanelProps {
    pendingImage: Uint8Array | null
    onPendingImageChange: (imageBytes: Uint8Array | null) => void
    onComplete: (imageBytes: Uint8Array) => void
    onClose: () => void
  }
  ```

本任務無自動測試（hook／元件，依現有慣例）——用手動瀏覽器驗證確認行為。

- [ ] **Step 1: 修改 `useWorkbench.ts` 的 `addStampToPage`**

把函式簽名改成 `(pageId: string, imageBytes: Uint8Array, rect: { x: number; y: number; width: number; height: number })`，用傳入的 `rect` 取代原本寫死的四個數字，其餘（`createStampId()`、`applyReducer(s => addStamp(s, stamp))`）不變。

- [ ] **Step 2: 簡化 `SignaturePanel.tsx`**

拿掉 `pages` prop 與「點選要加入簽名的頁面」那個按鈕列表區塊（含 `handlePickPage`）；`PagePreviewPanelProps` 改成上面列的新介面；`handleDoneDraw`（手寫完成）與 `handleUpload`（上傳完成）在呼叫 `onPendingImageChange(bytes)` 之後，緊接著也呼叫 `onComplete(bytes)`。

- [ ] **Step 3: `PagePreviewPanel.tsx` 加入可拖曳的簽名圖示與 drop 處理**

在面板上方加一顆有 `draggable`、`onDragStart`（`event.dataTransfer.setData('text/plain', 'signature')`）的簽名圖示按鈕；預覽容器本身加 `onDragOver={e => e.preventDefault()}` 與 `onDrop`：讀出 `event.dataTransfer.getData('text/plain')`，若是 `'signature'`，用容器的 `getBoundingClientRect()`、`computeDropRect(event.clientX, event.clientY, rect, { width: 180, height: 70 })` 算出 `FractionRect`，呼叫 `onSignatureDrop(page.id, fractionRect)`。

- [ ] **Step 4: `Workbench.tsx` 加上簽名拖放的狀態機**

新增 `const [pendingSignatureDrop, setPendingSignatureDrop] = useState<{ pageId: string; rect: FractionRect } | null>(null)`。傳給 `PagePreviewPanel` 的 `onSignatureDrop`：
```ts
onSignatureDrop={(pageId, rect) => {
  if (pendingSignatureImage) {
    workbench.addStampToPage(pageId, pendingSignatureImage, rect)
  } else {
    setPendingSignatureDrop({ pageId, rect })
    setIsSignatureOpen(true)
  }
}}
```
`SignaturePanel` 的 `onComplete`：
```ts
onComplete={(imageBytes) => {
  if (pendingSignatureDrop) {
    workbench.addStampToPage(pendingSignatureDrop.pageId, imageBytes, pendingSignatureDrop.rect)
    setPendingSignatureDrop(null)
  }
}}
```
面板不自動關閉（維持 `isSignatureOpen` 不變，讓使用者可以接著再拖同一份簽名去蓋別處）；原本開啟面板的工具列按鈕（`isSignatureOpen`/`onToggleSignature`）維持不動，兩種開啟方式並存。

- [ ] **Step 5: 手動瀏覽器驗證**

1. 還沒畫過簽名時，把簽名圖示拖到預覽上放開 → `SignaturePanel` 自動開啟；手寫完按「完成」→ 確認簽名直接出現在剛剛放開的位置（不用再點頁碼按鈕，因為按鈕已經移除）。
2. 再把同一顆簽名圖示拖到別的位置（或切到別頁）放開 → 確認直接套用同一份簽名，不重開面板。
3. 用既有工具列的「簽名」按鈕手動開關面板 → 確認仍正常運作。
4. 截圖存證。

- [ ] **Step 6: 跑測試與型別檢查**

Run: `cd web && npm test && npm run typecheck`
Expected: 全部 PASS。

- [ ] **Step 7: Commit**

```bash
git add web/src/workbench/useWorkbench.ts web/src/components/SignaturePanel.tsx web/src/components/PagePreviewPanel.tsx web/src/components/Workbench.tsx
git commit -m "Place signatures by dragging onto the page preview instead of picking a page button"
```

---

## Task 4: 文字工具

**Files:**
- Create: `web/src/workbench/imageBytes.ts`
- Create: `web/src/workbench/imageBytes.test.ts`
- Modify: `web/src/components/SignaturePanel.tsx`
- Modify: `web/src/components/PagePreviewPanel.tsx`
- Modify: `web/src/components/Workbench.tsx`

**Interfaces:**
- Consumes: Task 1 `computeDropRect`；Task 3 的新版 `addStampToPage(pageId, imageBytes, rect)`。
- Produces：
  ```ts
  // imageBytes.ts
  export function dataUrlToBytes(dataUrl: string): Uint8Array
  ```
  ```ts
  // PagePreviewPanel.tsx 新增 prop
  onTextDrop: (pageId: string, imageBytes: Uint8Array, rect: FractionRect) => void
  ```

`dataUrlToBytes` 是純函式，有單元測試；文字的 canvas 繪製/量測與拖放互動依現有慣例用手動瀏覽器驗證。

- [ ] **Step 1: 寫失敗的測試（抽出共用的 `dataUrlToBytes`）**

```ts
import { describe, expect, it } from 'vitest'
import { dataUrlToBytes } from './imageBytes'

describe('dataUrlToBytes', () => {
  it('decodes the base64 payload of a data URL into bytes', () => {
    // "AB" base64-encodes to "QUI="
    const result = dataUrlToBytes('data:text/plain;base64,QUI=')
    expect(Array.from(result)).toEqual([65, 66])
  })
})
```

- [ ] **Step 2: 執行測試確認失敗**

Run: `cd web && npx vitest run src/workbench/imageBytes.test.ts`
Expected: FAIL（`imageBytes.ts` 不存在）

- [ ] **Step 3: 建立 `imageBytes.ts`，把 `SignaturePanel.tsx` 裡原本的 `dataUrlToBytes` 搬過去**

直接搬移現有實作（`atob` + 逐字元轉 byte），`SignaturePanel.tsx` 改成從 `../workbench/imageBytes` import，刪除原本的本地定義（孤兒清理）。

- [ ] **Step 4: 執行測試確認通過**

Run: `cd web && npx vitest run src/workbench/imageBytes.test.ts`
Expected: PASS

- [ ] **Step 5: `PagePreviewPanel.tsx` 加入文字工具**

- 工具列加一顆可拖曳的「T」圖示（同 Task 3 的 `draggable`/`onDragStart` 模式，`dataTransfer` 設為 `'text'`）。
- 預覽容器的 `onDrop` 多判斷一個分支：`'text'` 時，不立刻呼叫任何東西，而是把這次放開的 client 座標存進元件內的 local state（例如 `pendingTextDrop: { clientX: number; clientY: number } | null`），顯示一個絕對定位在該座標的 inline 小表單：`<input type="text">`（文字內容）、`<select>`（字體大小，選項 12/16/20/28/36/48，預設 20）、`<input type="color">`（預設 `#000000`）、「完成」「取消」兩顆按鈕。
- 「取消」：清空 `pendingTextDrop`。
- 「完成」：若文字內容（trim 後）為空，不動作（對應 Review Focus 的空字串情況）；否則用一個隱藏的 `<canvas>`：`ctx.font = \`${size}px sans-serif\``，`ctx.fillStyle = color`，`const metrics = ctx.measureText(text)`，canvas 寬設 `Math.ceil(metrics.width) + 8`、高設 `Math.ceil(size * 1.4)`，`ctx.fillText(text, 4, size)`，`canvas.toDataURL('image/png')` 轉 `dataUrlToBytes`；用 `computeDropRect(pendingTextDrop.clientX, pendingTextDrop.clientY, containerRect, { width: canvas.width, height: canvas.height })` 算出 `FractionRect`；呼叫 `onTextDrop(page.id, imageBytes, fractionRect)`；清空 `pendingTextDrop`。
- 任何一個工具（文字表單開著、或 Task 5 的畫筆模式）啟動時，若已經有另一個待處理狀態（`pendingTextDrop` 或畫筆模式）在進行中，新的拖放直接取代舊的（設定新 state 前先清掉舊的），對應 Review Focus 的「操作互相干擾」。

- [ ] **Step 6: `Workbench.tsx` 接上 `onTextDrop`**

```ts
onTextDrop={(pageId, imageBytes, rect) => workbench.addStampToPage(pageId, imageBytes, rect)}
```

- [ ] **Step 7: 手動瀏覽器驗證**

1. 把「T」拖到預覽上放開 → 確認在放開位置出現輸入表單。
2. 留空直接按完成 → 確認沒有產生任何疊加層。
3. 輸入文字、選字體大小/顏色、按完成 → 確認該頁出現對應文字的疊加層，且可以像其他疊加層一樣再拖曳/調整大小/刪除。
4. 文字表單開著時，改拖「簽名」或「✏」到別處放開 → 確認原本的文字表單乾淨地被取代，不會兩個 UI 同時出現。
5. 截圖存證。

- [ ] **Step 8: 跑測試與型別檢查**

Run: `cd web && npm test && npm run typecheck`
Expected: 全部 PASS。

- [ ] **Step 9: Commit**

```bash
git add web/src/workbench/imageBytes.ts web/src/workbench/imageBytes.test.ts web/src/components/SignaturePanel.tsx web/src/components/PagePreviewPanel.tsx web/src/components/Workbench.tsx
git commit -m "Add a draggable text tool that stamps rasterized text onto the page"
```

---

## Task 5: 畫筆工具

**Files:**
- Modify: `web/src/components/PagePreviewPanel.tsx`
- Modify: `web/src/components/Workbench.tsx`

**Interfaces:**
- Consumes: Task 4 的 `dataUrlToBytes`；Task 3 的 `addStampToPage(pageId, imageBytes, rect)`；既有依賴 `signature_pad`。
- Produces：
  ```ts
  // PagePreviewPanel.tsx 新增 prop
  onBrushDrop: (pageId: string, imageBytes: Uint8Array) => void
  ```

本任務無自動測試（canvas/signature_pad 互動，依現有慣例）——用手動瀏覽器驗證確認行為。

- [ ] **Step 1: `PagePreviewPanel.tsx` 加入畫筆工具**

- 工具列加一顆可拖曳的「✏」圖示（`dataTransfer` 設為 `'brush'`）。
- `onDrop` 多判斷 `'brush'` 分支：放開位置本身不重要（畫筆是連續手繪，不是單點放置——對應 design doc 的決定），直接把 local state `isBrushMode` 設成 `true`（若有其他待處理狀態如 `pendingTextDrop`，先清掉）。
- `isBrushMode` 為 `true` 時，在預覽圖片上方蓋一層跟容器等寬高的 `<canvas>`，用 `new SignaturePad(canvas)`（跟 `SignaturePanel.tsx` 的「手寫」分頁同一個套件，`useEffect` 掛載/卸載方式可參考該檔案現有寫法），canvas 上方浮現「清除」「完成」「取消」三顆按鈕。
- 「清除」：呼叫 `pad.clear()`。
- 「取消」：`isBrushMode` 設回 `false`，不呼叫任何 callback。
- 「完成」：若 `pad.isEmpty()`，等同取消（不產生空白疊加層）；否則 `pad.toDataURL('image/png')` 轉 `dataUrlToBytes`，呼叫 `onBrushDrop(page.id, imageBytes)`，`isBrushMode` 設回 `false`。

- [ ] **Step 2: `Workbench.tsx` 接上 `onBrushDrop`**

```ts
onBrushDrop={(pageId, imageBytes) =>
  workbench.addStampToPage(pageId, imageBytes, { x: 0, y: 0, width: 1, height: 1 })
}
```

- [ ] **Step 3: 手動瀏覽器驗證**

1. 把「✏」拖到預覽上放開 → 確認進入畫筆模式，整張預覽上方可以手繪線條。
2. 畫幾筆、按「清除」 → 確認畫布清空、仍在畫筆模式。
3. 畫幾筆、按「完成」 → 確認該頁出現一個蓋滿整頁、只有筆跡處不透明的疊加層；在小縮圖與放大預覽兩邊都看得到且同步。
4. 不畫任何東西直接按「完成」→ 確認沒有產生空白疊加層。
5. 進入畫筆模式後按「取消」→ 確認沒有產生任何疊加層，且乾淨退出畫筆模式。
6. 截圖存證。

- [ ] **Step 4: 跑測試與型別檢查**

Run: `cd web && npm test && npm run typecheck`
Expected: 全部 PASS。

- [ ] **Step 5: Commit**

```bash
git add web/src/components/PagePreviewPanel.tsx web/src/components/Workbench.tsx
git commit -m "Add a draggable brush tool for freehand annotations on a page"
```

---

## Task 6: 整合驗證

**Files:** 無新增/修改（純驗證任務；若驗證中發現小問題才回頭補 commit）。

- [ ] **Step 1: 全流程手動瀏覽器驗證**

啟動 `npm run dev`，用 playwright-cli 在同一個 session 裡：
1. 選一頁，依序拖放簽名、文字、畫筆三種工具到同一頁 → 確認三個疊加層互不干擾，各自可獨立拖曳/調整/刪除。
2. 確認小縮圖格（`PageThumbnail`）上的既有拖曳排序、旋轉、刪除、分隔線功能都不受影響。
3. 切換淺色/深色模式（`emulateMedia`）→ 確認新面板與工具列的樣式在兩種模式下都正常（沿用 design token，理論上自動適配，實機確認一次）。
4. 匯出（既有「匯出」按鈕）→ 確認新增的三種疊加層都正確出現在匯出的 PDF 裡（文字可讀、畫筆筆跡位置正確、簽名位置正確）。
5. 截圖存證。

- [ ] **Step 2: 全套檢查**

Run: `cd web && npm run lint && npm test && npm run typecheck`
Expected: 全部 PASS，無 lint 錯誤。

- [ ] **Step 3: 若驗證發現問題，修正後補 commit；否則本任務不需要 commit。**
