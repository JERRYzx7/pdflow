# Preview Sidebar Toggle/Resize + Click-Based Tool Placement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the page preview sidebar collapsible and resizable like VSCode's Explorer, and replace native drag-and-drop tool placement (text/brush/signature) with click-to-create + drag-to-reposition.

**Architecture:** `Workbench.tsx` gains `isPreviewOpen`/`previewWidth` state and conditionally renders `PagePreviewPanel` with an inline width; `PagePreviewPanel` gains a pointer-drag resize handle (mirroring `StampOverlay`'s existing drag pattern) and per-tool `onClick` handlers that replace its `draggable`/`onDragStart`/`onDrop` machinery one tool at a time, ending with its removal once the last tool (signature) no longer needs it. `SignaturePanel` and `Workbench.tsx`'s signature wiring move from "place wherever the drag-drop landed" to "place on the currently-previewed page, with a button to repeat on another page."

**Tech Stack:** React + TypeScript, existing `signature_pad`/canvas/pdf.js pipeline, no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-15-preview-sidebar-toggle-resize-design.md`

## Global Constraints

- `core/` is never touched.
- `npm test` and `npm run typecheck` (in `web/`) must be green before every commit; no `--no-verify`.
- This codebase's established convention: pure functions in `workbench/*.ts` get TDD unit tests; React/DOM changes in `components/*.tsx` (including every file this plan touches: `Toolbar.tsx`, `Workbench.tsx`, `PagePreviewPanel.tsx`, `SignaturePanel.tsx`) have no automated tests today and are verified manually via `playwright-cli`, to the same rigor as an automated test — exact commands and expected results are given in each task.
- Traditional Chinese UI copy; reuse existing design tokens (`var(--border)`, `var(--color-primary)`, etc.) — no new ad hoc colors.
- Minimal changes — no unrelated refactors.
- No localStorage or other persistence of `isPreviewOpen`/`previewWidth` — both reset on reload.

## Review Focus

- Dragging the resize handle past the `[280, 700]` bounds must clamp, not grow unbounded or go negative — exercised in Task 1.
- Collapsing the sidebar (预览 toggle) while a tool is mid-flight (brush canvas open) must not leave stray state or throw when reopened on a different page — exercised in Task 1.
- Opening the Toolbar's 簽名 panel with no page currently previewed, then completing a signature, must not place a stamp anywhere or crash — it must stay pending — exercised in Task 4.
- Switching the previewed page while a signature is pending must update the "蓋到目前頁面" button's enabled state to match the new page, not the one open when the panel was opened — exercised in Task 4.
- Resizing the sidebar down to its 280px minimum and then using the text tool must keep the inline form fully inside the panel, not overflowing or clipped — exercised in Task 3.

---

## Task 1: Sidebar toggle + resize

**Files:**
- Modify: `web/src/components/Toolbar.tsx`
- Modify: `web/src/components/Workbench.tsx`
- Modify: `web/src/components/PagePreviewPanel.tsx`
- Modify: `web/src/components/pagePreviewPanel.css`

**Interfaces:**
- Consumes: nothing from later tasks.
- Produces: `PagePreviewPanel` takes two new props, `width: number` and
  `onResize: (width: number) => void`, which Tasks 2–4 do not change.
  `Workbench.tsx` gains `isPreviewOpen`/`previewWidth` state, which later
  tasks don't touch.

- [ ] **Step 1: Add the Toolbar toggle button**

In `web/src/components/Toolbar.tsx`, add `isPreviewOpen: boolean` and
`onTogglePreview: () => void` to `ToolbarProps`, and a new button in the
`toolbar__group--end` group, next to 簽名, matching the existing
`isSignatureOpen`/`onToggleSignature` button's shape exactly (same
`className={isPreviewOpen ? 'is-active' : ''}`, `onClick={onTogglePreview}`).
Label it "預覽". Add `disabled={!canExport}` (reuses the existing
`canExport` prop already passed in — it's `true` iff there's at least one
page, which is exactly the condition needed here too).

- [ ] **Step 2: Wire the toggle in Workbench**

In `web/src/components/Workbench.tsx`, add `const [isPreviewOpen,
setIsPreviewOpen] = useState(true)` and `const [previewWidth,
setPreviewWidth] = useState(420)`. Pass `isPreviewOpen` and
`onTogglePreview={() => setIsPreviewOpen((open) => !open)}` to `<Toolbar>`.
Wrap the existing `<PagePreviewPanel ...>` element: render it only when
`isPreviewOpen` is true (e.g. `{isPreviewOpen && <PagePreviewPanel ...>}`).
Pass the new `width={previewWidth}` prop and `onResize={(next) =>
setPreviewWidth(Math.min(Math.max(next, 280), 700))}` — the clamp lives
here, so `PagePreviewPanel`'s own resize-handle logic (Step 4) stays a
plain, unclamped delta tracker.

- [ ] **Step 3: Verify toggle manually**

Run: `cd web && npm run dev` (leave running), then with `playwright-cli`:
open the app, upload a test PDF/image, confirm the preview panel is
visible by default, click "預覽" in the toolbar, confirm the panel
disappears and the page grid expands to fill the row, click "預覽" again,
confirm the panel reappears showing the previously-selected page. Check
`playwright-cli console` for errors (expect none).
Expected: panel visibility toggles; page grid fills the freed space when
collapsed; no console errors.

- [ ] **Step 4: Add the resize handle**

In `web/src/components/PagePreviewPanel.tsx`, add a `width: number` prop
and `onResize: (width: number) => void` prop to `PagePreviewPanelProps`.
Replace the outer `<div className="page-preview-panel">`'s implicit CSS
width with `style={{ flexBasis: width, width }}`. Add a
`dragRef = useRef<{ startX: number; current: number } | null>(null)` and a
`<div className="page-preview-panel__resize-handle" onPointerDown={...}
onPointerMove={...} onPointerUp={...} />` as the last child of the outer
div, mirroring `StampOverlay.beginDrag`/`handleMove`/`endDrag`'s pattern
exactly (same `setPointerCapture`/`try{}catch{}` shape): `onPointerDown`
calls `event.stopPropagation()`, records `{ startX: event.clientX, current:
width }` into `dragRef.current`, and captures the pointer; `onPointerMove`
reads `dragRef.current`, computes `next = current + (event.clientX -
startX)`, calls `onResize(next)` unclamped (the parent's `onResize` from
Task 1 Step 2 does the `[280, 700]` clamping), and updates
`dragRef.current = { startX: event.clientX, current: next }`;
`onPointerUp` clears `dragRef.current` and releases the pointer.

In `web/src/components/pagePreviewPanel.css`: add `position: relative;` to
`.page-preview-panel` (it has none today). Add `.page-preview-panel__resize-handle`:
absolutely positioned on the right edge (`position: absolute; top: 0;
right: -4px; width: 8px; height: 100%; cursor: col-resize; z-index: 5;`),
transparent background with a `background: var(--color-primary)` on
`:hover` for a visible affordance.

- [ ] **Step 5: Verify resize manually**

With the dev server running and a page uploaded, use `playwright-cli` to
`mousemove` to the resize handle's position, `mousedown`, `mousemove` far
to the right (e.g. +400px), `mouseup`; take a snapshot/screenshot and
`eval` the panel's `getBoundingClientRect().width` to confirm it grew and
is clamped at 700 (not 820). Repeat dragging far left; confirm it clamps
at 280. Then: open the toolbar's existing drag-based brush tool (still
present — Task 2 hasn't run yet), enter brush mode, click "預覽" to
collapse the panel, click it again to reopen, confirm no console error and
the panel shows a normal (non-brush-mode) preview.
Expected: width clamps to `[280, 700]`; collapsing/reopening mid-brush-mode
produces no console errors and resets cleanly (the existing `key={previewPage?.id
?? 'none'}` remount already covers this, since unmounting `PagePreviewPanel`
on collapse has the same effect as remounting it).

- [ ] **Step 6: Typecheck and commit**

Run: `cd web && npm run typecheck && npm test`
Expected: both pass (no existing test touches these files, so `npm test`'s
count is unchanged).

```bash
git add web/src/components/Toolbar.tsx web/src/components/Workbench.tsx web/src/components/PagePreviewPanel.tsx web/src/components/pagePreviewPanel.css
git commit -m "Add a toggle and drag-to-resize to the page preview sidebar"
```

---

## Task 2: Brush — click to activate

**Files:**
- Modify: `web/src/components/PagePreviewPanel.tsx`

**Interfaces:**
- Consumes: nothing new from Task 1.
- Produces: nothing later tasks depend on (Task 3/4 each convert their own
  tool independently).

- [ ] **Step 1: Replace the ✏ button's drag trigger with a click trigger**

In `web/src/components/PagePreviewPanel.tsx`, remove `draggable` and
`onDragStart={...}` from the ✏ button; change its `title` to "點一下在這頁手繪"
(or similar — match the existing tone). Add `onClick={handleBrushStart}`
where `handleBrushStart` is a new function: reads
`imageWrapRef.current?.getBoundingClientRect()`, and if present, calls
`setPendingTextDrop(null)` (same mutual-exclusion the old `'brush'` drop
branch did), `setBrushCanvasSize({ width: container.width, height:
container.height })`, and `setIsBrushMode(true)` — i.e. the exact body the
`'brush'` branch of `handleDrop` has today, extracted to its own function
and called directly rather than via a drop event.

Remove the now-dead `else if (tool === 'brush') { ... }` branch from
`handleDrop`.

- [ ] **Step 2: Verify manually**

With a page uploaded in the running dev server: click ✏, confirm the
brush canvas and 清除/取消/完成 controls appear immediately (no drag
needed); draw a stroke, click 完成, confirm a cropped stamp appears at the
drawn location (same crop-to-bounding-box behavior as before — unchanged
code path). Click ✏ again with nothing drawn, click 完成, confirm no stamp
is added (empty-pad no-op, unchanged). Confirm clicking ✏ while the text
form (T) is open closes the text form (mutual exclusion preserved).
Expected: brush mode activates on click; completion/no-op/mutual-exclusion
behavior unchanged from before this task.

- [ ] **Step 3: Typecheck, test, and commit**

Run: `cd web && npm run typecheck && npm test`
Expected: both pass.

```bash
git add web/src/components/PagePreviewPanel.tsx
git commit -m "Activate the brush tool with a click instead of a drag"
```

---

## Task 3: Text — click to activate, centered default position

**Files:**
- Modify: `web/src/components/PagePreviewPanel.tsx`

**Interfaces:**
- Consumes: nothing new from Tasks 1–2.
- Produces: nothing later tasks depend on.

- [ ] **Step 1: Replace the T button's drag trigger with a click trigger**

In `web/src/components/PagePreviewPanel.tsx`, remove `draggable` and
`onDragStart={...}` from the T button; change its `title` to "點一下在這頁插入文字"
(or similar). Add `onClick={handleTextStart}` where `handleTextStart` is a
new function: reads `imageWrapRef.current?.getBoundingClientRect()`, and if
present, calls `setIsBrushMode(false)` (mutual exclusion, as today's
`'text'` drop branch does) and `setPendingTextDrop({ left: container.width
/ 2, top: container.height / 2 })` — the container's own center, instead
of a drag event's coordinates.

Remove the now-dead `else if (tool === 'text') { ... }` branch from
`handleDrop`.

`handleTextComplete` is unchanged: it already computes the final rect via
`computeDropRect(pendingTextDrop.left, pendingTextDrop.top, { left: 0, top:
0, width: container.width, height: container.height }, { width:
canvas.width, height: canvas.height })`, which works identically whether
`pendingTextDrop` came from a drop point or this task's center point.

- [ ] **Step 2: Verify manually**

With a page uploaded: click T, confirm the inline form appears roughly
centered over the preview image; type "測試", click 完成, confirm a text
stamp appears centered and can be dragged elsewhere via the existing
`StampOverlay` handle. Click T again, leave the input empty, click 完成,
confirm no stamp is added (unchanged no-op). Resize the sidebar (Task 1's
handle) down to 280px, click T again, confirm the form renders fully
inside the panel (not clipped/overflowing) at the narrow width.
Expected: form appears centered; empty-text no-op unchanged; form stays
within the panel at the 280px minimum width.

- [ ] **Step 3: Typecheck, test, and commit**

Run: `cd web && npm run typecheck && npm test`
Expected: both pass.

```bash
git add web/src/components/PagePreviewPanel.tsx
git commit -m "Activate the text tool with a click, centered on the preview"
```

---

## Task 4: Signature — place on the current page, remove native drag-and-drop

**Files:**
- Modify: `web/src/components/PagePreviewPanel.tsx`
- Modify: `web/src/components/Workbench.tsx`
- Modify: `web/src/components/SignaturePanel.tsx`

**Interfaces:**
- Consumes: nothing new from Tasks 1–3.
- Produces: nothing later — this is the last task.

- [ ] **Step 1: Remove the preview panel's own 簽名 icon and all native DnD scaffolding**

In `web/src/components/PagePreviewPanel.tsx`: delete the 簽名 `<button>`
(with its `draggable`/`onDragStart`) entirely from the toolbar JSX. Delete
`onSignatureDrop` from `PagePreviewPanelProps` and the component's
destructured props. Delete `handleDragOver`, `handleDrop` (now fully empty
of live branches after Tasks 2–3 removed brush/text and this step removes
signature), and the `onDragOver={handleDragOver}` / `onDrop={handleDrop}`
props on the `.page-preview-panel__image-wrap` div.

- [ ] **Step 2: Place signatures on the current page from Workbench**

In `web/src/components/Workbench.tsx`:
- Remove the `pendingSignatureDrop` state declaration, and remove the
  `setPendingSignatureDrop(null)` line from `closeSignaturePanel()`.
- Add a module-level constant `const DEFAULT_SIGNATURE_RECT: FractionRect
  = { x: 0.55, y: 0.8, width: 0.35, height: 0.15 }`.
- Add a function `function placeSignatureOnCurrentPage(imageBytes:
  Uint8Array) { if (!previewPageId) return;
  workbench.addStampToPage(previewPageId, imageBytes,
  DEFAULT_SIGNATURE_RECT) }`.
- Change `<PagePreviewPanel>`'s JSX: remove the `onSignatureDrop` prop
  entirely (no longer accepted).
- Change `<SignaturePanel>`'s `onComplete` to `onComplete={(imageBytes) =>
  placeSignatureOnCurrentPage(imageBytes)}` (replacing the old
  `pendingSignatureDrop`-gated logic).
- Add `canPlaceOnCurrentPage={previewPageId !== null}` and
  `onPlaceOnCurrentPage={() => { if (pendingSignatureImage)
  placeSignatureOnCurrentPage(pendingSignatureImage) }}` props to
  `<SignaturePanel>`.

- [ ] **Step 3: Add the "蓋到目前頁面" button to SignaturePanel**

In `web/src/components/SignaturePanel.tsx`, add `canPlaceOnCurrentPage:
boolean` and `onPlaceOnCurrentPage: () => void` to `SignaturePanelProps`.
In the `pendingPreviewUrl` block, add a button after the preview `<img>`:
`<button type="button" className="btn-primary" disabled={!canPlaceOnCurrentPage}
onClick={onPlaceOnCurrentPage}>蓋到目前頁面</button>`. Update the hint
paragraph's text (currently "把放大預覽上方的簽名圖示拖到頁面上想要的位置。")
to describe the new flow, e.g. "已經蓋到目前預覽的頁面，可以直接拖曳調整位置；
換一頁後按「蓋到目前頁面」可以再蓋一次。"

- [ ] **Step 4: Verify manually**

With a page uploaded: click Toolbar's 簽名 (no change to this trigger),
draw a signature, click 完成, confirm it's stamped onto the currently
previewed page at the bottom-right default position, draggable via the
existing `StampOverlay` handle. With the panel still open (pending image
still set), switch the preview to a second page, confirm the "蓋到目前頁面"
button is enabled and clicking it stamps the second page too (two stamps
total, one per page, not two on the first page). Deselect the preview (if
reachable) or otherwise get `previewPageId` to `null` and confirm the
button is disabled. Close and reopen the signature panel with no page
previewed, draw+完成, confirm no stamp appears anywhere and no console
error (image stays pending). Confirm the removed `onDragOver`/`onDrop`
leaves text/brush unaffected (re-run Task 2/3's click flows once more).
Expected: signature places on the previewed page by default; "蓋到目前頁面"
correctly tracks `previewPageId`; completing with no page previewed is a
safe no-op; brush/text still work.

- [ ] **Step 5: Typecheck, test, and commit**

Run: `cd web && npm run typecheck && npm test`
Expected: both pass.

```bash
git add web/src/components/PagePreviewPanel.tsx web/src/components/Workbench.tsx web/src/components/SignaturePanel.tsx
git commit -m "Place signatures on the previewed page instead of dragging them into position"
```
