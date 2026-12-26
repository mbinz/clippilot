import { describe, it, expect, beforeEach } from 'vitest';
import { setup, setLook } from './_helpers.js';
import { draftWarnings, type RuleMoment } from '../../../../src/core/storyboard/rules.js';
import { DraftValidationError, type Draft } from '../../../../src/core/storyboard/schema.js';
import { HighlightRepository } from '../../../../src/db/repositories/highlight.repository.js';
import { TranscriptRepository } from '../../../../src/db/repositories/transcript.repository.js';

const mo = (id: number, o: Partial<RuleMoment> = {}): RuleMoment => ({
  id, status: 'proposed', look_group: null, tier: 'solid', user_tier: null, role: 'detail', event_id: 1, shot: 'medium', start_sec: 0, end_sec: 4, speed: 1,
  speech: null, jitter: { score: 0.2, band: 'locked' }, motion: { camera: 0, change: 0 }, shakes: [], ...o,
});
const shaky = { score: 3, band: 'shaky' as const };
const shake = (confidence: 'high' | 'low') => ({ start: 1, end: 1.5, peak_at: 1.2, strength: 40, jump_pct: 3, jump_px: 58, confidence, moving_scene: false });
const draft = (...ids: (number | undefined)[]): Draft => ({ scenes: [{ name: 'S', panels: ids.map((id, i) => ({ intent: `p${i}`, moment_id: id })) }] });
const brief = (must: number[]) => ({ target_sec: 60, audience: 'a', mood: '', ending: '', must_have: must.map((id) => ({ moment_id: id, text: 't' })) });

describe('draftWarnings - shaky moments', () => {
  it('shaky_alternative: a shaky moment used although a calmer one exists in its look group', () => {
    const w = draftWarnings(draft(1), [mo(1, { look_group: 7, jitter: shaky }), mo(2, { look_group: 7 }), mo(3, { look_group: 8 })], null);
    expect(w).toEqual([expect.objectContaining({ panel: { scene: 1, panel: 1 }, moment_id: 1, type: 'shaky_alternative', alternatives: [2] })]);
    expect(w[0]!.message).toMatch(/Moment 1.*shaky.*2/);
  });

  it('a calmer alternative is not shaky, has no high-confidence shake and is not rejected (low-confidence shakes are fine)', () => {
    const moments = [
      mo(1, { look_group: 7, jitter: shaky }),
      mo(2, { look_group: 7, jitter: shaky }),
      mo(3, { look_group: 7, shakes: [shake('high')] }),
      mo(4, { look_group: 7, status: 'rejected' }),
      mo(5, { look_group: 7, shakes: [shake('low')] }),
    ];
    const w = draftWarnings(draft(1), moments, null);
    expect(w[0]).toMatchObject({ type: 'shaky_alternative', alternatives: [5] });
  });

  it('no warning for a calm moment, or for a shaky one that is neither starred nor a must-have and has no alternative', () => {
    expect(draftWarnings(draft(1), [mo(1, { look_group: 7 }), mo(2, { look_group: 7 })], null)).toEqual([]);
    expect(draftWarnings(draft(1), [mo(1, { jitter: shaky })], null)).toEqual([]);
  });

  it('without fingerprints (look_group null everywhere) nothing counts as an alternative, even if others are calm', () => {
    const w = draftWarnings(draft(1), [mo(1, { jitter: shaky, user_tier: 'hero' }), mo(2), mo(3)], null);
    expect(w).toEqual([expect.objectContaining({ type: 'shaky_kept' })]);
  });

  it('shaky_kept: shaky, no calmer alternative, and starred', () => {
    const w = draftWarnings(draft(1), [mo(1, { jitter: shaky, user_tier: 'hero' })], null);
    expect(w).toEqual([expect.objectContaining({ moment_id: 1, type: 'shaky_kept' })]);
    expect(draftWarnings(draft(1), [mo(1, { jitter: shaky, tier: 'hero' })], null)).toHaveLength(1);
    expect(draftWarnings(draft(1), [mo(1, { jitter: shaky, tier: 'hero', user_tier: 'solid' })], null)).toEqual([]);
  });

  it('shaky_kept: shaky, no calmer alternative, and a brief must-have (by moment id)', () => {
    const w = draftWarnings(draft(1), [mo(1, { jitter: shaky })], brief([1]));
    expect(w).toEqual([expect.objectContaining({ type: 'shaky_kept' })]);
    expect(draftWarnings(draft(1), [mo(1, { jitter: shaky })], brief([5]))).toEqual([]);
  });

  it('with a calmer alternative it is shaky_alternative even when starred (never both)', () => {
    const w = draftWarnings(draft(1), [mo(1, { look_group: 7, jitter: shaky, user_tier: 'hero' }), mo(2, { look_group: 7 })], brief([1]));
    expect(w.map((x) => x.type)).toEqual(['shaky_alternative']);
  });

  it('names the panel by scene and panel number (1-based); panels without a moment are skipped', () => {
    const d: Draft = { scenes: [
      { name: 'A', panels: [{ intent: 'x', moment_id: 2 }] },
      { name: 'B', panels: [{ intent: 'gap' }, { intent: 'y', candidates: [1, 2] }, { intent: 'z', moment_id: 1 }] },
    ] };
    const w = draftWarnings(d, [mo(1, { jitter: shaky, user_tier: 'hero' }), mo(2)], null);
    expect(w).toHaveLength(1);
    expect(w[0]!.panel).toEqual({ scene: 2, panel: 3 });
  });
});

describe('draftWarnings - too long', () => {
  it('a moment playing longer than 8 s gets too_long', () => {
    const w = draftWarnings(draft(1, 2), [mo(1, { end_sec: 8 }), mo(2, { end_sec: 8.5 })], null);
    expect(w).toEqual([expect.objectContaining({ moment_id: 2, type: 'too_long', panel: { scene: 1, panel: 2 } })]);
    expect(w[0]!.message).toMatch(/8\.5 s/);
  });

  it('uses the played length (speed)', () => {
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 5, speed: 0.5 })], null)).toHaveLength(1);
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 12, speed: 1 })], null)).toHaveLength(1);
  });

  it('speech lifts the limit to 20 s', () => {
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 15, speech: 'hello' })], null)).toEqual([]);
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 21, speech: 'hello' })], null)).toHaveLength(1);
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 15, speech: '  ' })], null)).toHaveLength(1);
  });

  it('action (role action, frame change >= 0.03 or camera motion >= 2 %/s) lifts the limit to 20 s', () => {
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 15, role: 'action' })], null)).toEqual([]);
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 15, motion: { camera: 0, change: 0.03 } })], null)).toEqual([]);
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 15, motion: { camera: 2, change: 0 } })], null)).toEqual([]);
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 15, motion: { camera: 1.9, change: 0.029 } })], null)).toHaveLength(1);
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 25, role: 'action' })], null)).toHaveLength(1);
  });
});

const est = (id: number, o: Partial<RuleMoment> = {}) => mo(id, { role: 'establishing', shot: 'wide', ...o });
const weak = (id: number, o: Partial<RuleMoment> = {}) => mo(id, { role: 'reaction', shot: 'close', ...o });
const scenes = (...s: { event_id?: number; panels: (number | 'gap' | 'cand')[] }[]): Draft => ({
  scenes: s.map((x, i) => ({
    name: `S${i + 1}`, ...(x.event_id === undefined ? {} : { event_id: x.event_id }),
    panels: x.panels.map((p) => p === 'gap' ? { intent: 'gap' } : p === 'cand' ? { intent: 'c', candidates: [1, 2] } : { intent: 'p', moment_id: p }),
  })),
});

describe('draftWarnings - weak opener', () => {
  it('beach-day shape: weak opener, event has establishing moments (one in the scene last, one unused) -> alternatives, in-scene first', () => {
    const w = draftWarnings(draft(1, 2, 3), [weak(1), mo(2), est(3), est(2 + 100)], null);
    const opener = w.filter((x) => x.type === 'weak_opener');
    expect(opener).toEqual([expect.objectContaining({ panel: { scene: 1, panel: 1 }, moment_id: 1, type: 'weak_opener', alternatives: [3, 102] })]);
    expect(opener[0]!.message).toMatch(/Scene 1 opens with a reaction close shot \(moment 1\).*3, 102/);
  });

  it('opener establishing/wide or action/medium -> none; action/close -> warning (shot)', () => {
    expect(draftWarnings(draft(1), [est(1), est(2)], null)).toEqual([]);
    expect(draftWarnings(draft(1), [mo(1, { role: 'action', shot: 'medium' }), est(2)], null)).toEqual([]);
    const w = draftWarnings(draft(1), [mo(1, { role: 'action', shot: 'close' }), est(2)], null);
    expect(w).toEqual([expect.objectContaining({ type: 'weak_opener', alternatives: [2] })]);
  });

  it('role detail is weak, shot detail is weak', () => {
    expect(draftWarnings(draft(1), [mo(1, { role: 'detail', shot: 'medium' }), est(2)], null)).toHaveLength(1);
    expect(draftWarnings(draft(1), [mo(1, { role: 'action', shot: 'detail' }), est(2)], null)).toHaveLength(1);
  });

  it('weak opener but no establishing moment in the event -> none', () => {
    expect(draftWarnings(draft(1), [weak(1), mo(2)], null)).toEqual([]);
  });

  it('establishing moments of another event do not count; a rejected one is neither reason nor alternative', () => {
    expect(draftWarnings(draft(1), [weak(1), est(2, { event_id: 2 })], null)).toEqual([]);
    expect(draftWarnings(draft(1), [weak(1), est(2, { status: 'rejected' })], null)).toEqual([]);
    const w = draftWarnings(draft(1), [weak(1), est(2, { status: 'rejected' }), est(3)], null);
    expect(w[0]).toMatchObject({ type: 'weak_opener', alternatives: [3] });
  });

  it('those used in the scene first, then stars, then by id; at most 5', () => {
    const ms = [weak(1), est(10), est(11), est(12, { user_tier: 'hero' }), est(13), est(14), est(15), est(16), mo(9)];
    const w = draftWarnings(draft(1, 14, 9), ms, null);
    expect(w[0]!.alternatives).toEqual([14, 12, 10, 11, 13]);
  });

  it('establishing moments used in another scene of the draft are not offered (and alone are no reason to warn)', () => {
    const ms = [est(1), weak(2), est(3), est(4, { user_tier: 'hero' })];
    const w = draftWarnings(scenes({ panels: [1, 4] }, { panels: [2, 3] }), ms, null);
    expect(w).toEqual([expect.objectContaining({ panel: { scene: 2, panel: 1 }, type: 'weak_opener', alternatives: [3] })]);
    expect(draftWarnings(scenes({ panels: [1] }, { panels: [2] }), [est(1), weak(2)], null)).toEqual([]);
  });

  it('first panel gap or candidates -> none', () => {
    const ms = [weak(1), est(2)];
    expect(draftWarnings(scenes({ panels: ['gap', 1] }), ms, null)).toEqual([]);
    expect(draftWarnings(scenes({ panels: ['cand', 1] }), ms, null)).toEqual([]);
  });

  it('scene without event_id uses the first filled moment event; scene event_id wins when set', () => {
    const ms = [weak(1, { event_id: 5 }), est(2, { event_id: 5 }), est(3, { event_id: 6 })];
    expect(draftWarnings(scenes({ panels: [1] }), ms, null)).toEqual([expect.objectContaining({ type: 'weak_opener', alternatives: [2] })]);
    expect(draftWarnings(scenes({ event_id: 6, panels: [1] }), ms, null)).toEqual([expect.objectContaining({ type: 'weak_opener', alternatives: [3] })]);
    expect(draftWarnings(scenes({ panels: [1] }), [weak(1, { event_id: null }), est(2, { event_id: null })], null)).toEqual([]);
  });

  it('several scenes: each judged on its own with the right scene number', () => {
    const ms = [est(1), weak(2), weak(3, { event_id: 2 }), est(4, { event_id: 2 }), weak(5, { event_id: 3 })];
    const w = draftWarnings(scenes({ panels: [1, 2] }, { panels: [3] }, { panels: [5] }), ms, null);
    expect(w).toEqual([expect.objectContaining({ panel: { scene: 2, panel: 1 }, moment_id: 3, type: 'weak_opener', alternatives: [4] })]);
  });
});

describe('draftWarnings - similar repeat (SM5)', () => {
  const scenes = (...ss: number[][]): Draft => ({ scenes: ss.map((ids, k) => ({ name: `S${k}`, panels: ids.map((id, i) => ({ intent: `p${i}`, moment_id: id })) })) });
  // 1~2~3 similar by look (symmetric), 4 different
  const ms = [mo(1, { similar_ids: [2, 3] }), mo(2, { similar_ids: [1, 3] }), mo(3, { similar_ids: [1, 2] }), mo(4, { similar_ids: [] })];
  const rep = (w: ReturnType<typeof draftWarnings>) => w.filter((x) => x.type === 'similar_repeat');

  it('two similar moments in one scene, apart: one warning on the later panel naming both panels, not back to back', () => {
    const w = rep(draftWarnings(scenes([1, 4, 2]), ms, null));
    expect(w).toEqual([expect.objectContaining({ panel: { scene: 1, panel: 3 }, moment_id: 2, type: 'similar_repeat', back_to_back: false, alternatives: [1] })]);
    expect(w[0]!.message).toMatch(/panel 3 \(moment 2\).*panel 1 \(moment 1\)/);
    expect(w[0]!.message).not.toMatch(/back to back/);
  });

  it('adjacent similar moments are flagged stronger (back_to_back, message says so)', () => {
    const w = rep(draftWarnings(scenes([4, 1, 2]), ms, null));
    expect(w).toEqual([expect.objectContaining({ panel: { scene: 1, panel: 3 }, moment_id: 2, back_to_back: true })]);
    expect(w[0]!.message).toMatch(/back to back/i);
  });

  it('three members: each later one warns once, naming the nearest earlier similar panel; alternatives = the scene\'s other similar moments', () => {
    const w = rep(draftWarnings(scenes([1, 4, 2, 3]), ms, null));
    expect(w.map((x) => [x.panel.panel, x.back_to_back, x.alternatives])).toEqual([[3, false, [1, 3]], [4, true, [1, 2]]]);
    expect(w[1]!.message).toMatch(/panel 4 \(moment 3\).*panel 3 \(moment 2\)/);
  });

  it('none across scenes, none for unrelated moments, none without similar_ids, none for the same moment twice', () => {
    expect(rep(draftWarnings(scenes([1], [2]), ms, null))).toEqual([]);
    expect(rep(draftWarnings(scenes([1, 4]), ms, null))).toEqual([]);
    expect(rep(draftWarnings(scenes([1, 2]), [mo(1), mo(2)], null))).toEqual([]);
    expect(rep(draftWarnings(scenes([1, 1]), ms, null))).toEqual([]);
  });

  it('one-sided similarity still counts (the earlier moment lists the later one only)', () => {
    expect(rep(draftWarnings(scenes([1, 2]), [mo(1, { similar_ids: [2] }), mo(2, { similar_ids: [] })], null))).toHaveLength(1);
  });
});

describe('applyDraft warnings', () => {
  let t: ReturnType<typeof setup>;
  let cutId: number;
  let clipId: number;
  let m: number[];
  beforeEach(() => {
    t = setup();
    cutId = t.svc.createCut(t.projectId, 'Main').id;
    clipId = t.addClip({ fps: 60, duration: 60 }).id;
    m = t.addMoments(clipId, [{ start_sec: 1, end_sec: 5 }, { start_sec: 10, end_sec: 25 }, { start_sec: 30, end_sec: 40 }]);
  });

  it('returns warnings (long moment) and still applies the draft', () => {
    const res = t.svc.applyDraft(cutId, { scenes: [{ name: 'S', panels: [{ intent: 'a', moment_id: m[0] }, { intent: 'b', moment_id: m[1] }] }] }, { mode: 'replace' });
    expect(res.panels).toBe(2);
    expect(res.warnings).toEqual([expect.objectContaining({ panel: { scene: 1, panel: 2 }, moment_id: m[1], type: 'too_long' })]);
    expect(t.svc.getCut(cutId)!.totals.panels).toBe(2);
  });

  it('a draft without problems has an empty warnings list', () => {
    expect(t.svc.applyDraft(cutId, { scenes: [{ name: 'S', panels: [{ intent: 'a', moment_id: m[0] }] }] }, { mode: 'append' }).warnings).toEqual([]);
  });

  it('no warnings for panels the user placed and replace mode kept', () => {
    const scene = t.svc.addScene(cutId, 'Mine');
    const p = t.svc.addPanel(scene.id, { intent: 'mine' });
    t.svc.placeMoment(p.id, m[2]!); // 10 s moment, user-placed
    const res = t.svc.applyDraft(cutId, { scenes: [{ name: 'Mine', panels: [{ intent: 'a', moment_id: m[0] }] }] }, { mode: 'replace' });
    expect(res.panels).toBe(2);
    expect(res.warnings).toEqual([]);
  });

  it('similar_repeat from look fingerprints (stale ones count); the draft still applies', () => {
    setLook(t.db, m, (id) => (id === m[2] ? 1.5 : 0));
    t.db.prepare('UPDATE highlights SET end_sec = 4 WHERE id = ?').run(m[0]); // stale fingerprint
    const res = t.svc.applyDraft(cutId, { scenes: [{ name: 'S', panels: [{ intent: 'a', moment_id: m[0] }, { intent: 'b', moment_id: m[1], start_sec: 10, end_sec: 14 }] }] }, { mode: 'replace' });
    expect(res.warnings).toEqual([expect.objectContaining({ panel: { scene: 1, panel: 2 }, moment_id: m[1], type: 'similar_repeat', back_to_back: true })]);
    expect(t.svc.getCut(cutId)!.totals.panels).toBe(2);
  });

  it('judges the moment as applied: a trimmed range is the length', () => {
    const res = t.svc.applyDraft(cutId, { scenes: [{ name: 'S', panels: [{ intent: 'b', moment_id: m[1], start_sec: 10, end_sec: 14 }] }] }, { mode: 'replace' });
    expect(res.warnings).toEqual([]);
  });
});

describe('draft cut_out', () => {
  let t: ReturnType<typeof setup>;
  let cutId: number;
  let clipId: number;
  let m: number[];
  const errorsOf = (draft: unknown): string[] => {
    try { t.svc.applyDraft(cutId, draft, { mode: 'replace' }); } catch (e) { expect(e).toBeInstanceOf(DraftValidationError); return (e as DraftValidationError).errors; }
    throw new Error('expected DraftValidationError');
  };
  beforeEach(() => {
    t = setup();
    cutId = t.svc.createCut(t.projectId, 'Main').id;
    clipId = t.addClip({ fps: 60, duration: 60 }).id;
    m = t.addMoments(clipId, [{ start_sec: 2, end_sec: 12 }, { start_sec: 20, end_sec: 30 }]);
  });

  it('trims the moment, creates the sibling and its panel right behind; both are AI decisions', () => {
    const res = t.svc.applyDraft(cutId, { scenes: [{ name: 'S', panels: [
      { intent: 'wave', moment_id: m[0], cut_out: [5, 7] },
      { intent: 'next', moment_id: m[1] },
    ] }] }, { mode: 'replace' });
    expect(res).toMatchObject({ scenes: 1, panels: 3 });
    const panels = t.svc.getCut(cutId)!.scenes[0]!.panels;
    expect(panels.map((p) => [p.intent, p.start_sec, p.end_sec, p.source])).toEqual([
      ['wave', 2, 5, 'ai'], ['wave', 7, 12, 'ai'], ['next', 20, 30, 'ai'],
    ]);
    const hl = new HighlightRepository(t.db);
    expect(hl.protectionReasons(m[0]!)).toEqual([]);
    expect(hl.protectionReasons(panels[1]!.moment_id!)).toEqual([]);
    expect(t.svc.getCut(cutId)!.scenes[0]!.panels[1]!.moment!.split_of).toBe(m[0]);
  });

  it('with the panel\'s own start / end and speed: the cut applies to the range as drafted', () => {
    t.svc.applyDraft(cutId, { scenes: [{ name: 'S', panels: [{ intent: 'wave', moment_id: m[0], start_sec: 3, end_sec: 11, speed: 0.5, cut_out: [6, 8] }] }] }, { mode: 'replace' });
    const panels = t.svc.getCut(cutId)!.scenes[0]!.panels;
    expect(panels.map((p) => [p.start_sec, p.end_sec, p.speed])).toEqual([[3, 6, 0.5], [8, 11, 0.5]]);
    expect(new HighlightRepository(t.db).protectionReasons(panels[1]!.moment_id!)).toEqual([]);
  });

  it('is one undo step that restores both moments and panels', () => {
    t.svc.command(cutId, 'draft', () => t.svc.applyDraft(cutId, { scenes: [{ name: 'S', panels: [{ intent: 'wave', moment_id: m[0], cut_out: [5, 7] }] }] }, { mode: 'replace' }));
    t.svc.undo(cutId);
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM highlights').get()).toEqual({ n: 2 });
    expect(t.db.prepare('SELECT start_sec, end_sec, ai_start_sec, ai_end_sec FROM highlights WHERE id = ?').get(m[0])).toEqual({ start_sec: 2, end_sec: 12, ai_start_sec: 2, ai_end_sec: 12 });
    expect(t.svc.getCut(cutId)!.scenes).toEqual([]);
  });

  it('validation: needs moment_id, inside the moment, both parts >= 1 s, a user-touched moment is refused', () => {
    t.svc.trimMoment(m[1]!, 21, 30);
    const errors = errorsOf({ scenes: [{ name: 'S', panels: [
      { intent: 'a', moment_id: m[0], cut_out: [1, 5] },
      { intent: 'b', moment_id: m[0], cut_out: [2.5, 5] },
      { intent: 'c', moment_id: m[0], cut_out: [5, 11.5] },
      { intent: 'd', moment_id: m[0], cut_out: [7, 5] },
      { intent: 'e', moment_id: m[1], cut_out: [24, 26] },
      { intent: 'f', cut_out: [5, 6] },
      { intent: 'g', moment_id: m[0], start_sec: 4, end_sec: 10, cut_out: [3, 6] },
    ] }] });
    expect(errors).toHaveLength(7);
    expect(errors.join('\n')).toMatch(/panels\.0.*cut_out.*inside/);
    expect(errors.join('\n')).toMatch(/panels\.1.*at least 1/);
    expect(errors.join('\n')).toMatch(/panels\.2.*at least 1/);
    expect(errors.join('\n')).toMatch(/panels\.3.*before/);
    expect(errors.join('\n')).toMatch(/panels\.4.*protected/);
    expect(errors.join('\n')).toMatch(/panels\.5.*moment_id/);
    expect(errors.join('\n')).toMatch(/panels\.6.*inside/);
    expect(t.db.prepare('SELECT COUNT(*) AS n FROM highlights').get()).toEqual({ n: 2 });
  });
});

describe('draftWarnings - speech_cut (AF2)', () => {
  const cutM = (id: number, cut: 'start' | 'end' | 'both', o: Partial<RuleMoment> = {}) => mo(id, {
    speech_cut: cut, cut_sentences: { start: cut === 'end' ? null : 'Und dann sind wir losgefahren', end: cut === 'start' ? null : 'Das war der schönste Tag überhaupt und noch viel mehr Text dazu hier' }, ...o,
  });

  it('start / end / both: one warning naming the side and quoting the cut sentence (max 60 chars), no alternatives', () => {
    for (const side of ['start', 'end', 'both'] as const) {
      const w = draftWarnings(draft(1), [cutM(1, side)], null);
      expect(w).toEqual([expect.objectContaining({ panel: { scene: 1, panel: 1 }, moment_id: 1, type: 'speech_cut' })]);
      expect(w[0]!.alternatives).toBeUndefined();
      expect(w[0]!.message).toMatch(new RegExp(`Moment 1 cuts a sentence at its ${side}`));
      expect(w[0]!.message).toMatch(/extend the range to the sentence, trim before it, or pick another moment/);
    }
    const msg = draftWarnings(draft(1), [cutM(1, 'end')], null)[0]!.message;
    expect(msg).toContain('"…');
    const quoted = /"…(.*)…"/.exec(msg)![1]!;
    expect(quoted.length).toBeLessThanOrEqual(60);
  });

  it('no cut -> none; moment without transcript (speech_cut absent / null) -> none', () => {
    expect(draftWarnings(draft(1), [mo(1, { speech_cut: null })], null)).toEqual([]);
    expect(draftWarnings(draft(1), [mo(1)], null)).toEqual([]);
  });

  it('protected (user-touched) moment -> none', () => {
    expect(draftWarnings(draft(1), [cutM(1, 'start', { protected: true })], null)).toEqual([]);
  });
});

describe('applyDraft speech_cut warnings (AF2)', () => {
  let t: ReturnType<typeof setup>;
  let cutId: number;
  let m: number[];
  beforeEach(() => {
    t = setup();
    cutId = t.svc.createCut(t.projectId, 'Main').id;
    const clipId = t.addClip({ fps: 25, duration: 60 }).id;
    new TranscriptRepository(t.db).save(clipId, 'm', {
      language: 'de',
      segments: [{ start: 4, end: 8, text: 'Schau mal die Delfine.' }],
      words: [
        { start: 4, end: 5, text: 'Schau', p: 1 }, { start: 5, end: 5.5, text: 'mal', p: 1 },
        { start: 5.5, end: 6.5, text: 'die', p: 1 }, { start: 6.5, end: 8, text: 'Delfine.', p: 1 },
      ],
    });
    m = t.addMoments(clipId, [{ start_sec: 1, end_sec: 6 }, { start_sec: 20, end_sec: 25 }]);
  });
  const apply = (panel: object) => t.svc.applyDraft(cutId, { scenes: [{ name: 'S', panels: [panel] }] }, { mode: 'replace' }).warnings;

  it('a moment ending inside a sentence warns, quoting it', () => {
    const w = apply({ intent: 'a', moment_id: m[0] });
    expect(w).toEqual([expect.objectContaining({ type: 'speech_cut', moment_id: m[0] })]);
    expect(w[0]!.message).toMatch(/at its end/);
    expect(w[0]!.message).toContain('Schau mal die Delfine.');
  });

  it('a panel trim that removes the cut -> none; one that creates it -> warning', () => {
    expect(apply({ intent: 'a', moment_id: m[0], start_sec: 1, end_sec: 3.5 })).toEqual([]);
    expect(apply({ intent: 'a', moment_id: m[0], start_sec: 1, end_sec: 8.5 })).toEqual([]);
    expect(apply({ intent: 'a', moment_id: m[1] })).toEqual([]);
    expect(apply({ intent: 'a', moment_id: m[1], start_sec: 5, end_sec: 25 })).toEqual([expect.objectContaining({ type: 'speech_cut' })]);
  });

  it('a user-touched (confirmed) moment is not reported', () => {
    t.svc.confirmMoment(m[0]!);
    expect(apply({ intent: 'a', moment_id: m[0] })).toEqual([]);
  });
});

describe('draftWarnings - too long from the brief pacing', () => {
  const withPacing = (pacing: object) => ({ ...brief([]), pacing });
  it('a 4 s static moment: fine by default, too long with max_static_sec 3', () => {
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 4 })], null)).toEqual([]);
    const w = draftWarnings(draft(1), [mo(1, { end_sec: 4 })], withPacing({ max_static_sec: 3 }));
    expect(w).toEqual([expect.objectContaining({ moment_id: 1, type: 'too_long' })]);
    expect(w[0]!.message).toMatch(/limit 3 s; 20 s with speech or action/);
  });
  it('a 10 s static moment is fine with max_static_sec 12', () => {
    expect(draftWarnings(draft(1), [mo(1, { end_sec: 10 })], withPacing({ max_static_sec: 12 }))).toEqual([]);
  });
  it('the action limit comes from max_action_sec and the message carries it', () => {
    const m = mo(1, { end_sec: 10, speech: 'hello' });
    expect(draftWarnings(draft(1), [m], null)).toEqual([]);
    const w = draftWarnings(draft(1), [m], withPacing({ max_action_sec: 6 }));
    expect(w).toHaveLength(1);
    expect(w[0]!.message).toMatch(/limit 6 s/);
  });
});
