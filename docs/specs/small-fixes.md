# Small fixes — December 2026

Status: **specced 2026-12-21** (from the Lissabon run). One branch, one commit per fix, tests first.

## F1 — Fresh project gets no look fingerprints

`analyze` decides `needsLook` (`src/cli/commands/analyze.ts:113`) **before** the Gemini step creates the moments, so
on a project's first run it finds nothing to fingerprint and skips SigLIP; a second `analyze` fills them (Lissabon:
178 moments). Fix: decide (and create the embedder) after the analysis, from the moments that exist then.
**Test first:** analyze on clips with no moments yet, with a fake analysis client that creates moments and a fake
embedder → the new moments have fingerprints after the one run (pipeline-level test next to the existing
`tests/unit/core/analyze/pipeline.test.ts` cases; extract the decision into a testable function if needed).

## F2 — `clippilot ui` serves a stale board

`ui` serves `dist/web`, rebuilt only by `npm run web:build`; on 2026-12-21 it was a month old (pre-BT1). Fix: on
start, when `dist/web/index.html` is missing or older than the newest file under `web/src`, run the web build (as
`npm run web:build` does) before serving; if the build fails, print a yellow warning with the command and serve what
exists. Also: `web/tsconfig.tsbuildinfo` is tracked and changes on every build — untrack it (`git rm --cached`, add
to `.gitignore`). **Test first:** pure `webBuildNeeded(indexMtime | null, newestSrcMtime)` (missing, older, newer,
equal = not needed) and `newestMtime(dir)` on a temp dir.

## F3 — `npm run typecheck` covers `web/`

`typecheck` checks only the CLI/server; web type errors slip through (BT1 checked by hand). Fix: `typecheck` also
runs `tsc -p web/tsconfig.json --noEmit`. Fix any errors it finds (none expected). No test (config only).

## AF2 — Draft warning: cut-off speech

See [agent-fixes.md](agent-fixes.md) (AF2). Same branch.
