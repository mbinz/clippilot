# Board trim — watch, swap, reorder

Status: **grilled 2026-12-20, new mockup next.** Replaces the 2026-11-27 "board views lock-in" outcome (its mockup
`mockups/board-views.html` assumed a pool and is superseded). No slices yet except the removal slice sketch below; the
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

## Removal slice (first, before anything new)

Take out what's listed under "Out of the board", keeping every remaining edit on the existing logged routes. Rough
touch points (to be confirmed when the slice is written):
- `web/src/components/board/MomentPool.tsx`, `web/src/board/pool.ts` (pool, `poolMark` / `poolSort` / `onlyNew`,
  `ghostSlot`, `otherInEvent`).
- `web/src/board/newmoment.ts` (BE4 create a moment) and its UI.
- `web/src/board/drawer.ts` dead helpers (`storyLink`, `optionList`, `otherOptions`, `decisionFor`, `panelPosition`)
  and `DrawerPlayer.tsx` if nothing uses it after the trim.
- `web/src/board/fullscreen.ts`: drop the per-side mode, keep both-sides `F`.
- Seen tracking, speed / intent / describe controls in `PanelView.tsx` and `MomentTile.tsx`.
- Server routes stay (the CLI and agent use them); only the board stops calling them.

## Deferred / not covered

- The other web pages (clips browse, events, similarity) weren't part of this grill — next candidates for the same
  "does it serve one of the three key features?" test.
- Cross-scene navigation in the swap view.
