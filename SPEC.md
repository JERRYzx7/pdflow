# PDFlow 規格書

一站式文件處理工作台，對標 iLovePDF，但所有功能在同一個工作台完成，並支援 AI 助理。

## 產品概念

- 使用者一次上傳多種文件（PDF、DOCX、PPTX、XLSX、JPG、PNG），系統把所有檔案拆成「頁面」，以縮圖攤在同一個工作台。
- 使用者可以拖拉排序、跨檔混排、刪除、旋轉、插入分隔線，最後一次匯出：合併成一份 PDF、拆成多份 ZIP、或轉成其他格式。
- 所有編輯只修改一份「操作清單（Operation List）」，匯出時才真正產生檔案。手動操作和 AI 操作改的是同一份清單，支援 undo / redo。

## 兩種版本，同一套程式碼

- 網頁版：前端部署到 GitHub Pages。PDF 的取頁、合併、拆分、旋轉、圖片轉 PDF、簽名疊圖等操作都在瀏覽器完成（pdf-lib），這些檔案不上傳任何伺服器。Office → PDF、PDF → Word 這兩個前端做不到的轉檔，網頁版會呼叫另外部署的雲端轉檔服務（例如 Render.com）；只有送去轉檔的那個檔案會上傳到這個服務，其餘操作維持純前端、不上傳。
- 桌面版（Windows）：雙擊 PDFlow.exe 啟動。內含 FastAPI 後端（只聽 127.0.0.1，隨機可用 port），用 pywebview 開原生視窗顯示同一套前端。用 PyInstaller 打包，發佈到 GitHub Releases。桌面版的轉檔在本機執行，不需要網路、也不經過雲端服務。
- 網頁版與桌面版共用同一套 FastAPI 程式碼（`backend/`），差別只是部署位置與對外開放範圍：桌面版綁定 127.0.0.1（僅本機存取），雲端版對外公開但設定 CORS 僅允許網頁版網域呼叫。
- 前端啟動時呼叫 `GET /api/capabilities` 偵測可用的轉檔後端（桌面版打 localhost，網頁版打雲端服務網址）。回傳內容至少包含 `mode`（`"desktop"` 或 `"cloud"`，用這個欄位判斷要不要在轉檔前跳確認視窗，不要用網址判斷）、以及每個轉檔能力的實際可用狀態（是否偵測到 LibreOffice、是否有 pdf2docx）。前端一律依 capabilities 的實際回傳結果決定功能是否可用，不寫死「桌面版全部可用」；桌面版沒裝 LibreOffice 時，Office → PDF 一樣要停用並提示安裝。
- 網頁版（`mode: "cloud"`）每次轉檔前都要顯示「這個檔案會上傳到轉檔服務」的確認視窗，使用者確認才送出；桌面版（`mode: "desktop"`）本機處理不需要這個確認。
- 功能停用時的提示文字要說明實際原因（例如「轉檔服務目前休眠中」「尚未設定轉檔服務」「未安裝 LibreOffice」），不要用「桌面版限定」這種跟模式綁死的字眼。
- 原則：PDF 的取頁、合併、拆分、旋轉、圖片轉 PDF、簽名疊圖，兩個版本都在前端用 pdf-lib 做，只維護一套引擎。後端（本機或雲端）只負責前端做不到的轉檔：Office → PDF（LibreOffice headless）、PDF → Word（pdf2docx）。

## AI 助理（BYOK）

- 使用者在設定輸入自己的 API Key（先支援 OpenAI 與 Anthropic），Key 只存在 JS 記憶體（React state），不寫入 localStorage、sessionStorage、cookie，不送到我們的後端，不出現在任何 log。重新整理頁面就要重新輸入。
- 由瀏覽器直接呼叫 LLM API（OpenAI SDK 的 `dangerouslyAllowBrowser`、Anthropic 的 `anthropic-dangerous-direct-browser-access` header），兩個版本行為一致。
- AI 只能透過 tool calling 修改操作清單，不能直接碰檔案。工具：`get_pages`、`move_pages`、`delete_pages`、`rotate_pages`、`set_splits`、`set_output`、`add_signature`。
- 傳給 LLM 的只有頁面摘要（頁面 id、來源檔名、頁碼、方向、前 200 字文字），不傳原始檔。
- AI 的結果先套到「預覽狀態」，工作台標示變更並列出 AI 做了哪些操作，使用者按確認才寫入；可一鍵復原。

## Radial menu 快速轉檔

- 在檔案卡片或頁面縮圖上「按住右鍵」約 250ms（觸控裝置為長按），以游標為圓心出現圓盤選單。圓盤只放「目標檔案類型」，共四個扇區：
  - **PDF**：轉成 PDF 下載
  - **Word**：轉成 .docx 下載（需要後端）
  - **PNG**：每一頁輸出成一張圖片，多頁時打包成 ZIP
  - **JPG**：每一頁輸出成一張圖片，多頁時打包成 ZIP
- 作用對象：
  - 在已選取的頁面上按 → 轉換所有選取頁面。
  - 在未選取的頁面上按 → 只轉換該頁。
  - 在檔案卡片上按 → 轉換整個檔案。
- 按住不放，拖到某個扇區再放開，就執行轉換並下載。拖到中心區域或按 Esc 則取消。
- 合併、拆分不放在圓盤上，維持在工作台用拖拉、分隔線與工具列的「合併／拆分」切換完成。
- 快速點右鍵（未達按住時間）時，顯示一般的右鍵選單，內容是同樣的選項，作為可及性與鍵盤操作的替代方式。
- Word 扇區是否可用一律依 `capabilities` 的結果決定：不可用時扇區顯示為灰色，並標註實際原因（例如「轉檔服務目前休眠中」「未安裝 LibreOffice」），不用「桌面版限定」這種固定字眼；放開時不執行。在網頁版（`mode: "cloud"`）點下 Word 扇區，放開後會先跳出「這個檔案會上傳到轉檔服務」的確認視窗，確認才送出轉檔。
- 動畫要流暢（transform / opacity），扇區有 hover 高亮，圓盤不能超出視窗邊界。

## 線上簽名（視覺簽名）

- 使用者用滑鼠手寫簽名（signature_pad）或上傳簽名圖片，拖到頁面上調整位置與大小，匯出時疊到 PDF 上。操作清單新增 stamp 類型。不做憑證式數位簽章。

## 技術

- 前端：React + TypeScript + Vite，PDF.js（縮圖）、pdf-lib（PDF 處理）、dnd-kit（拖拉）、JSZip（打包）、Vitest（測試）。
- 後端：Python 3.12 + FastAPI，pdf2docx，LibreOffice（偵測系統安裝），pytest。
- 桌面：pywebview + PyInstaller（one-folder 模式）。
- 雲端轉檔服務（網頁版用）：與桌面版共用同一套 `backend/` FastAPI 程式碼，額外部署一份到公開可連線的平台（例如 Render.com），只開放 `/api/capabilities`、`/api/convert/office-to-pdf`、`/api/convert/pdf-to-docx`，並設定 CORS 僅允許網頁版網域呼叫。
- CI：GitHub Actions — push 到 main 時建置網頁版並部署到 GitHub Pages；打 tag `v*` 時在 windows-latest 打包桌面版並上傳到 GitHub Releases。`backend/` 的雲端轉檔服務另外設定部署（例如 Render.com 的 GitHub 自動部署，或另一支 workflow），細節在 Phase 1 計畫中決定。

## Repo 結構（可調整，但要說明理由）

```
pdflow/
├─ web/                 React 前端（兩個版本共用）
│  └─ src/core/         操作清單型別、pdf-lib 匯出引擎、AI 工具定義（純 TS，可單元測試）
├─ backend/             FastAPI：/api/capabilities、/api/convert/office-to-pdf、/api/convert/pdf-to-docx；桌面模式下也提供 web 的靜態檔
├─ desktop/             pywebview 啟動程式、PyInstaller spec
├─ .github/workflows/   deploy-pages.yml、release-desktop.yml
├─ SPEC.md
└─ CLAUDE.md
```

`backend/` 會用在兩個地方：桌面版內嵌（綁定 127.0.0.1）與獨立部署的雲端轉檔服務（網頁版呼叫，公開可連線但限制 CORS）。

## 不做

使用者帳號、資料庫、雲端儲存、憑證式數位簽章。
