# Preview Sidebar Toggle/Resize + Click-Based Tool Placement — Design

## Intent and why

The page preview sidebar (`PagePreviewPanel`) shipped as a fixed-width (420px),
always-visible panel. Placing the T (text) / 簽名 (signature) / ✏ (brush) tools
required native HTML5 drag-and-drop from the toolbar icon onto the preview
image.

Using it surfaced two problems:

1. The sidebar takes a fixed chunk of the workbench's width with no way to
   shrink or hide it, unlike VSCode's Explorer panel, which toggles and
   resizes.
2. Drag-to-activate is an awkward way to use a tool, especially the brush:
   there is no meaningful "drop position" for a tool that draws across the
   whole page. For text/signature, the expected flow is closer to "create the
   content, then drag the result into place" — reusing the drag-to-reposition
   gesture `StampOverlay` already implements for every stamp type, instead of
   a second, different drag gesture just for initial placement.

## Goals

- Sidebar can be toggled open/closed from the Toolbar, and resized by
  dragging its right edge, VSCode-Explorer-style.
- Brush: clicking ✏ enters draw mode on the current preview directly — no
  drag required.
- Text: clicking T pops the inline text-entry form up at a default position
  on the preview; completing it drops a stamp at a default rect, which the
  user repositions with the existing stamp-drag gesture.
- Signature: the preview panel's own 簽名 icon is removed. The existing
  Toolbar 簽名 button (already wired to `SignaturePanel`) is the only
  trigger. Completing a signature places it onto the currently-previewed
  page at a default rect; the panel stays open so the same signature can be
  placed on additional pages without redrawing.
- All native HTML5 drag-and-drop (`draggable`, `onDragStart`, `onDragOver`,
  `onDrop`, `dataTransfer`) is removed from `PagePreviewPanel`.

## Non-goals

- No persistence (localStorage or otherwise) of sidebar width or
  open/closed state — both reset on reload, same as other session-only UI
  state in this app (`previewPageId`, `selectedIds`).
- No change to how the brush/text/signature content itself is authored
  (canvas drawing, text input, upload) beyond how each tool is triggered.
- No change to `core/`, the export pipeline, or `StampOverlay`'s
  reposition/resize/delete behavior.
- The PDF page thumbnail stays rasterized at the current fixed
  `PREVIEW_WIDTH = 420` (`PagePreviewPanel.tsx:12`) regardless of the
  resized panel width; the `<img>` continues to scale it via CSS
  (`width: 100%; height: auto`), same as today. Enlarging the panel past
  ~420px may look slightly softer. Re-rasterizing at the live width would
  mean re-running `renderPdfPageThumbnail` during/after a resize drag
  (debounced, to avoid firing pdf.js on every `pointermove`) — real work
  with no request behind it yet, so it's out of scope here.

## Anti-goals

This fails if:
- Any of the three tools still requires a drag gesture to activate.
- The resize/collapse control breaks keyboard focus order or dark mode
  (both already supported elsewhere in this app).
- Signature reuse-across-pages places a stamp on a page the user didn't
  select, silently.

## Constraints

From `CLAUDE.md`:
- `core/` is never touched.
- New pure functions get TDD unit tests; React/DOM changes are verified
  manually via `playwright-cli` (this project's established split — no
  component tests exist for `PagePreviewPanel`, `SignaturePanel`, `Toolbar`,
  or `Workbench` today).
- `npm test` + `npm run typecheck` green before every commit; no
  `--no-verify`.
- Traditional Chinese UI copy; reuse existing design tokens
  (`var(--border)`, `var(--color-primary)`, etc.).
- Minimal changes — no unrelated refactors.

## Approaches

The only real design fork is how the sidebar resizes and collapses:

1. **Custom pointer-drag divider + conditional render (chosen).** A
   `previewWidth` number in `Workbench.tsx` drives `PagePreviewPanel`'s
   `flex-basis` via inline style; a draggable handle on the panel's right
   edge updates it on `pointermove`, clamped to a min/max. Collapsing simply
   stops rendering `<PagePreviewPanel>`, letting `.page-grid`'s existing
   `flex: 1` fill the row. This matches the pointer-drag pattern already
   used for stamp move/resize (`StampOverlay.tsx` / `stampDrag.ts`), and
   gives full control over cursor and hover affordance.
2. **Native CSS `resize: horizontal`.** Zero JS, but the resize grip is a
   small browser-drawn corner handle (not a full-edge drag affordance like
   VSCode's), behaves inconsistently across browsers, and doesn't compose
   cleanly with a separate open/close toggle.

Chosen: 1, for consistency with the codebase's existing drag pattern and
full control over the interaction.

For text/signature placement, the fork was already settled in conversation
with the human partner: decouple "create the content" (click, not drag)
from "position it" (drag the resulting overlay, reusing `StampOverlay`
unchanged) rather than inventing a second drag gesture.

## Decided (the builder implements these as specified)

**Sidebar toggle + resize**
- New Toolbar button "預覽", props named `isPreviewOpen: boolean` /
  `onTogglePreview: () => void` (matching the existing
  `isSignatureOpen`/`onToggleSignature` naming), placed in the
  `toolbar__group--end` group next to 簽名/AI 助理, same `is-active` toggle
  styling. Disabled when `workbench.state.pages.length === 0`, mirroring
  匯出's `canExport`.
- `Workbench.tsx` owns `isPreviewOpen` (boolean, default `true`) and
  `previewWidth` (number, default `420`, clamped to `[280, 700]`).
- When `isPreviewOpen` is `false`, `<PagePreviewPanel>` is not rendered.
  `previewPageId` selection state is untouched by this — reopening shows
  whatever page was last selected.
- `PagePreviewPanel` takes a new prop `width: number` — the current
  committed width, passed straight through from `Workbench.tsx`'s
  `previewWidth` and used as the drag's baseline (there is no other way
  for the panel to know its own starting width before a resize begins).
- `PagePreviewPanel` renders a `.page-preview-panel__resize-handle`
  absolutely positioned on its right edge (`cursor: col-resize`). Its
  pointer handlers (`onPointerDown`/`onPointerMove`/`onPointerUp`, with
  `setPointerCapture`, mirroring `StampOverlay.beginDrag`/`endDrag`) track
  a drag-local running width (starting from the `width` prop, accumulating
  `event.clientX` deltas since the last move — exactly like
  `StampOverlay.handleMove`'s `drag.current` pattern) and call a new
  `onResize(width: number) => void` prop with that **absolute** running
  value on every `pointermove`, not a delta. `Workbench.tsx` clamps
  whatever it receives to `[280, 700]` and stores it as `previewWidth`.
- `page-preview-panel`'s CSS `flex: 0 0 420px; width: 420px` becomes an
  inline `style={{ flexBasis: width, width }}` driven by the `width` prop
  instead of a fixed value in the stylesheet. `.page-preview-panel` also
  gets `position: relative` added (it has none today), so the
  absolutely-positioned resize handle anchors to the panel and not some
  further-out ancestor.

**Brush**
- Remove `draggable`/`onDragStart` from the ✏ button.
- Add `onClick` that captures `imageWrapRef.current`'s `getBoundingClientRect()`
  into `brushCanvasSize` (same values the current `'brush'` drop branch
  computes) and sets `isBrushMode(true)`. No other behavior changes —
  `handleBrushComplete`'s crop-to-bounding-box logic is untouched.

**Text**
- Remove `draggable`/`onDragStart` from the T button.
- Add `onClick` that sets `pendingTextDrop` to the center of
  `imageWrapRef.current`'s container: `{ left: container.width / 2, top:
  container.height / 2 }`.
- `handleTextComplete`'s final rect is still computed via the existing
  `computeDropRect(left, top, container, measuredSize)` — unchanged
  function, now called with the center point instead of a drag event's
  coordinates. The resulting stamp is repositioned afterward via the
  existing `StampOverlay` drag, same as any other stamp.

**Signature**
- Remove the 簽名 button and its `onDragStart` from `PagePreviewPanel`'s
  toolbar entirely. `onSignatureDrop` prop is removed from
  `PagePreviewPanelProps`.
- `Workbench.tsx` removes `pendingSignatureDrop` state (nothing produces it
  anymore) — including its reset in `closeSignaturePanel()`
  (`Workbench.tsx:72-75`), which drops the `setPendingSignatureDrop(null)`
  line along with the state itself.
- New constant in `Workbench.tsx` (or a small shared module):
  `DEFAULT_SIGNATURE_RECT: FractionRect = { x: 0.55, y: 0.8, width: 0.35,
  height: 0.15 }` — the bottom-right default this app used before the
  drag-based redesign.
- `SignaturePanel`'s `onComplete(imageBytes)` (wired in `Workbench.tsx`)
  places directly: if `previewPageId` is set, call
  `workbench.addStampToPage(previewPageId, imageBytes, DEFAULT_SIGNATURE_RECT)`;
  if not, do nothing (the image stays pending via `pendingSignatureImage`,
  same as today).
- `SignaturePanel` gets two new props: `canPlaceOnCurrentPage: boolean`
  (passed from `Workbench.tsx` as `previewPageId !== null`) and
  `onPlaceOnCurrentPage: () => void`. Render a "蓋到目前頁面" button next to
  the existing pending-image preview (`signature-panel__pending` block),
  `disabled={!canPlaceOnCurrentPage}`, calling `onPlaceOnCurrentPage` when
  clicked. Wired in `Workbench.tsx` to the same default-rect placement
  logic as `onComplete`.
- Update `SignaturePanel`'s hint copy under the pending-image preview to
  describe the new flow (exact Traditional Chinese wording left to the
  builder, matching the existing tone — it currently reads "把放大預覽上方
  的簽名圖示拖到頁面上想要的位置。").

**Removed from `PagePreviewPanel.tsx`**
- `handleDragOver`, `handleDrop`, and the `image-wrap`'s `onDragOver`/`onDrop`
  JSX props.
- The `dataTransfer`-based tool dispatch (`'signature' | 'text' | 'brush'`
  string switch) — each tool now has its own `onClick`.

## What's left to the builder

- Exact CSS for the resize handle's hover/active state (reuse `--border`
  and `--color-primary` tokens; width in px is a free choice, e.g. 4–6px).
- Exact Traditional Chinese wording for `SignaturePanel`'s updated hint
  text.
- Whether `onResize`'s pointer handlers live inline in `PagePreviewPanel.tsx`
  or get extracted into a small helper alongside `stampDrag.ts` — follow
  whichever keeps the file's existing structure (current file has no
  drag-math helpers of its own; inline is consistent with
  `handleDrop`'s existing size).
- No automated tests are expected for `Toolbar.tsx`, `Workbench.tsx`,
  `PagePreviewPanel.tsx`, or `SignaturePanel.tsx` changes (none exist today
  for these files); verify manually via `playwright-cli`, per this
  project's established convention. Any new pure function (if the resize
  math is factored out) gets a TDD unit test.
