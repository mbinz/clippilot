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

## Deferred / not covered

- The other web pages (clips browse, events, similarity) weren't part of this grill — next candidates for the same
  "does it serve one of the three key features?" test.
- Cross-scene navigation in the swap view.
