# ClipPilot — Status

One screen: where we are, what's next. Specs live in [docs/specs/](docs/specs/), the dated log and finished
milestones in [docs/history.md](docs/history.md). Roadmap themes (the "why") in [PRD.md](PRD.md#roadmap).

**Naming:** work is grouped by **theme** (plain name). Slices inside a theme get a short code (SM1, L1, …); the code's
letters belong to that theme. Old codes (M3, "roadmap item 2b", T1, W1, …) only appear in history and done specs.

## State (2026-12-20)

v0.3 in use on the Arrifana cut (Safari). Draft quality is built: transcript, jitter + shakes, draft rules, cut critic,
story critic, review loop. Board editing BE1–BE5 built (1451 tests). Post-production tools (`resolve-prep`) live in
`~/dev/clippilot-post`. Projects: `~/Video/ClipPilot Arrifana` (main test cut), `~/Video/ClipPilot Odeceixe`
(analysed, no brief yet), `~/Video/Portugal` (full trip: 471 clips analysed, cut Main 192 panels, v2 planned).

**2026-12-26 product vs. video split:** the Portugal film is made with a frozen tool. The global `clippilot` links to
`~/dev/clippilot-portugal-tool` (detached worktree at tag `portugal-tool` = ef7e00f), not to this checkout, so work on
`main` doesn't change it. Video sessions run in `~/Video/Portugal` (its `CLAUDE.md`: CLI + skills only, never edit the
product); limits found there go to `~/Video/Portugal/LIMITATIONS.md` and come back here as Proposals when picked up.
Skills in `~/.claude/skills/` are still live, not frozen (L0).

**2026-12-20 back to basics:** pitch + three key features in the [PRD](PRD.md#goal-north-star); the board is trimmed to
**watch, swap, reorder**; the agent's gaps get fixed in the agent — [spec](docs/specs/board-views.md).

## Todo

Order agreed 2026-12-20. Each line: theme — what — spec.

### Now
- [x] **Board trim** BT1 removal slice — done 2026-12-20 (pool, seen, ghost, create moment, descriptions, speed,
  intent, per-side full screen, hide clip gone; 1383 tests)
- [x] **Board alternatives (BT-A)** — panel view never offers moments already in another panel of the same scene.
  Done 2026-12-21 (acc53de): on the Lissabon cut 24 same-scene offers → 0; 1397 tests
- [x] **Board subtitles (BT-S)** — done 2026-12-21: sentence under every playing video, "…" at cut sentences, `C` toggles
- [x] **Board trim** BT2 Watch · BT3 Swap view (+ empty slot, grouped candidates, hidden takes) · BT4 Scene drag — done
  2026-12-21, checked on a Lissabon copy (1434 tests) — [spec](docs/specs/board-views.md). Open: un-reject + place is two
  undo steps; "unusable" in Hidden comes with the usability triage; scene drag not tried by hand yet
- [x] **Small fixes** F1 fingerprints on a fresh project · F2 `ui` rebuilds a stale board · F3 typecheck covers `web/` ·
  AF2 cut-off speech draft warning (+ skill text) — done 2026-12-21 (dbfa36a…7c753e5) — [spec](docs/specs/small-fixes.md)
- [x] **Agent fixes** AF1 story order — done 2026-12-20: `weak_opener` draft warning + drafting rule on scene order
  (skill); fires on Arrifana's Beach day only — [spec](docs/specs/agent-fixes.md)
- [x] **Similar takes after CLI trims** — done 2026-12-21: a re-trimmed moment's stale look fingerprint counts until
  refreshed (SM-5 revised), cut-out/split siblings inherit it, the board server refreshes stale ones in the background
  on `GET /moments` — [spec](docs/specs/similar-moments.md). Deferred: missing fingerprints of AI-created moments still
  wait for `analyze`
- [x] **Similar takes in drafting** SM5 — done 2026-12-21: soft rule (one take per look group, a second only if it
  shows something new, never back to back); `cut apply` warning `similar_repeat` (+ `back_to_back`), `similar_ids` on
  `moments list --json`, `similar_in_scene` in critic context, clippilot + cut-critic skills say look similarity, not
  `dup_group`, is the signal. Checked on a Portugal copy (539 of 588 moments have similar takes); 1450 tests —
  [spec](docs/specs/similar-moments.md). The user's Portugal cut is cleaned up separately
- [x] **Agent fixes** AF3 pacing from the brief — done 2026-12-26: optional `brief.pacing {hold_sec, max_static_sec,
  max_action_sec}`; `too_long`, story critic prompt and `critic context` (`pacing`) use it, defaults 2–3 / 8 / 20 s only
  fill gaps; clippilot + cut-critic skills say "the brief wins" (1468 tests) — [spec](docs/specs/agent-fixes.md).
  Deferred: no "too short" check (critics only flag too long); analysis moments stay 2–8 s
- [x] **Agent fixes** AF4 continuity critic — done 2026-12-26: `clippilot critic continuity` (Gemini, whole preview
  like the story critic; shared panel table / run loop / client) checks story logic, people & look, cut matching and the
  thread; the panel table adds recording time + the clip's event; review-loop skill runs it in round 1 + the last round
  under one cost OK (1476 tests) — [spec](docs/specs/agent-fixes.md). Not yet run on a real cut (no money spent)
- [ ] **Agent fixes** next: usability triage `usable | fixable | unusable` in `analyze`; ★ as a rule within a similar
  group; re-draft untouched panels on request — grill/spec per item
- [ ] **Lissabon end to end** (replaces Odeceixe, 2026-12-20) — fresh, never-reviewed material: `~/Video/ClipPilot
  Lissabon` (151 clips, 4 events) → brief → draft → board → Resolve; proves the loop on a second project before more
  board work. Count the panel moves the user still makes. Ingested + analysed 2026-12-20: 151 clips, 178 moments, 4 events
  (Stadt 78, Aquarium 63, Creperie 22, Kirchenumzug 15), 0 errors; look groups: Kirchenumzug is one group of 14. Brief confirmed + AI
  draft 2026-12-21: 6 scenes, 37 panels, 2:56, 0 gaps, no weak_opener warnings. Next: user reviews it on the board
- [x] **Similar moments** SM1 look fingerprints in `analyze` (SigLIP, 0.24 s/moment) + SM2 drawer ranking — done
  2026-11-25; Arrifana (180) + Odeceixe (19) fingerprinted
- [x] **Similar moments** SM3 look groups everywhere (pool, `slotFor`, draft rule, critic) — done 2026-11-25;
  Arrifana: 23 groups, some large (Delfine 23 of 66) — [spec](docs/specs/similar-moments.md)
- [x] **Board fixes** BF1 cut picker (`?cut=`) + BF2 `ingest` runs `analyze` — done 2026-11-25 —
  [spec](docs/specs/board-fixes.md)

### Next
- [x] **Board editing** BE1–BE5 — done 2026-11-26: panel grid + drag/insert, two-up panel view, pool ≈ marks + ghost
  placement (no side drawer), create a moment (`moment add`), full-screen compare, moment descriptions (`moment
  describe`); migrations 030/031 — [spec](docs/specs/board-editing.md)
- [x] **Board BT5** swap view locked to the window (strip top, candidates bottom, players fill the rest, equal
  heights) + drag a candidate onto a shot in the strip — done 2026-12-21, checked at 1280×800 / 1440×900 / 1920×1080.
  Insert slots between strip shots not tried by hand (synthetic drag) — part of the Safari pass
- [x] **Board BT6** small drag image (cursor visible), drop a panel on a panel (left / right half), wider drop gaps —
  done 2026-12-21 (1437 tests; drops checked with synthetic events). Feel in Safari = the user's Safari pass
- [x] **Board BT7** reorder shots by drag in the swap view's strip too — done 2026-12-21 (checked with synthetic drag)
- [x] **Story critic on long cuts** — done 2026-12-21: `renderPreview` renders in batches of 12 panels and joins them
  with the concat demuxer (245 panels opened 490 decoders → `pthread_create() failed`). Portugal cut 1 (245 panels,
  900 s) now renders in ~46 s; the file is ~1.4 s longer than the summed length (AAC priming at the batch joins).
- [x] **Watch: tight strip + seamless cuts** — done 2026-12-21. Strip thumbnails get a fixed 92×52 px box
  (`stripThumbSize`); `aspect-video h-full` let Safari size them from the poster's 320 px width → big gaps.
  Cuts are double-buffered: two stacked `<video>`s, the hidden one paused on the next shot's in point, swapped at
  the out point (`deckStep` in `web/src/board/watch.ts`). Checked in Chromium (cueing + swap, strip 2 px gaps);
  smoothness in Safari is the user's check. Limit: a jump (strip click / ← →) to a shot that isn't cued still
  loads + seeks; a not-yet-cued very short shot (< load time) can hold the previous frame briefly
- [ ] Safari pass of the trimmed board (scene + panel drag by hand, sound/loop sync, portrait clips, Watch) — now due
- [ ] **Board: delete a panel directly** (user feedback 2026-12-26, Portugal v2): deleting a panel is hidden behind the
  "⋯" menu, which is not intuitive. It should be one direct action (e.g. a visible delete on the panel / Delete key),
  undoable as before. Recorded only, not specced yet
- [x] **Learning from edits** L1 who made each edit (`operations.actor`, `--ai` on scene/panel verbs) — done 2026-11-25,
  ahead of L0 so this week's board edits are recorded
- [ ] **Learning from edits, part 1b** — L0 instructions in one folder. Note: skills aren't in the repo (only
  `~/.claude/skills/`), `npm run skill:install` points at missing paths — L0 fixes both. Keep dev tooling (`.claude/agents/implementer.md`, restored 2026-11-26) apart from product skills/agents (clippilot, cut-critic, review-loop) — cc77714 lost the implementer by moving them together — [spec](docs/specs/learning.md)
- [ ] **Learning from edits, part 2** — L2 `learn context` → L3 learning skill; first run on Odeceixe —
  [spec](docs/specs/learning.md)
- [ ] **Full Portugal** — ingest + analyze 508 clips (≈ $5–10, cost OK first), events, brief —
  [spec](docs/specs/analysis-polish.md) (Q4)

### Needs you
- [ ] Tune similar moments by eye (SM-9): drawers + pool groups on Arrifana, note "X should / shouldn't be with Y",
  groups too big? Round 1 done (★ = stars only, threshold 0.80 → 0.85). One knob: `LOOK_THRESHOLD` = 0.85 in `src/core/look/similar.ts`. Since SM3 a drawer list also holds
  the whole group (median 14 per moment); a ★ anywhere pulls the group into the ★ section (★ 9 → 43 on Arrifana)
- [ ] Score the acceptance run against `acceptance-key.md` (≥ 8 of 11 found, few false alarms) —
  [how](docs/specs/draft-quality.md) ("How to run the acceptance test")
- [ ] Decide: drop the general 2 s / 8 s moment-length rules?

### Later (roadmap order)
- [ ] Board: create / rename / delete cuts (BF1 only picks)
- [ ] **Mac app** — Electron shell, project picker, ingest/analyze from the UI; CI with packaging
- [ ] **Assistant in the board** — chat panel via the Agent SDK, acting through the CLI verbs
- [ ] **Gap fillers + plugins** — [spec](docs/specs/gap-fillers.md)
- [ ] **Phone review** — Mac as server via Tailscale

### Cleanup (any gap)
- [ ] Dead S1 motion code
- [ ] clippilot skill docs: add `moment add` / `moment describe` (skills live in `~/.claude/skills/`, see L0)
- [ ] Retire the old clip similarity (SM4) — [spec](docs/specs/similar-moments.md)
- [ ] Light-jitter ("locked") calibration — deferred by the user; Arrifana counts as all handheld until then

## Proposals

Project proposals from the learning step (L3) land here; accepted ones become todos above.

_None yet._

## Done (themes)

Export to free Resolve · Understand the footage · Events · Storyboard model + CLI · Scene board (v0.2) · Board v3 +
assistant link (v0.3) · Analysis polish (Q1–Q3) · Post-production tools v0.1 · Draft quality (transcript, jitter,
shakes, draft rules, critics, review loop, acceptance loop run) — details in [docs/history.md](docs/history.md) and
[docs/specs/](docs/specs/).

## Deferred / future
- Board fixes, part 3 (critic findings on the board) — dropped 2026-12-20; the review loop runs before the board
- Other web pages (clips browse, events, similarity): run the "serves one of the three key features?" test
- Clip tool (own page): one clip, its moments, edit tools + browser for clips the AI skipped — [board editing](docs/specs/board-editing.md#deferred)
- Look fingerprints aren't redone when `look_model` changes (stale rule is range only)
- objc warning: duplicate libvips (sharp + transformers.js) — harmless so far, watch for crashes
- Music-aware cutting (track per cut, length fitting, beat sync)
- Speed ramps within a segment
- VO script drafted from the storyboard
- Resolve Studio scripting adapter (open question — only if open formats can't be made reliable)
- AI model provider abstraction
- Open-source release + packaging (after v0.2 works on Portugal)

## Known gaps (non-milestone)

- **`thumbnail` repository, `gemini-client`, `proxy` modules** — production code present, no direct unit tests (proxy/thumbnail covered indirectly by the `ingest` integration test).
- **`projects` API route** — exists in `src/core/server/routes/projects.ts` but no test.
- **No packaging** — no `bin` build, no npm publish. Install via repo clone + `npm install -g tsx`.
- **No CI** — tests run only locally.
- **Story-AI** — sequence reasoning lives in Claude chat over `get-clip` results; no AI-generated sequence ordering in the app itself.

## How to make a change

1. **Baseline green:** `npm run typecheck && npm run test:all`
2. **Scope it** in Claude Code plan mode (no separate framework needed).
3. **Acceptance criterion = a test.** Add or adjust the `vitest` test that proves the change. If the change is UI-only and not unit-testable, say so explicitly in the commit message.
4. **Commit atomically** and update this file: tick the todo, add new todos, note deferred items. Slice specs go into
   the theme's file in `docs/specs/` (new theme → new file, linked from the todo); finished work gets a one-line result
   there. Git log + this file + `docs/` are the project memory.

That's the whole process. No `.planning/`, no `CHANGELOG.md`, no agent framework.
