# 頁面放大預覽 Sidebar + 文字／畫筆工具

## 意圖與動機

使用者目前要在縮圖格（約 160px 寬）上直接拖曳簽名疊加層（`StampOverlay`）來擺放位置，縮圖太小導致瞄不準。另外，使用者常需要在頁面上填入像日期這種短文字，目前完全沒有對應工具（`Stamp` 只支援圖片）。

目標：在工作台左側加一個常駐 sidebar，放大顯示目前選取的那一頁；sidebar 上方有一排工具（文字 T、畫筆、簽名），可以直接拖曳到放大預覽上的目標位置來放置，取代現有「點縮圖上的小疊加層瞄準」和「簽名面板裡點頁碼按鈕」的流程。

## 目標 / 非目標 / Anti-goals

**目標**
- 放大版單頁預覽，讓簽名／文字／畫筆都能精準拖放定位。
- 新增文字工具：輸入一行文字、選字體大小／顏色，拖到想要的位置。
- 新增畫筆工具：在放大預覽上手繪線條，結果固定成那一頁的疊加層。
- 簽名的擺放方式從「點頁碼按鈕放到預設位置」改成「拖到放大預覽上你要的位置」。

**非目標**
- 不做多行文字／對齊方式／文字方塊自動換行（使用者已確認「可能1就好」：單行、選字體大小顏色即可）。
- 不做向量文字（pdf-lib `drawText`）——文字跟畫筆一樣全部轉成點陣圖疊加層，沿用現有 `Stamp`／匯出引擎，`core/` 不變動。
- 不改小縮圖格本身的大小或排版（放大預覽是新增的，不是取代現有格狀排列）。

## 限制

- `core/types.ts` 的 `Stamp`（圖片疊加層）與 `core/export.ts` 匯出引擎維持不動：文字與畫筆內容都在 UI 層先轉成 PNG bytes，再走現有 `addStamp`/`updateStamp` 管線。
- 既有的簽名「手寫／上傳」面板（`SignaturePanel.tsx`）保留，只改最後「放到哪一頁」的互動方式。

## 做法比較（已與使用者確認）

| | 做法 A：全部轉點陣圖 | 做法 B：文字用向量字 |
|---|---|---|
| `core/` 改動 | 無 | 需新增 Stamp 種類、匯出分支 |
| 文字清晰度 | 螢幕／一般列印夠用；大圖/精印會略糊 | 任何縮放都清晰 |
| 開發量 | 小 | 明顯較大 |

選定 **做法 A**。使用者的理由：文字主要用在像日期這種需要自己填的短字，實用取向，不需要印刷級銳利度。

## 設計

### 1. Sidebar：放大版單頁預覽

- 新元件 `PagePreviewPanel`，固定在 `Workbench` 左側（`Header` 下方、`Toolbar`/`PageGrid` 左邊），常駐顯示，不是彈窗。
- 顯示「目前預覽頁」：`Workbench` 新增 `previewPageId` state。`PageGrid` 的點擊處理（`handleSelect`）在**每一次點擊**（含一般點擊、shift、ctrl/cmd）都額外呼叫一次 `onPreviewPage(pageId)`，把這次點到的頁設為預覽頁——不管這次點擊是否改變多選集合。
- 拖曳排序（`DndContext`/`onDragEnd`）**不**觸發 `onPreviewPage`，本來拖曳跟點擊就是 dnd-kit 分開的事件路徑，天然滿足「拖曳不算」。
- 沒有任何頁面被點選過（`previewPageId === null`）時，sidebar 顯示空狀態提示（例如「點一頁來放大檢視」）。**我的決定**：目前預覽頁被刪除時（工具列刪除、縮圖上的 ✕、檔案移除等任何刪除路徑），一併把 `previewPageId` 清回 `null`，回到空狀態，避免指向不存在的頁面。
- 預覽畫面重用現有縮圖渲染（`renderPdfPageThumbnail`／image object URL），只是容器寬度大很多（例如 420px，比照 sidebar 寬度，而不是縮圖格的 160px）；該頁現有的 `stamps` 也渲染在這個放大容器裡的 `StampOverlay`，和縮圖格裡那份是**同一份資料**（`stamp.x/y/width/height` 是 0–1 的比例，兩邊各自以自己容器寬高換算，天然同步）。
- 小縮圖格維持現狀：一樣可以直接拖曳裡面已存在的疊加層做小幅調整，兩邊都能動、改的是同一份 state，不互斥。

### 2. 工具列：T／畫筆／簽名，拖放到預覽上

- `PagePreviewPanel` 上方放一排工具按鈕：`T`（文字）、`✏`（畫筆）、沿用現有簽名圖示。
- 三顆都用原生 HTML5 drag-and-drop（`draggable`、`onDragStart` 設 `dataTransfer`）；放大預覽容器接 `onDragOver`/`onDrop`，用 `event.clientX/Y` 相對容器算出放下位置的 0–1 比例座標，作為新疊加層的 `x`/`y`（`width`/`height` 給合理預設值，之後跟現有疊加層一樣可再拖曳調整大小）。

**簽名**：拖「簽名」圖示到預覽上放開 → 如果還沒有 `pendingSignatureImage`（還沒手寫/上傳過簽名），自動開啟既有的 `SignaturePanel` 讓使用者先畫/上傳；畫完/上傳完的簽名直接以剛剛放開的座標當作新疊加層位置（取代現有「點頁碼按鈕 → 固定預設位置」那段）。已經有 `pendingSignatureImage` 時，直接在放開的位置新增疊加層。`SignaturePanel` 裡原本「點選要加入簽名的頁面」按鈕列表移除（放置動作改成拖放）。

**狀態機細節（我的決定）**：`Workbench` 新增 `pendingSignatureDrop: {pageId, x, y} | null`。拖「簽名」圖示放開時：若 `pendingSignatureImage` 已存在，直接 `addStampToPage` 並結束；若不存在，記下這次的 `{pageId, x, y}` 到 `pendingSignatureDrop` 並開啟 `SignaturePanel`。`SignaturePanel` 完成手寫/上傳（呼叫 `onPendingImageChange`）後，`Workbench` 若發現 `pendingSignatureDrop` 不是 null，立刻用它 `addStampToPage` 一次並清空 `pendingSignatureDrop`——但**不清空** `pendingSignatureImage`、**不自動關閉面板**，讓使用者可以接著再拖「簽名」圖示把同一份簽名放到其他頁／其他位置（這就是移除頁碼按鈕列表後，重複使用同一份簽名的方式）；面板由使用者自己按 ✕ 關閉。

**文字**：拖「T」圖示放開 → 在放開的位置顯示一個小型inline輸入（文字內容、字體大小、顏色——沿用瀏覽器原生 `<input type="color">` 和一個數字/下拉的字體大小選單），按「完成」後用一個隱藏的 `<canvas>` 把文字畫成透明背景 PNG（canvas 尺寸按字體大小與文字寬度抓一個夠用的框，用 `ctx.measureText` 量出寬度），轉成 `Uint8Array`，和簽名一樣呼叫 `addStampToPage`（之後保留，可再拖曳調整位置／大小、也可以直接刪除，和其他疊加層一致）。

**畫筆**：拖「✏」圖示放開 → 進入「畫筆模式」：預覽容器上方蓋一層跟容器等寬高的透明 `<canvas>`，可直接用滑鼠/觸控畫線（沿用現有簽名手寫分頁已經在用的 `signature_pad` 套件，一樣的手感），上方浮現「清除／完成／取消」。按完成後把 canvas 轉 PNG，當作**整頁大小**的疊加層加入（`x=0, y=0, width=1, height=1`，透明背景，只有畫到的地方有筆跡），放開的拖放位置本身不影響結果（畫筆是連續手繪，不是單點放置，放開只是進入畫筆模式的觸發動作）。

### 3. 資料流

- `useWorkbench.addStampToPage` 簽名改成接受明確的 `x`/`y`（取代寫死的 `0.55/0.8`），呼叫端（簽名拖放、文字拖放）各自帶入拖放算出的座標；畫筆固定傳 `{x:0, y:0, width:1, height:1}`。
- 其餘（`updateStampRect`、`removeStampById`、匯出）完全不變。

## 留給實作者的細節

- 工具列三顆按鈕的圖示/樣式比照現有 `radialMenu.css`／設計 token 風格（`var(--color-primary)` 等），不用另外設計一套視覺語言。
- 文字疊加層的預設 `width/height`：用 `ctx.measureText` 量出的像素寬高，換算成容器比例；字體大小的可選範圍給幾個常見選項即可（例如 12–48px 之間取 5 檔或 `<input type="number">`）。
- 畫筆疊加層固定整頁大小覆蓋，不需要額外計算裁切範圍（先求正確、能用，不必裁到最小外接框）。
- `PagePreviewPanel` 空狀態（沒有任何頁被選過）的文案與版面自行決定。
- 既有 `Toolbar` 上的「簽名」切換按鈕保留，跟新的拖放觸發方式並存（切換按鈕讓使用者可以不靠拖放、直接開面板預先畫好簽名）。
