# ClipPilot — Status

One screen: where we are, what's next. Specs live in [docs/specs/](docs/specs/), the dated log and finished
milestones in [docs/history.md](docs/history.md). Roadmap themes (the "why") in [PRD.md](PRD.md#roadmap).

**Naming:** work is grouped by **theme** (plain name). Slices inside a theme get a short code (SM1, L1, …); the code's
letters belong to that theme. Old codes (M3, "roadmap item 2b", T1, W1, …) only appear in history and done specs.

## State (2026-12-20)

v0.3 in use on the Arrifana cut (Safari). Draft quality is built: transcript, jitter + shakes, draft rules, cut critic,
story critic, review loop. Board editing BE1–BE5 built (1451 tests). Post-production tools (`resolve-prep`) live in
`~/dev/clippilot-post`. Projects: `~/Video/ClipPilot Arrifana` (main test cut), `~/Video/ClipPilot Odeceixe`
(analysed, no brief yet), `~/Video/Portugal` (full trip, not ingested yet).

**2026-12-20 back to basics:** pitch + three key features in the [PRD](PRD.md#goal-north-star); the board is trimmed to
**watch, swap, reorder**; the agent's gaps get fixed in the agent — [spec](docs/specs/board-views.md).

## Todo

Order agreed 2026-12-20. Each line: theme — what — spec.

### Now
- [x] **Board trim** BT1 removal slice — done 2026-12-20 (pool, seen, ghost, create moment, descriptions, speed,
  intent, per-side full screen, hide clip gone; 1383 tests)
- [x] **Board alternatives (BT-A)** — panel view never offers moments already in another panel of the same scene.
  Done 2026-12-21 (acc53de): on the Lissabon cut 24 same-scene offers → 0; 1397 tests
- [ ] **Board subtitles (BT-S)** — spoken sentence under the playing video, "…" where a panel cuts it, `C` toggles;
  review only. Spec: docs/specs/board-views.md (BT-S). From the first Lissabon review (2026-12-21)
- [ ] **Board trim** — mockup reviewed 2026-12-21 ("makes sense to build"): BT2 Watch → BT3 Swap view (+ empty slot)
  → BT4 Scene drag, after BT-S — [spec](docs/specs/board-views.md)
- [ ] **Small fixes** F1 fingerprints on a fresh project · F2 `ui` rebuilds a stale board · F3 typecheck covers `web/` ·
  AF2 cut-off speech draft warning — [spec](docs/specs/small-fixes.md)
- [x] **Agent fixes** AF1 story order — done 2026-12-20: `weak_opener` draft warning + drafting rule on scene order
  (skill); fires on Arrifana's Beach day only — [spec](docs/specs/agent-fixes.md)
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
- [ ] Safari pass of the trimmed board (drag by hand, sound/loop sync, portrait clips) — after the board trim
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
- [ ] `clippilot ui` serves `dist/web`, which is only rebuilt by hand (`npm run web:build`) — was a month stale
  (pre-BT1) on 2026-12-21; build it as part of `ui` or warn when older than `web/src`
- [ ] **Bug:** `analyze` on a fresh project skips look fingerprints — `needsLook` is decided before the Gemini step
  creates moments (`src/cli/commands/analyze.ts:113`); workaround: run `analyze` again (no AI calls). Found on Lissabon
- [ ] Dead S1 motion code
- [ ] `npm run typecheck` doesn't cover `web/` (BT1 checked it by hand with `tsc -p web/tsconfig.json --noUnusedLocals`)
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
