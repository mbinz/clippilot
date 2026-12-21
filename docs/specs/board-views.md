# Board trim — watch, swap, reorder

Status: **grilled 2026-12-20; BT1 (removal) done; mockup ready for review; BT-S (subtitles) specced 2026-12-21** — [mockups/board-trim.html](../../mockups/board-trim.html)
(serve: `npx tsx scripts/mockups/serve.ts 4318 mockups "$HOME/Video/ClipPilot Arrifana/.clippilot/proxies"`, data from
`scripts/mockups/extract-mockup-data.ts`; usability faked from jitter). Replaces the 2026-11-27 "board views lock-in"
outcome (its mockup `mockups/board-views.html` assumed a pool and is superseded). No slices yet except the removal slice sketch below; the
rest gets written after the new mockup is approved. "Board fixes, part 3" (critic findings on the board) is dropped.

## Why

The board kept absorbing what the agent got wrong: chronological order → drag and drop; weak take choice → pool,
drawers, look groups, "seen"; imprecise timing → trim + speed. Each feedback round added UI (v3 drawers → BE1–BE5 →
board views). Evidence from the Arrifana "Main" cut (op log since L1, a lower bound): 34 of 45 panels are still the
AI's; user edits were ~40 panel moves, 23 trims, ~15 placed/added panels, 5 deletes, 7 ★/speed.

Diagnosis (user, 2026-12-20):
- **Order** — the moves fixed the story line: the draft was basically chronological, but establishing shots are often
  taken later in the day. → an agent fix (draft rules), not a board reason.
- **Take choice** — selection is two-stage: a **quality triage** (holistic, aware of what post can fix: a tilted
  horizon is fine if sharp and steady enough to rotate, slight shake if it can be stabilized), then the **star pick**
  (subject, expression, the special moment). Triage → agent; star pick → user.
- **Timing** — the final edit is always in Resolve, to the beat of the music. Board trims only when a moment is cut off
  or holds an obviously dull part.

## Purpose

The agent prepares; **on the board you make the calls the agent can't** — pick the takes, check the story line, fix
moments that are cut off or dull — then export to Resolve. Sending the cut back to the agent with notes is not a main
path. Desktop Safari only; phone review doesn't shape anything now.

## The three verbs

**Watch** — play a scene or the whole cut. This is the main review mode; the panel grid (scene selector + wrapping
panels, BE1) is for orientation and jumping to a panel.

**Swap** — a panel's details and the alternatives split (from the 2026-11-27 panel focus, kept in spirit):
- Details: one big video looping the panel's range; clip bar with **coarse trim** (drag start / end); ★ / 👎;
  **Find alternatives**; ⋯ menu with Show in Finder and delete panel. No text.
- Split: current take left, candidate right, candidate row below; **Use this**; ★ / 👎 on both sides; `F` = both sides
  full screen (judge sharpness / fixable horizon).
- Candidates = the current take's **similar group** + the event's **★ moments**, ★ first; unused moments only (except
  the one just replaced, so swap-back works). Triaged-out (unusable) takes are hidden, one click away.
- **Adding a panel**: drop an empty slot between panels → the split opens with that event's usable moments, grouped by
  similarity, ★ first. This is the only place the board looks beyond the draft ("did the agent miss something?").

**Reorder** — move / delete panels, reorder / drop scenes. New scenes, renames and panel intents go through chat.

## Marks

- **★ = "this moment is good"**, regardless of whether or where it ends up in a panel. Kept in general (also as a
  learning signal). Available wherever a moment is shown.
- **👎 = never use.** No mark = the agent decides. No star levels.
- **No star pass**: the user doesn't go through clips to star them; stars come from what they happen to see.
- Stars steer the agent: within a similar group a ★ always beats an unstarred take; across the story ★ is a strong
  preference. After new stars, the agent re-drafts only untouched panels — when asked in chat, never automatically.

## Out of the board

| Feature | Where it goes |
|---|---|
| Moment pool (and the star pass that would have replaced it) | gone |
| "Seen" fading | gone |
| Ghost placement, ≈ marks, "Only new" chip (BE3) | gone |
| Create a moment (BE4, `moment add`) | CLI only, for the agent |
| Moment description edit (BE5, `moment describe`) | CLI only, for the agent |
| Per-side full screen with timeline + transcript (BE5) | gone (`F` both-sides stays) |
| Transcript panel | gone — replaced by subtitles while playing (BT-S, 2026-12-21) |
| Speed | Resolve (agent's suggestion is kept, not editable on the board) |
| Panel intent text | chat |
| Hide clip | gone (triage + 👎 cover it) |
| Critic findings (Board fixes, part 3) | dropped; the review loop runs before the board |
| New / renamed scenes | chat |

## Agent-side work (own todos, comes with the trim)

- **Story order** — draft rules: story order ≠ recording order; establishing shots can open a scene even if shot later.
- **Usability triage** in `analyze`: `usable | fixable | unusable` per moment, judged with post fixes in mind.
- **★ as a rule** within a similar group in the draft rule / `slotFor`.
- **Re-draft untouched panels** on request (protected changes stay).

## BT1 — Removal slice (first, before anything new)

**Result (2026-12-20):** done — 21 files, ~1 540 lines removed, 1383 tests (web typecheck clean with
`--noUnusedLocals`). Checked on a scratch copy of Arrifana in the Chrome pane: no pool; panel view without
intent / speed / seen / description edit / transcript / hide; ⋯ = Show in Finder only; 👎 → empty panel → Use this
fills it from the event (one undo step each); `F` both sides; preview plays. Notes: `GHOST_MIME` + its grid test
removed too; un-👎 is toast Undo / ⌘Z only (a rejected moment never stays on screen in the panel view, so no button);
`MomentTile` lost its pool-only hover tools. Safari by hand (panel drag) still open.

Pure removal: the board loses everything under "Out of the board"; nothing new is built. Server routes and CLI verbs
stay (the agent uses them, e.g. `moment add`, `moment describe`, `cut hide-clip`, `moments/:id/seen`); only the board
stops calling them. Every remaining edit keeps going through the existing logged routes (one undo step each).

**What stays working (the three verbs, as built today)**
- Watch: `PreviewModal` (scene / whole cut), toolbar, scene selector, panel grid.
- Swap: panel view two-up, candidate row, Use this / Enter, swap-back, ★ / 👎 (and un-👎 of a moment shown there),
  coarse trim on the clip timeline, `F` both-sides full screen, ⋯ menu with **Show in Finder** and delete panel.
- Reorder: drag panels between slots and onto scenes, delete panels / scenes, "N to choose" jump, CHOOSE panels.
- **Adding a shot without the pool:** click an insert slot → empty panel → its panel view; `candidateRow` already
  offers the scene event's unused moments, ★ first, nearest in recording time (tested in `board-panelview.test.ts`).
  Dragging the right-hand player onto a slot / panel keeps working (`text/plain` moment drag).
- Speed and intent stay **visible** read-only (🐢 badge and intent line on the panel tile; preview plays at moment speed).

**Remove — UI** (`web/src/components/board/`)
- `MomentPool.tsx` and its mount in `BoardView.tsx`.
- Placement / ghost: `PlacementView.tsx`; in `BoardView.tsx` the `open.kind === 'place'` state, `poolClick`,
  `ghostOnPanel`, `placementScene` / `ghostSlot` use; in `PanelStrip.tsx` the `ghost` / `onGhostOnPanel` /
  `onMoveGhost` props, ghost tile and the `'ghost'` drag kind; `GHOST_MIME` in `web/src/board/grid.ts`.
- Seen: the "opening marks it seen" effect and `onSeen` wiring in `BoardView.tsx`; seen buttons in `PanelView.tsx`
  (`MomentTools`) and `MomentTile.tsx` (hover-to-seen timer, ◉/○ button, `onSeen`); `fades` greying on the tile.
- ≈ pool mark on `MomentTile` (`mark` prop / `PoolMark`).
- Create a moment: the free-stretch selection in `ClipTimeline.tsx`, `onCreate` props, `createMoment` in
  `BoardView.tsx`.
- Descriptions: `InlineText` description edits in `PanelView.tsx`; `describe` in `BoardView.tsx`. Delete
  `InlineText.tsx` if nothing else uses it. (The description may stay as a tile tooltip.)
- Intent edit: the inline intent input in `PanelView.tsx` and `onIntent` (display stays).
- Speed: `SpeedSegment` (in `MomentBits.tsx`) and `onSpeed` / `speed` in `PanelView.tsx` / `BoardView.tsx`.
- Per-side full screen: the one-side mode of `PanelView.tsx` (`fs === 'left' | 'right'`, ⤢ buttons, `fsBack`, long
  timeline + `Spoken` transcript); `Spoken.tsx`. Keep `F` = both sides (`fitTwoUp`).
- Hide clip: "Hide clip" in the ⋯ menu, `onHide`, and the clip-hidden restore path in `BoardView.tsx`.

**Remove — client logic** (`web/src/board/`), with their tests
- `pool.ts`: `poolMark`, `PoolMark`, `poolSort`, `PoolSectionKey`, `onlyNew`, `ghostSlot`, `placementScene`,
  `otherInEvent`, `poolOrder`, `slotFor`, `fades`.
- `drawer.ts`: `decisionFor`, `Decision`, `optionList`, `otherOptions`, `panelPosition`, `PanelPosition`, `storyLink`,
  `StoryLink`, `poolView`, `transcriptView` (+ `SpokenSegment`, `TranscriptPart`).
- `newmoment.ts` (whole file).
- `fullscreen.ts`: `fitOne`.
- `api.ts` / `useBoard.ts`: `markSeen` / `setSeen`, `createMoment`, `hideClip`, `unhideClip`, `patchPanel`,
  `fetchTranscript`, and `patchMoment`'s `speed` / `description` fields if nothing else sends them.
- Then: anything else in `web/src/board/` or `web/src/components/board/` that is no longer imported (e.g.
  `DrawerPlayer.tsx` if `ClipPlayer` no longer needs it — check, don't guess). Report what you removed.

**Tests** — no new behaviour, so no new tests. Delete exactly the tests of removed code; everything else stays green
unchanged:
- `tests/unit/web/board-newmoment.test.ts` (whole file).
- `board-pool.test.ts`: `otherInEvent`, `poolOrder`, `fades`, `BE3: poolMark / poolSort / onlyNew`, `BE3: ghostSlot`,
  `BE3: placementScene`, and the `slotFor` cases of `slotFor / usage` (keep `usage`).
- `board-drawer.test.ts`: `decisionFor`, `panelPosition`, `storyLink`, `optionList`, `otherOptions`, `poolView`,
  `transcriptView`.
- `board-fullscreen.test.ts`: the `fitOne` cases.
- Any server / CLI test stays untouched (the routes stay).

**Not in this slice** (later slices, after the new mockup): candidates = similar group + event ★ only (today's row
also has AI candidates and all unused event moments — fine for now); "hidden takes, one click away" (comes with the
usability triage). Until then a 👎'd moment that is in no panel can only be restored by undo or the CLI.

**Done when:** `npm run typecheck && npm run test:all` green; no file in `web/src/board/` or
`web/src/components/board/` exports something nobody imports; on a scratch copy of Arrifana (`npm run dev`, Safari):
no pool under the grid; clicking a panel opens the two-up without description / intent / speed / seen / transcript /
hide controls; Use this, swap-back, ★, 👎, trim, `F`, Show in Finder work; insert slot → empty panel → a candidate
from the event → Use this fills it; panel drag and preview work; every edit is one undo step. Commit message notes
"UI-only parts not unit-tested".

## BT-A — Alternatives skip the scene's own panels (2026-12-21)

**Why:** Lissabon review: clicking a panel offers moments that already play elsewhere in the same scene — never a real
alternative there. Today `candidateRow` (`web/src/board/panelview.ts`) keeps them in the AI and similar groups with an
"in panel N" mark (the event group already drops every used moment).

**Behaviour:** `candidateRow` never offers a moment that is in **another panel of the same scene** (filled panel's
moment, or any of a CHOOSE panel's candidates), in every group (ai / similar / event). Compute this from
`scene.panels` directly, not from `usage()` (which keeps one panel per moment). Moments used only in **other scenes**
stay as today: offered in ai / similar with their `inPanel` mark, not in the event group.

**Tests first** (`tests/unit/web/board-panelview.test.ts`):
- similar moment used in another panel of the same scene → not offered (rewrite the existing "moments used in other
  panels ... appear (marked)" test: its panels are all in one scene).
- similar moment used in a panel of another scene → offered with `inPanel` = that panel (scene index, panel no).
- CHOOSE candidate that is also a filled moment in another panel of the same scene → not offered; one used only in
  another scene → offered, marked.
- a moment that is one of another same-scene CHOOSE panel's candidates → not offered.
- a moment used in the same scene **and** another scene → not offered.
- the panel's own moment / own CHOOSE candidates behave as today.

**Done when:** `npm run typecheck && npm run test:all` green; on a scratch copy of `~/Video/ClipPilot Lissabon`
(`npm run web:build`, `clippilot ui` from the copy): clicking a panel in "Tuk-tuk ride" no longer shows that scene's
other panels' moments on the right. No server change.

## BT-S — Subtitles while watching (2026-12-21)

**Why:** first Lissabon review: "I need to see right away whether somebody speaks, and what." The transcript exists
(141 of 151 Lissabon clips, Whisper, word-timed); the board just doesn't show it since BT1. Review only — **nothing goes
to the export**. Serves the verb *watch*; it is not the old transcript panel (nothing to click or read separately).

**Behaviour**
- Wherever a video **plays** on the board, the spoken sentence at the playhead shows as a subtitle: the scene / cut
  preview (`PreviewModal`), both sides of the panel view two-up (`DrawerPlayer` via `ClipPlayer`, each side its own
  clip) and `F` full screen. **Not** on the grid's hover thumbnails (`VideoThumb`) — calm view, no text in grids.
- Look: bottom centre over the picture, white, semi-bold, text shadow + a faint dark backing, at most 2 lines, about
  the size of the preview's scene title. Not interactive. Language as transcribed (no translation).
- Cue at time `t`: the sentence with `start <= t < end`; nothing between sentences, nothing for clips without a
  transcript (no placeholder, no "no speech" label).
- **Long sentences** (> 84 characters) are split at word boundaries into chunks of at most 84 characters; each chunk
  gets a share of the sentence's time proportional to its length. (The route returns sentences, not words — keep it so.)
- **Cut-off speech is visible:** when the sentence started before the moment's in point, the cue starts with "…"; when
  it runs past the out point, it ends with "…" (the same rule as `speech_cut`). Range = the panel's moment range
  (preview: the current panel's range; two-up: that side's moment range).
- **Toggle:** key `C` turns subtitles on / off on every player at once; default **on**; remembered in `localStorage`
  (`clippilot.subtitles`). Listed with the other key hints where the panel view shows them. A view setting — no undo
  entry.
- Data: `GET /clips/:id/transcript` (exists, tested in `tests/unit/core/server/routes/cuts.test.ts`). Re-add
  `fetchTranscript(clipId)` to `web/src/board/api.ts`; fetch once per clip and cache for the session (the preview
  prefetches the next panel's clip with its video). A failed fetch = no subtitles for that clip, no error UI.

**Tests first** — new `tests/unit/web/board-subtitles.test.ts`, pure helpers in a new `web/src/board/subtitles.ts`:
- `cueAt(cues, t)`: inside a sentence → it; between sentences, before the first, after the last, empty list → null;
  the boundary `t === end` belongs to the next sentence, not this one.
- `splitCue(cue, max = 84)`: short sentence unchanged; long one → chunks ≤ max at word boundaries, times contiguous,
  covering exactly `[start, end)`, shares proportional to length; a single word longer than max stays one chunk.
- `cutMarks(cue, a, b)`: "…" prefix when `cue.start < a`, suffix when `cue.end > b`, both, neither (a sentence ending
  exactly at `b` is not cut). Applied to the sentence before splitting: only the first chunk gets the prefix, only the
  last the suffix.
- `subtitlesOn(storage)` / `toggleSubtitles(storage)`: default true, toggles and persists; a broken stored value = true.
- No server change, so no new server test; the existing route test must stay green.

**Not in this slice:** export / burned-in subtitles; editing the text; detecting text filmed in the picture (signs,
menus — OCR); translation; a draft warning for cut-off speech (agent side, see agent-fixes); confidence styling for
approximate kids' speech.

**Done when:** `npm run typecheck && npm run test:all` green; on a **scratch copy** of `~/Video/ClipPilot Lissabon`
(`clippilot ui` from the copy after `npm run web:build`, Safari): a panel with speech shows its sentence while it plays
in the panel view (both sides when both have speech) and in ▶ Preview; a sentence crossing a panel's in / out shows
"…"; `C` hides / shows on all players and survives a reload; grid hover stays text-free; no console errors. Commit
message notes "UI-only parts not unit-tested".

## Build order after the mockup review (2026-12-21)

User reviewed `mockups/board-trim.html` after the first Lissabon board session: "it makes sense to build this".
Slices, in order, one branch each (they touch the same components — never in parallel): **BT-S** (above) → **BT2
Watch** → **BT3 Swap view** → **BT4 Scene drag**. Every slice: tests first on pure helpers in `web/src/board/`,
`npm run typecheck && npm run test:all` green, browser check on a **scratch copy** of `~/Video/ClipPilot Lissabon`,
commit message notes "UI-only parts not unit-tested". The mockup is the visual reference; where it and this text
differ, this text wins.

## BT2 — Watch

**Why:** *watch* is the main review mode; today it's a small preview modal.

**Behaviour**
- A full-screen **Watch** overlay replaces `PreviewModal` (delete it once nothing uses it). Entry points: toolbar
  "▶ Preview" becomes **"▶ Watch the cut"** (from the first shot); the scene header's "▶ Scene" becomes **"▶ Watch
  scene"** (that scene only, from its first shot).
- Layout (dark, fills the window): top bar — "Whole cut" or the scene name, "<scene> · shot i of n", key hints, ✕;
  stage — the video as large as fits (`object-contain`), the scene-title caption on every scene change (as today),
  BT-S subtitles; **filmstrip** under the stage — one thumbnail per played shot, a thin separator between scenes, the
  current shot highlighted and kept scrolled into view, click = jump there; bottom row — play / pause, the moment's
  description (dim), **"Swap this shot"** button.
- Playback as `PreviewModal` today: each shot plays its moment range at its speed, advances on the last frame
  (`useFrameWatch`), a CHOOSE panel plays its first candidate, gaps / panels without proxy are skipped. Sound on
  (Safari fallback to muted as today). At the end: stop on the last frame, top bar says "End".
- Keys: `Space` pause / play · `←` / `→` previous / next shot (clamped) · `S` closes Watch and opens the swap view
  (BT3; until BT3 lands: the panel view) of the current shot · `Esc` closes. `⌘Z` is not handled inside Watch.

**Tests first** — move the sequence logic out of `PreviewModal` into `web/src/board/watch.ts`
(`tests/unit/web/board-watch.test.ts`): `watchSeq(scenes, sceneId?)` → items `{sceneIndex, panelIndex, panelId,
range, firstOfScene}` (whole cut vs one scene; gaps and no-proxy panels skipped; CHOOSE uses the first candidate;
`firstOfScene` true exactly at scene changes, incl. the first item); `stepShot(i, dir, length)` clamps;
`whereLabel(item, scenes)` = "Beach day · shot 3 of 7" (counts all panels of the scene, gaps included).

**Done when:** both entry points open Watch; filmstrip jump, keys and S work; subtitles show; old modal gone.

## BT3 — Swap view (and the empty slot)

**Why:** *swap* is where the user's calls happen. Today the panel view opens inline under the panel's row, mixed into
the grid, with one long candidate row.

**Behaviour**
- Clicking a panel opens the **swap view** in the main area instead of the grid (scene nav stays on the left).
  Top: **strip** — "← Board", the scene name, then the scene's shots as small thumbnails (current highlighted, empty
  panels dashed; click = switch to that shot; hover plays as on the board). Under it: "Shot i of n", the current
  moment's description (dim), key hints.
- Two-up as today (reuse `PanelView`'s players, trim bar on the left side, ★ / 👎 on both sides, **Use this**, `F`
  full screen, ⋯ Show in Finder / Delete panel). Swap-back after Use this stays as today.
- **Candidates, grouped** (pure helper `candidateGroups(panel, tree, moments)` replaces `candidateRow`):
  - Filled / CHOOSE panel, in order: **AI picks** (CHOOSE panels only: their other candidates) · **Similar takes · n**
    (the current moment's similar moments, nearest first) · **★ from <event>** (the event's ★ moments not already
    listed, by recording-time distance). Then a link **"+ N more from <event>"** that expands **More from <event>**
    (the event's other moments, ★ none, by distance); expanded from the start when every group before it is empty
    (e.g. Lissabon's Creperie has no ★).
  - **Empty panel**: the event's moments grouped by look group — groups of ≥ 2 as **Similar takes k · n** (groups
    with a ★ first, then by recording time of their first member; inside a group ★ first, then time), then **Single
    takes · n**.
  - Everywhere: never the panel's own moment, never a moment of another panel of the same scene (BT-A). Moments used
    in **other** scenes: shown in AI / Similar / ★ with their "in panel N" mark, left out of More and of the
    empty-panel groups.
  - **Hidden**: 👎 moments that would belong to any group are left out and counted in **"+ N hidden"**; clicking
    expands a **Hidden · 👎** group. Picking a hidden one shows it on the right; **Use this** on it un-rejects it
    (`unrejectMoment`) and places it — one undo step. (The usability triage will add "unusable" here later.)
  - Group header shows its name and count; an empty group is left out, except Similar takes when the moment has none
    ("No similar takes").
- Keys: `←` / `→` move through the visible candidates in group order (crossing groups) · `Enter` Use this · `Tab` /
  `Shift+Tab` next / previous shot of the scene (incl. empty ones) · `F` full screen · `Esc` back to the board grid
  (scrolled to that panel).

**Tests first** (`tests/unit/web/board-panelview.test.ts`, rewrite the `candidateRow` tests for `candidateGroups`):
group order and contents for a filled, a CHOOSE and an empty panel; similar vs ★ vs more never repeat a moment;
same-scene exclusion (BT-A cases carried over); other-scene marks; More auto-expanded flag when the earlier groups are
empty; empty panel grouping (≥ 2 vs single, ★ groups first, order inside); hidden count and contents; `flatOrder` for
keyboard steps across groups, with and without More / Hidden expanded.

**Done when:** on the Lissabon copy a panel opens the swap view, groups look right (Kirchenumzug: one big similar
group; Creperie: More expanded), Use this / swap-back / hidden un-reject / Tab / Esc work, each edit is one undo step.

## BT4 — Scene drag

**Behaviour:** drag a scene in the scene nav to a new position (drop indicator line between scenes); drop = one
`moveScene` call, one undo step. The ↑ / ↓ buttons stay. Dropping a **panel** on a scene keeps working (moves it to
the end of that scene) — the two drags are told apart by MIME type (`SCENE_MIME` next to `PANEL_MIME` in
`web/src/board/grid.ts`).

**Tests first** (`board-grid.test.ts`): `dragKind` recognises the scene MIME; `sceneDropIndex(from, overIndex,
upperHalf)` gives the target position (moving down vs up, dropping on itself = no move).

## BT5 — Swap view locked to the window (2026-12-21)

**Why:** user, after BT3: "the panels on top fixed, the alternatives on bottom, fixed." The mockup's swap view fills
the window (`.swap{height:100vh}`, players in a `minmax(0,1fr)` row); BT3 built it as a scrolling page, so at 900 px
the candidate row sat below the fold. Spec miss in BT3, not an implementation bug.

**Behaviour** (desktop, window ≥ 900 px wide; narrower keeps today's stacked layout):
- In swap view the area below the board toolbar is split into three bands and **does not scroll vertically**:
  1. **Top, fixed height:** the shot strip (← Board, scene name, the scene's shots; scrolls sideways if they don't
     fit) and one header line (Shot / Panel i of n, ‹ › ⤢ ✕, sound left / right). Never scrolls away.
  2. **Middle, takes all remaining height:** the two-up. Each side = video + its fixed-height controls (clip bar with
     trim, one line of description — clamped with ellipsis, full text as tooltip — ★ / 👎 / ⋯, Use this). The
     **video gets whatever height is left** and keeps the clip's aspect (`object-contain`, black bars), both sides the
     same height. Portrait clips fit by height. Nothing in a side may push the band taller than the window.
  3. **Bottom, fixed height:** the candidates — header line (count + key hints) and the one horizontal row of groups
     (BT3), "+ N more" / "+ N hidden" at its end; scrolls sideways only. Expanding More / Hidden adds to the row,
     never a second row.
- Resizing the window re-fits live. `F` full screen unchanged. Grid view (no panel open) scrolls as today.
- Delete panel moves into the ⋯ menu of the left side (it's what pushed the left side taller than the right).

**Drag into the strip** (user: "not possible to drag and drop a clip into the panels anymore" — the swap view replaced
the grid, which was the drop target). The swap view's shot strip accepts moments like the grid's `PanelStrip` did: a
candidate tile dropped **on a shot** places it there (`dropMoment`, one undo step; the swap view switches to that
shot, as the grid did); thin **insert slots** between the thumbnails and at the end appear while a moment is dragged,
drop = new shot at that position (`insertMoment`, the new shot opens). Reordering shots by dragging stays a grid
feature. No new pure logic, so no new test.

**Tests first** — if the sizing is done in JS, a pure helper in `web/src/board/fullscreen.ts` next to `fitTwoUp`
(e.g. `swapVideoHeight(bandHeight, controlsHeight)` / reuse `fitTwoUp`) with tests: fits, never negative, minimum
size. If it is pure CSS (grid `minmax(0,1fr)` + `min-height:0` all the way down), no unit test — say so in the commit
("UI-only, not unit-tested") and rely on the browser check.

**Done when:** typecheck + test:all green; on a scratch copy of Lissabon in the in-app browser at **1280×800,
1440×900 and 1920×1080**: opening a panel shows strip, both players, Use this and the candidate row without any
vertical scroll (`main.scrollHeight === main.clientHeight`); Tab through a scene keeps the layout; a portrait clip (if
any) fits; expanding "+ N more" keeps one row; F still works; narrow window (< 900 px) unchanged.

## BT6 — Dragging you can see (2026-12-21)

**Why:** user in Safari after BT5: "drag to moment works, but the UX is not good, because the video is visible (faded
out) so I don't see my pointer and where the dragged video would really go"; moving panels in the grid doesn't work.
Cause: the browser's default drag image is a snapshot of the whole tile (video included) under the cursor, and in the
grid a panel can only be dropped on the 12 px gaps between panels (since BE1) — with the cursor hidden that's
practically unhittable.

**Behaviour**
- **Small drag image, cursor visible:** every drag of a moment or panel (candidate tiles, the right-hand player, grid
  panels, strip shots if draggable) sets its own drag image with `setDragImage`: a small still (the moment's poster /
  thumbnail, ~96×54, rounded, slight shadow) placed **below-right of the cursor** (cursor at the image's top-left
  corner, a few px outside it) so the pointer and what's under it stay visible. Scenes keep a small text chip (the
  scene name). Safari needs the image element to be in the DOM and rendered at `dragstart`: keep one hidden-offscreen
  drag-image element and fill it before the drag (no canvas needed).
- **Drop a panel on a panel (grid):** a panel being dragged can be dropped **on another panel**: left half = insert
  before it, right half = after it; a 3 px focus-colour insertion line shows where it goes (in the gap on that side).
  The gap slots keep working. Dropping on itself = no move. One `movePanel`, one undo step. Moving into another scene
  via the scene nav stays as is.
- **Moments onto panels** keep "replace" (drop on a panel) and "insert" (drop on a gap / the "+" end) — but the gaps
  get a wider hit area while something is dragged (the visible line stays thin; the invisible target ~24 px).
  Same in the swap view's strip.

**Tests first** (`tests/unit/web/board-grid.test.ts`): `panelDropIndex(fromIndex, overIndex, leftHalf)` → target
position for `movePanel` (before / after, moving left vs right, on itself or next to its own spot = null — mirror
`sceneDropIndex`); `dragImageOffset()` constants if any logic. The drag image and hit areas are UI-only.

**Done when:** typecheck + test:all green; on a scratch Lissabon copy in Safari-like conditions (in-app browser + the
user's own Safari pass): dragging shows a small still with the cursor visible; a grid panel dropped on another
panel's left / right half lands before / after it; moments still replace / insert; scene drag unchanged.

## BT7 — Drag in the swap strip like in the grid (2026-12-21)

**Why:** user: "drag and drop should also work in the small view above the side by side comparison." BT5 made the
strip accept moment drops only; reordering shots there was left out on purpose — the user wants it.

**Behaviour** — the strip's shot thumbnails behave like grid panels (BT1 / BT6), same helpers:
- Shots are **draggable** (`PANEL_MIME`, BT6 drag image: small still, cursor visible).
- **Drop a shot on a shot:** left half = before, right half = after (`panelDropIndex`), focus-colour line on that edge,
  one `movePanel`, one undo step. On itself = nothing. The open shot stays open (it just moves).
- **Drop a shot on a gap** (the wide BT6 hit areas, also used for moment inserts) = move it there.
- **Drop a shot on a scene in the scene nav** = move it to the end of that scene (existing nav behaviour); if it was
  the open shot, the swap view closes back to the grid of the current scene.
- Moment drops (replace on a shot / insert on a gap) unchanged.
- No click-vs-drag confusion: a click still opens that shot; a drag needs a few px of movement (browser default).

**Tests first:** reuse `panelDropIndex` / `moveTarget` (already tested); add tests only for new pure logic (e.g. what
happens to the open shot after a cross-scene move, if that decision lives in a helper).

**Done when:** typecheck + test:all green; on a scratch Lissabon copy: a strip shot dropped on another shot's right
half moves after it (one undo step, open shot stays open), a gap drop moves it, a moment drop still replaces / inserts.

## Deferred / not covered

- The other web pages (clips browse, events, similarity) weren't part of this grill — next candidates for the same
  "does it serve one of the three key features?" test.
- Cross-scene navigation in the swap view.
