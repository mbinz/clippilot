# Agent fixes

Theme from the board trim grill (2026-12-20, [board-views.md](board-views.md)): the agent's known gaps get fixed in the
agent, not patched in the board. Slices: **AF1** story order (this file), then usability triage, ★ as a rule within a
similar group, re-draft of untouched panels (each grilled / specced when it's next).

## AF1 — Story order, not recording order

**Result (2026-12-20):** done — `weak_opener` in `rules.ts` (10 tests), the two skill blocks in
`~/.claude/skills/clippilot/SKILL.md`; 1393 tests. On a copy of Arrifana the AI original draft (cut 1) gets one
`weak_opener`, for Beach day, with alternatives 225, 246, 197, 204, 217 — 246 is the wide the user moved to the front.
Alternative order changed during the build (see Part 1). Next real check: Odeceixe end to end.

**Why.** The user's most frequent board edit on Arrifana was moving panels (~40 moves). The user's diagnosis: "the
original was basically just chronological order, but I also have establishing shots that I took later in the day."
The drafting instructions say nothing about order, and `moments list` returns rows in recording order, so Claude drafts
each scene in recording order.

Evidence: AI draft ("Main (original)", cut 1) vs the user's cut ("Main", cut 2):

| Scene | AI opener | AI order | What the user did |
|---|---|---|---|
| Cliffs of Arrifana | establishing wide | recording order | kept the opener |
| Beach day | **reaction close** (13:00, another time of day) | recording order; best wide (15:46) **last** | moved the 15:46 wide to the **front**, moved the close-up to another scene |
| Dolphin trip | action medium | recording order, wide last | kept (action opener, wide as closer) |
| Morning at the house | action medium | recording order | kept |
| Praia do Odeceixe | establishing wide | recording order | **front-loaded four establishing wides** |

So: recording order is fine as a default *inside* a beat; what's wrong is (a) opening on a weak shot when the event has an
establishing shot from any time of day, and (b) not gathering the "set the place" shots at the start. A wide at the
**end** is fine (it closes the scene), and an **action** opener is fine (in medias res). Five scenes is thin evidence;
the rule is a warning, never a refusal.

### Part 1 — code: draft warning `weak_opener`

In `src/core/storyboard/rules.ts`, next to `shaky_alternative` / `shaky_kept` / `too_long`:

- Applies per draft scene. The scene's **event** = `scene.event_id`, else the `event_id` of its first filled panel's
  moment; no event → no warning.
- The **opener** is the scene's first panel. Only a **filled** first panel is judged (a `gap` or `candidates` first
  panel → no warning).
- The opener is **weak** when its moment's `role` is `reaction` or `detail`, or its `shot` is `close` or `detail`.
  Role `establishing` or `action` with shot `wide` / `medium` is never weak.
- Warn only when the scene's event has at least one moment with `role: 'establishing'` that is not rejected (the moments
  passed in are already without hidden clips / rejected rows, but check `status !== 'rejected'` as the shaky rule does).
- Warning: `{panel: {scene: N, panel: 1}, moment_id, type: 'weak_opener', message, alternatives}`.
  - `alternatives` = the event's establishing moments **not used in another scene of the draft**, at most 5, ordered:
    those already used in this scene first (moving one up is the cheapest fix), then ★ (`user_tier ?? tier` = hero),
    then by id. (Changed during the build: ★ first pushed the scene's own wides out of the top 5 on Arrifana, and
    "Beach day" shares its event with "Cliffs", whose wides were offered.)
  - `message` e.g. `Scene 2 opens with a reaction close shot (moment 272); the event has establishing shots 246, 225 —
    open with one (it may be from any time of day) or keep it on purpose`.
- `RuleMoment` gains `event_id?: number | null` and `shot: string | null` (optional where needed so existing test
  helpers still type-check; `MomentRow` from `listMoments` already carries both). `DraftWarningType` gains
  `'weak_opener'`.
- No other behaviour changes: existing warnings, `cut apply` (never refuses for warnings), review loop.

**Tests first** (`tests/unit/core/storyboard/draft-rules.test.ts`, new `describe('draftWarnings - weak opener')`; extend
the `mo` helper with `event_id` / `shot` defaults):
- Beach-day shape: opener `reaction` / `close`, the event has establishing moments (one in the scene at the last
  position, one unused) → one `weak_opener` on `{scene: 1, panel: 1}` with both as alternatives, the in-scene one first.
- Opener `establishing` / `wide` → none. Opener `action` / `medium` → none. Opener `action` / `close` → warning (shot).
- Opener weak but the event has no establishing moment → none.
- Establishing moments of **another** event don't count; a rejected establishing moment is neither a reason nor an
  alternative.
- ★ establishing moments are listed first; at most 5 alternatives.
- First panel `gap` or `candidates` → none.
- Scene without `event_id` uses the first filled moment's event.
- Several scenes: scene numbers are right, each scene judged on its own.
- The existing shaky / too-long cases still pass unchanged.

### Part 2 — instructions: the drafting rules say how to order a scene

The clippilot skill lives outside the repo (`~/.claude/skills/clippilot/SKILL.md`; L0 moves it into the repo later).
Edit it there; the implementer may touch this one file outside the repo, nothing else.

In **"Rules when drafting"**, add after the `dup_group` bullet:

```
- **Story order, not recording order.** `moments list` comes in recording order; that is a default inside a beat, not
  the scene's order. Build each scene in beats: set the place (establishing wides; pick the best ones of the event, from
  any time of day — the best wide is often shot last), then the action, the reactions to it, and a close. Open on an
  establishing shot or straight into action; never on a close-up, detail or reaction. A wide at the end may close the
  scene. Inside a beat keep recording order unless the story needs otherwise.
```

In **"Draft warnings"**, add: `` `weak_opener`: the scene opens on a close-up, detail or reaction although the event has
establishing shots (`alternatives`, ★ first): open with one, or tell the user why the opener stays. ``

Cut critic: unchanged (its "establishing shot in the middle" check stays as it is).

**Done when:** `npm run typecheck && npm run test:all` green; the skill text is in place; on a scratch copy of Arrifana
(never the real project) the AI original draft (cut 1, read with `cut show --json`, turned into draft JSON with
`moment_id` / `event_id`) applied into a new cut with `cut apply` reports `weak_opener` for **Beach day only** (not
Cliffs, Dolphin trip, Morning, Odeceixe). The real test is the Odeceixe end-to-end run: count the panel moves the user
still makes.


## AF2 — Draft warning: cut-off speech (2026-12-21)

**Why:** the skill tells the agent to avoid moments with `speech_cut`, but nothing checks it after `cut apply` (the
shake and opener rules do have warnings). From the Lissabon review: "is the edit trying to have a clean transcript?"

**Behaviour:** `draftWarnings` reports `speech_cut` for a filled panel whose moment — with the range it has **after**
the draft is applied (a panel's `start_sec` / `end_sec` count) — has a spoken sentence crossing its start, end or both
(same rule as `speech_cut` in `moments list`, `src/core/transcribe/speech.ts`). Message: "Moment X cuts a sentence at
its start / end / both ("…<the cut sentence, max 60 chars>…"): extend the range to the sentence, trim before it, or
pick another moment". `alternatives`: none. Not reported for user-touched (protected) moments. Warnings stay advice.
The skill's "Draft warnings" paragraph gets one sentence on it (done by the planner, the skill is outside the repo).

**Tests first** (`tests/unit/core/storyboard/draft-rules.test.ts`): sentence crossing start / end / both → warning
with the right side; sentence fully inside or outside → none; a panel trim that makes the cut disappear → none, one
that creates it → warning; protected moment → none; moment without transcript → none.

## AF3 — Pacing from the brief (2026-12-26)

**Why:** the hold-length rules are fixed numbers in five places (cut critic skill "2–3 s", story critic prompt "~3 s",
draft warning `too_long` 8 s / 20 s, clippilot skill "aim for 2–3 s", analysis 2–8 s moments). They compete with the
brief: Portugal Main asked for "1,5–3 s" montages and came out at 3.6 s per panel. The user wants to prompt "rather
short" or "rather long" per cut, and no critic may override that. Decision (user, 2026-12-26): **the brief wins, the
current numbers are only the default** when the brief says nothing. Analysis moment lengths (2–8 s) stay; drafts can
trim and widen.

**Behaviour:**
- `BriefSchema` gets an optional `pacing: { hold_sec?: [min, max], max_static_sec?, max_action_sec? }` (all played
  seconds, > 0, `min <= max`). `hold_sec` = typical length of a static / silent shot; `max_static_sec` = a static /
  silent shot longer than this is too long; `max_action_sec` = the same for speech / action moments.
- `pacingOf(brief | null)` in `src/core/storyboard/pacing.ts` fills the gaps with the defaults: `hold_sec [2, 3]`,
  `max_static_sec 8`, `max_action_sec 20` (the old `MAX_PLAYED_SEC` / `MAX_PLAYED_SEC_ACTION`, which become the
  defaults there).
- `draftWarnings` `too_long` uses `pacingOf(brief)`: limits and the message ("limit X s; Y s with speech or action")
  come from the brief.
- Story critic: the system prompt's hold rule takes its number from `pacingOf(tree.brief)` (`hold_sec[1]`, "a still
  image longer than ~X s without speech or action") and says the brief's pacing and notes win over any general rule
  of thumb; it never proposes a trim only to reach a "usual" length the brief does not ask for.
- `critic context` output gets top-level `pacing` (the resolved values) so the cut critic reads its numbers there.
- Skills (outside the repo, done by the planner): cut-critic rule 1 and the clippilot length rule read `pacing` /
  the brief instead of fixed numbers; the brief format in the clippilot skill lists `pacing`.

**Tests first:**
- `tests/unit/core/storyboard/pacing.test.ts`: no brief / no pacing → defaults; partial pacing → the rest defaulted;
  schema rejects `min > max`, zero / negative values; a brief without `pacing` still parses.
- `draft-rules.test.ts`: a 4 s static moment → no `too_long` by default, `too_long` with `max_static_sec: 3`; a 10 s
  static moment → none with `max_static_sec: 12`; action limit from `max_action_sec`; message carries the brief's
  numbers.
- `story-critic.test.ts`: prompt carries "~3 s" without pacing, "~1.5 s" with `hold_sec [0.8, 1.5]`, and the
  "brief wins" sentence.
- critic context test: `pacing` present and resolved.

**Done when:** all of the above green, `npm run typecheck && npm run test:all` green.

## AF4 — Continuity critic (2026-12-26)

**Why:** the cut critic judges single panels from stills, and the story critic judges pacing, order and scene membership.
Nobody checks that the film holds together from shot to shot. This matters more with fast multi-angle montages (Portugal
v2: 296 panels, many ~1 s). User decisions (2026-12-26): a **separate** critic; it checks all four areas below;
its findings work like the other critics' (concrete proposals, the review loop applies must / should as AI edits, every
edit undoable).

**What it checks** (system prompt, in this order):
1. **Story logic:** within a scene, time runs forward unless the brief wants otherwise (before → after: dry → wet after
   swimming, day → sunset, arriving → leaving, sandcastle built → finished). Uses the panels' recording times.
2. **People & look:** within a scene the same people keep the same clothes, hair, wet / dry, and weather and light
   match. A shot from another day that looks wrong in the scene is reported.
3. **Cut matching:** across each cut, screen direction of movement and gaze fit, match on action works, no jarring axis
   jump or jump cut (the same framing with a small time skip). This matters most in fast montages of the same action.
4. **Thread:** each scene leads into the next. Chapter and scene transitions, no loose ends, people do not appear out
   of nowhere.
The brief wins: a deliberate order from the brief (e.g. an ending moved out of date order, a prolog of landscapes from
the whole trip) is not a continuity break. Only report real breaks a viewer would notice. Prefer few, concrete findings.

**Behaviour:**
- `CRITICS` gets `'continuity'`. Findings files, `critic show | resolve | summary | list` work for it unchanged.
- `src/core/critic/continuity-critic.ts`: `buildContinuityPrompt(tree, …)` returns `{system, user}`. The user part is
  the brief plus the same panel table as the story critic, plus each panel's **recording time** (the clip's
  `recorded_at` + the moment's in point, ISO local time, or `unknown`) and the clip's event. Share the panel-table code
  with `buildStoryPrompt` instead of copying it. The story prompt output must stay byte-identical (its tests stay
  unchanged). The answer format and `PROPOSAL_FORMAT` are the same as the story critic's.
- Running it: share the run loop (validate with `parseFindings`, up to 3 attempts) and the Gemini client with the story
  critic. Generalise `runStoryCritic` into a runner that takes the critic name and the prompt, and keep
  `runStoryCritic`'s behaviour.
- CLI `clippilot critic continuity [--cut <id>] [--yes] [--round <n>] [--json]`: same flow as `critic story`. It renders
  or reuses the preview, prints the cost estimate and exits 2 without `--yes`, and with `--yes` uploads, reviews and
  saves the findings file. Same model config (`story_critic_model`).

**Tests first:**
- `tests/unit/core/critic/continuity-critic.test.ts`: the prompt names the four checks and "the brief wins"; the panel
  table carries the recording time (and `unknown` without one) and the event; the brief is included. The runner saves
  `critic: 'continuity'`, retries invalid JSON / invalid ids, and gives up after 3 attempts (fake client, as in the story
  critic tests).
- `findings` tests: a `continuity` findings file parses and is listed and summarised.
- CLI test (if the story command has one, mirror it): without `--yes` it exits 2 with an estimate.
- The story critic tests stay unchanged and green.

**Skill (outside the repo, done by the planner):** the review-loop skill runs the continuity critic in round 1 and the
final round, next to the story critic. One cost OK covers both. Merge rule: conflicting order proposals → the smaller
change.

**Done when:** all of the above green, `npm run typecheck && npm run test:all` green.
