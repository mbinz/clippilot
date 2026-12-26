import type { SpeechCut } from '../transcribe/speech.js';
import type { Brief, Draft } from './schema.js';
import { DEFAULT_PACING, pacingOf } from './pacing.js';

/** The slice of a moment row (`StoryboardService.listMoments`) the draft rules look at. */
export interface RuleMoment {
  id: number;
  status: string;
  /** Look group (SM-7); null = alone or no fingerprint. */
  look_group: number | null;
  /** Similar moments by look (SM5, the board's "Similar takes"); absent = unknown. */
  similar_ids?: number[];
  tier: string;
  user_tier: string | null;
  role: string | null;
  /** Event the moment belongs to (`weak_opener`); absent / null = none. */
  event_id?: number | null;
  shot?: string | null;
  start_sec: number;
  end_sec: number;
  speed: number;
  speech: string | null;
  /** Which boundary cuts a spoken sentence (`speech_cut` warning); absent = unknown / no transcript. */
  speech_cut?: SpeechCut;
  /** The sentences cut at the start / end of the range (text). */
  cut_sentences?: { start: string | null; end: string | null };
  /** The user decided or edited this moment (confirmed, ★, own trim / speed): rules stay silent about it. */
  protected?: boolean;
  jitter: { score: number; band: string } | null;
  motion: { camera: number; change: number } | null;
  shakes: { confidence: string }[] | null;
}

export type DraftWarningType = 'shaky_alternative' | 'shaky_kept' | 'too_long' | 'weak_opener' | 'speech_cut' | 'similar_repeat';

export interface DraftWarning {
  /** 1-based scene and panel number in the draft. */
  panel: { scene: number; panel: number };
  moment_id: number;
  type: DraftWarningType;
  message: string;
  /**
   * Calmer moments of the same look group (`shaky_alternative`); establishing moments of the event (`weak_opener`);
   * the scene's other moments similar by look, panel order (`similar_repeat`).
   */
  alternatives?: number[];
  /** `similar_repeat`: the similar panel is the one right before (the stronger case). */
  back_to_back?: boolean;
}

/** Defaults only; the limits in force come from `pacingOf(brief)`. A moment longer than this (played) is too long ... */
export const MAX_PLAYED_SEC = DEFAULT_PACING.max_static_sec;
/** ... unless it carries speech or is an action moment, which may run this long. */
export const MAX_PLAYED_SEC_ACTION = DEFAULT_PACING.max_action_sec;
const ACTION_CHANGE = 0.03;
const ACTION_CAMERA = 2;

const isShaky = (m: RuleMoment): boolean => m.jitter?.band === 'shaky';
const isStar = (m: RuleMoment): boolean => (m.user_tier ?? m.tier) === 'hero';
const hasHighShake = (m: RuleMoment): boolean => !!m.shakes?.some((k) => k.confidence === 'high');
const isWeakOpener = (m: RuleMoment): boolean =>
  m.role === 'reaction' || m.role === 'detail' || m.shot === 'close' || m.shot === 'detail';
const isAction = (m: RuleMoment): boolean => m.role === 'action'
  || (m.motion?.change ?? 0) >= ACTION_CHANGE || (m.motion?.camera ?? 0) >= ACTION_CAMERA;

/**
 * Draft rules [D-7] as warnings (never errors): a shaky moment used although a calmer one of its look group
 * exists, a shaky moment kept because it is a ★ or a brief must-have, a moment playing too long. `moments` must be the
 * moments as applied (ranges, speed), so the lengths are the played ones. Only panels of the draft are judged.
 */
export function draftWarnings(draft: Draft, moments: RuleMoment[], brief: Brief | null): DraftWarning[] {
  const byId = new Map(moments.map((m) => [m.id, m]));
  const mustHave = new Set((brief?.must_have ?? []).flatMap((h) => (h.moment_id === undefined ? [] : [h.moment_id])));
  const pacing = pacingOf(brief);
  const warnings: DraftWarning[] = [];
  draft.scenes.forEach((scene, si) => scene.panels.forEach((panel, pi) => {
    const m = panel.moment_id === undefined ? undefined : byId.get(panel.moment_id);
    if (!m) return;
    const at = { scene: si + 1, panel: pi + 1 };
    const add = (type: DraftWarningType, message: string, alternatives?: number[]) =>
      warnings.push({ panel: at, moment_id: m.id, type, message, ...(alternatives ? { alternatives } : {}) });

    if (isShaky(m)) {
      const calmer = m.look_group === null ? [] : moments
        .filter((o) => o.id !== m.id && o.look_group === m.look_group && o.status !== 'rejected' && !isShaky(o) && !hasHighShake(o))
        .map((o) => o.id);
      if (calmer.length) {
        add('shaky_alternative', `Moment ${m.id} is shaky; calmer moment(s) of the same look exist: ${calmer.join(', ')}`, calmer);
      } else if (isStar(m) || mustHave.has(m.id)) {
        add('shaky_kept', `Moment ${m.id} is shaky but kept (${isStar(m) ? '★' : 'brief must-have'}) and has no calmer alternative`);
      }
    }

    if (m.speech_cut && !m.protected) {
      const quote = (t: string | null | undefined) => {
        const x = (t ?? '').trim();
        return x.length > 60 ? x.slice(0, 60) : x;
      };
      const quotes = [m.speech_cut !== 'end' ? quote(m.cut_sentences?.start) : '', m.speech_cut !== 'start' ? quote(m.cut_sentences?.end) : '']
        .filter((q) => q).map((q) => `"…${q}…"`).join(' / ');
      add('speech_cut', `Moment ${m.id} cuts a sentence at its ${m.speech_cut}${quotes ? ` (${quotes})` : ''}: extend the range to the sentence, trim before it, or pick another moment`);
    }

    const played = (m.end_sec - m.start_sec) / m.speed;
    const exempt = !!m.speech?.trim() || isAction(m);
    const limit = exempt ? pacing.max_action_sec : pacing.max_static_sec;
    if (played > limit + 1e-9) {
      add('too_long', `Moment ${m.id} plays ${Math.round(played * 10) / 10} s (limit ${limit} s${exempt ? '' : `; ${pacing.max_action_sec} s with speech or action`})`);
    }
  }));
  warnings.push(...similarRepeats(draft, byId));
  draft.scenes.forEach((scene, si) => {
    const first = scene.panels[0];
    const opener = first?.moment_id === undefined ? undefined : byId.get(first.moment_id);
    if (!opener || !isWeakOpener(opener)) return;
    const eventId = scene.event_id ?? opener.event_id ?? null;
    if (eventId === null) return;
    const idsOf = (s: Draft['scenes'][number]) => s.panels.flatMap((p) => (p.moment_id === undefined ? [] : [p.moment_id]));
    const used = new Set(idsOf(scene));
    const elsewhere = new Set(draft.scenes.filter((_, j) => j !== si).flatMap(idsOf));
    const rank = (m: RuleMoment): number => (used.has(m.id) ? 0 : isStar(m) ? 1 : 2);
    const establishing = moments
      .filter((o) => o.event_id === eventId && o.role === 'establishing' && o.status !== 'rejected' && !elsewhere.has(o.id))
      .sort((a, b) => rank(a) - rank(b) || a.id - b.id);
    if (!establishing.length) return;
    const alternatives = establishing.slice(0, 5).map((o) => o.id);
    const what = [opener.role === 'reaction' || opener.role === 'detail' ? opener.role : null, opener.shot === 'close' || opener.shot === 'detail' ? opener.shot : null]
      .filter((x) => x !== null).join(' ');
    warnings.push({
      panel: { scene: si + 1, panel: 1 }, moment_id: opener.id, type: 'weak_opener', alternatives,
      message: `Scene ${si + 1} opens with a ${what} shot (moment ${opener.id}); the event has establishing shots ${alternatives.join(', ')} — open with one (it may be from any time of day) or keep it on purpose`,
    });
  });
  return warnings;
}

/**
 * Soft take rule (SM5): within a scene, a panel whose moment looks like an earlier panel's moment (similar ids, either
 * direction) gets one `similar_repeat` warning naming the nearest earlier one; `back_to_back` when that is the panel
 * right before. The same moment twice is not this rule. Never refuses: a second take may show something new.
 */
function similarRepeats(draft: Draft, byId: Map<number, RuleMoment>): DraftWarning[] {
  const warnings: DraftWarning[] = [];
  const alike = (a: number, b: number): boolean => a !== b
    && (!!byId.get(a)?.similar_ids?.includes(b) || !!byId.get(b)?.similar_ids?.includes(a));
  draft.scenes.forEach((scene, si) => {
    const ids = scene.panels.map((p) => (p.moment_id !== undefined && byId.has(p.moment_id) ? p.moment_id : null));
    ids.forEach((id, pi) => {
      if (id === null) return;
      let prev = -1;
      for (let j = pi - 1; j >= 0; j--) if (ids[j] !== null && alike(id, ids[j]!)) { prev = j; break; }
      if (prev < 0) return;
      const other = ids[prev]!;
      const backToBack = prev === pi - 1;
      const alternatives = [...new Set(ids.filter((o, k): o is number => k !== pi && o !== null && alike(id, o)))];
      warnings.push({
        panel: { scene: si + 1, panel: pi + 1 }, moment_id: id, type: 'similar_repeat', back_to_back: backToBack, alternatives,
        message: backToBack
          ? `Scene ${si + 1}: panel ${pi + 1} (moment ${id}) and panel ${prev + 1} (moment ${other}) are similar takes back to back — drop one or move them apart`
          : `Scene ${si + 1}: panel ${pi + 1} (moment ${id}) looks like panel ${prev + 1} (moment ${other}) — similar takes; keep one unless this shows something new (other action / person / beat)`,
      });
    });
  });
  return warnings;
}
