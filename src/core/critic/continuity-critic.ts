import type { CutTree, MomentWithSpeech, PanelNode } from '../storyboard/service.js';
import type { HighlightRepository } from '../../db/repositories/highlight.repository.js';
import type { FindingsFile } from './findings.js';
import { ANSWER_FORMAT, panelTable, runCritic, type StoryCriticClient, type StoryPrompt } from './story-critic.js';

const SYSTEM = `You are a film editor checking the continuity of a rough cut of a personal travel / family film. You see the whole cut as one video. \
A small label like "S2·P3" (scene 2, panel 3) is burned into the top-left corner of every panel. Pacing, holds and trims are judged by other critics; \
you only judge whether the film holds together from shot to shot. Check, in this order:
1. Story logic: within a scene, time runs forward unless the brief wants otherwise (before -> after: dry -> wet after swimming, day -> sunset, \
arriving -> leaving, sandcastle built -> finished). Use the panels' recording times.
2. People & look: within a scene the same people keep the same clothes, hair, wet / dry, and weather and light match. \
A shot from another day that looks wrong in the scene is reported.
3. Cut matching: across each cut, screen direction of movement and gaze fit, match on action works, no jarring axis jump or jump cut \
(the same framing with a small time skip). This matters most in fast montages of the same action.
4. Thread: each scene leads into the next. Chapter and scene transitions, no loose ends, people do not appear out of nowhere.
The brief wins: a deliberate order from the brief (e.g. an ending moved out of date order, a prolog of landscapes from the whole trip) \
is not a continuity break. Only report real breaks a viewer would notice; prefer few, concrete findings over many vague ones. \
Every proposal must be concrete (new in/out time, a target scene, a panel to drop). Never invent ids: use only the ids in the panel table.`;

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** ISO local time (no zone suffix) of a moment's in point: the clip's `recorded_at` + start_sec, or `unknown`. */
export function recordingTime(recordedAt: string | null | undefined, startSec: number): string {
  const ms = Date.parse(recordedAt ?? '');
  if (Number.isNaN(ms)) return 'unknown';
  const d = new Date(ms + Math.round(startSec * 1000));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Brief + the story critic's panel table, with each panel's recording time and the clip's event added. */
export function buildContinuityPrompt(tree: CutTree): StoryPrompt {
  const extra = (p: PanelNode, m: MomentWithSpeech | null) => {
    if (!m) return '';
    const clip = p.clip && p.clip.id === m.clip_id ? p.clip : null;
    return ` | recorded ${recordingTime(clip?.recorded_at, m.start_sec)} | event ${clip?.event_name ?? 'none'}`;
  };
  const user = `Brief:\n${JSON.stringify(tree.brief ?? {}, null, 2)}\n\n` +
    `Panels in order (label | ids | clip in/out in clip seconds, speed, start time in the preview | description | speech said in it, when there is a transcript | ` +
    `recording time of the shot's start, local ISO, or unknown | the clip's event | intent):\n${panelTable(tree, extra).join('\n')}\n\n${ANSWER_FORMAT}`;
  return { system: SYSTEM, user };
}

export async function runContinuityCritic(o: {
  client: StoryCriticClient; model: string; preview: string; tree: CutTree; hl: HighlightRepository; round: number;
}): Promise<FindingsFile> {
  return runCritic({ ...o, critic: 'continuity', label: 'Continuity critic', prompt: buildContinuityPrompt(o.tree) });
}
