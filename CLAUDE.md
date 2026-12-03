# CLAUDE.md

PDFlow 專案的開發規則。完整產品規格見 [SPEC.md](./SPEC.md)；本檔案只處理「怎麼開發」，不重複規格內容。

## 專案結構

```
pdflow/
├─ web/                 React + TS + Vite 前端（網頁版／桌面版共用同一套）
│  └─ src/
│     ├─ core/          操作清單（Operation List）型別、pdf-lib 匯出引擎、ingest/export 純函式
│     │                 純 TypeScript，不依賴 React/DOM，可單獨單元測試
│     ├─ workbench/     連接 core 與 UI 的邏輯層：useWorkbench（狀態 + undo/redo）、
│     │                 useCapabilities、PDF 縮圖渲染、選取範圍／顏色／檔案格式判斷等純函式
│     ├─ api/           對後端 /api/capabilities 的 fetch 包裝（純函式，mock fetch 測試）
│     ├─ components/    UI 元件（工作台、縮圖、工具列、radial menu、簽名面板…）
│     └─ ai/            BYOK 的 LLM client 包裝（OpenAI / Anthropic 瀏覽器直連，Phase 4 加入）
├─ backend/             FastAPI（桌面版內嵌 + 網頁版用的雲端轉檔服務）
│  ├─ main.py           /api/capabilities、/api/convert/office-to-pdf、/api/convert/pdf-to-docx
│  └─ tests/            pytest
├─ desktop/             pywebview 啟動程式、PyInstaller spec
├─ .github/workflows/   deploy-pages.yml（push 到 main 建置網頁版部署到 GitHub Pages）、
│                       release-desktop.yml（打 tag v* 在 windows-latest 打包桌面版上傳到 GitHub Releases）
├─ SPEC.md
└─ CLAUDE.md
```

Phase 1（核心引擎）、Phase 2（工作台 UI）、Phase 3（Radial menu）、Phase 4（AI 助理）、Phase 5（桌面版後端＋簽名）、
Phase 6（網頁版／桌面版 CI/CD）已完成。雲端轉檔服務（`backend/` 部署到 Render.com 之類平台）尚未設定，
需要使用者自行連接外部帳號才能處理。結構有調整時請同步更新本檔案。

## 指令

### 前端 (`web/`)

```
cd web
npm run dev          # 本地開發伺服器
npm test             # vitest run，一次性跑完整測試
npm run test:watch   # vitest 監看模式
npm run typecheck    # tsc --noEmit
npm run lint         # oxlint
npm run build        # 產出靜態檔（GitHub Pages 用）
```

### 後端 (`backend/`)

同一套 FastAPI 程式碼有兩個部署目標：桌面版內嵌（綁定 127.0.0.1，PyInstaller 打包）、網頁版用的雲端轉檔服務（公開部署，例如 Render.com，限制 CORS 只允許網頁版網域）。

```
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000   # 本地開發
pytest                                   # 跑測試
```

### 桌面打包 (`desktop/`)

```
cd desktop
python main.py                          # 開發時直接跑 pywebview 視窗
pyinstaller pdflow.spec --noconfirm      # one-folder 打包
```

## 程式風格

- **TypeScript**：strict mode；避免 `any`；React 用 functional components + hooks；元件 PascalCase、變數/函式 camelCase；檔案依功能命名，不依層級（如 `OperationList.ts` 而非 `types/index.ts`）。
- **`web/src/core`** 是整個系統的核心（操作清單、匯出引擎、AI 工具定義），必須保持純 TS、不碰 DOM/React，確保網頁版與桌面版共用同一套邏輯，也方便寫單元測試。
- **Python**：遵循 PEP 8；FastAPI route 的輸入輸出用 Pydantic model 定義；型別標註齊全。
- **一般原則**：最小改動，只做任務要求的事；不做要求之外的重構或抽象；清掉自己改動造成的孤兒程式碼（沒人用的 import/變數），既有 dead code 不要動。

## 測試規則（每階段都要遵守）

1. 每個開發階段（phase）結束前，先跑對應的測試：
   - 動到 `web/`：`cd web && npm test`
   - 動到 `backend/`：`cd backend && pytest`
   - 兩邊都動到：兩個都要跑。
2. 測試全綠才能 commit。不可用 `--no-verify` 跳過 pre-commit hook、不可刪測試或放寬斷言來讓測試「通過」。
3. 新增功能或修 bug，先寫會失敗的測試，再寫程式讓它過（TDD）。
4. commit 前執行 `npm run typecheck`（前端有改動時）；型別錯誤視同測試失敗，不可忽略。

## 不做的事

帳號系統、資料庫、雲端儲存、憑證式數位簽章——這些不在本專案範圍內，若看到相關需求請先跟使用者確認而不要自行加上。
