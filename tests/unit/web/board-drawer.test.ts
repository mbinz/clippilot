import { describe, it, expect } from 'vitest';
import {
  starTarget, starLabel, rangeLabel, playLabel, storyMark,
  isValidTrim, shakeMarks, shakeLine, shakeFitLine, jitterLine, shakeHint, type ShakeInfo,
} from '../../../web/src/board/drawer.js';

describe('star', () => {
  it('starring an unstarred moment sets hero', () => {
    expect(starTarget({ tier: 'solid', ai_tier: 'solid' })).toBe('hero');
    expect(starTarget({ tier: 'filler', ai_tier: 'filler', user_tier: null })).toBe('hero');
  });
  it('unstar: back to the AI tier, or solid when the AI itself starred it', () => {
    expect(starTarget({ tier: 'hero', ai_tier: 'solid', user_tier: 'hero' })).toBeNull();
    expect(starTarget({ tier: 'hero', ai_tier: 'hero', user_tier: null })).toBe('solid');
  });
  it('re-starring an AI star that you removed clears your override', () => {
    expect(starTarget({ tier: 'solid', ai_tier: 'hero', user_tier: 'solid' })).toBeNull();
  });
  it('button label shows "yours" only when user_tier is set', () => {
    expect(starLabel({ tier: 'hero', user_tier: null })).toBe('★ Starred');
    expect(starLabel({ tier: 'hero', user_tier: 'hero' })).toBe('★ Starred · yours');
    expect(starLabel({ tier: 'solid', user_tier: null })).toBe('☆ Star');
  });
});

describe('rangeLabel', () => {
  const base = { start_sec: 1, end_sec: 4.5, ai_start_sec: 1, ai_end_sec: 4.5, speed: 1 };
  it('plain range', () => expect(rangeLabel(base, false)).toBe('1.0 s – 4.5 s'));
  it('speed shows the timeline length', () => {
    expect(rangeLabel({ ...base, speed: 0.5 }, false)).toBe('1.0 s – 4.5 s → 7.0 s at 50 %');
  });
  it('changed by you when in/out differ from the AI range; edit hint when editable', () => {
    expect(rangeLabel({ ...base, start_sec: 2 }, true)).toBe('2.0 s – 4.5 s · changed by you · drag the edges');
  });
});

describe('playLabel', () => {
  it('shows looping or playing on', () => {
    expect(playLabel(65, 120, false)).toBe('1:05 / 2:00 · looping');
    expect(playLabel(5, 120, true)).toBe('0:05 / 2:00 · playing on');
  });
});

describe('storyMark (bold in-story frame on a tile)', () => {
  it('yours = green with a check, AI = violet; scene·panel when in another scene', () => {
    expect(storyMark({ panelId: 1, sceneIndex: 0, panelNo: 3, source: 'user' }, 0)).toEqual({ tone: 'mine', badge: '✓ 3' });
    expect(storyMark({ panelId: 1, sceneIndex: 2, panelNo: 3, source: 'ai' }, 0)).toEqual({ tone: 'ai', badge: '3·3' });
    expect(storyMark({ panelId: 1, sceneIndex: 2, panelNo: 1, source: 'user' }, 0)).toEqual({ tone: 'mine', badge: '✓ 3·1' });
    expect(storyMark(undefined, 0)).toBeNull();
  });
});

describe('isValidTrim', () => {
  it('needs at least 0.5 s', () => {
    expect(isValidTrim(1, 1.5)).toBe(true);
    expect(isValidTrim(1, 1.4)).toBe(false);
  });
});

describe('shakes in the moment drawer [D-6]', () => {
  const k = (o: Partial<ShakeInfo> = {}): ShakeInfo => ({
    start: 4, end: 4.4, peak_at: 4.2, strength: 40, jump_pct: 2.9, jump_px: 58, confidence: 'high', moving_scene: false, ...o,
  });
  it('shakeMarks: ticks on the clip timeline for the shakes inside the visible range, in % of the clip', () => {
    const marks = shakeMarks([k(), k({ start: 20, end: 20.5, peak_at: 20.2 })], { a: 2, b: 8 }, 40);
    expect(marks).toHaveLength(1);
    expect(marks[0].left).toBeCloseTo(10, 6);
    expect(marks[0].width).toBeCloseTo(1, 6);
    expect(marks[0].low).toBe(false);
  });
  it('a shake partly inside the range counts; touching does not; low confidence is flagged; ticks are never invisibly thin', () => {
    expect(shakeMarks([k({ start: 1.8, end: 2.2 })], { a: 2, b: 8 }, 40)).toHaveLength(1);
    expect(shakeMarks([k({ start: 1.5, end: 2 })], { a: 2, b: 8 }, 40)).toHaveLength(0);
    expect(shakeMarks([k({ confidence: 'low' })], { a: 2, b: 8 }, 40)[0].low).toBe(true);
    expect(shakeMarks([k({ start: 4, end: 4.01 })], { a: 2, b: 8 }, 600)[0].width).toBeGreaterThanOrEqual(0.3);
  });
  it('no shakes / unmeasured clip -> no marks', () => {
    expect(shakeMarks(null, { a: 0, b: 5 }, 10)).toEqual([]);
    expect(shakeMarks(undefined, { a: 0, b: 5 }, 10)).toEqual([]);
    expect(shakeMarks([], { a: 0, b: 5 }, 10)).toEqual([]);
  });
  it('shakeLine: one quiet line per shake', () => {
    expect(shakeLine(k())).toBe('Shake 0:04.2 \u00b7 jump 3 % (58 px)');
    expect(shakeLine(k({ jump_pct: 0.64, jump_px: 12 }))).toBe('Shake 0:04.2 \u00b7 jump 0.6 % (12 px)');
    expect(shakeLine(k({ confidence: 'low' }))).toBe('Shake 0:04.2 \u00b7 jump 3 % (58 px) \u00b7 low confidence');
    expect(shakeLine(k({ confidence: 'low', moving_scene: true, peak_at: 75.04 }))).toBe('Shake 1:15.0 \u00b7 jump 3 % (58 px) \u00b7 low confidence \u2014 moving scene');
  });
  it('jitterLine: band and score, nothing when not measured', () => {
    expect(jitterLine({ score: 0.523, band: 'shaky' })).toBe('Jitter shaky \u00b7 0.52 %');
    expect(jitterLine(null)).toBeNull();
    expect(jitterLine(undefined)).toBeNull();
  });
});

describe('shakeHint (the small tile icon)', () => {
  const k = (confidence: 'high' | 'low'): ShakeInfo => ({ start: 1, end: 1.4, peak_at: 1.2, strength: 40, jump_pct: 3, jump_px: 58, confidence, moving_scene: false });
  it('nothing for a calm or unmeasured moment', () => {
    expect(shakeHint({ jitter: { score: 0.3, band: 'locked' }, shakes: [] })).toBeNull();
    expect(shakeHint({ jitter: { score: 1, band: 'stabilize' }, shakes: [k('low')] })).toBeNull();
    expect(shakeHint({ jitter: null, shakes: null })).toBeNull();
    expect(shakeHint({})).toBeNull();
  });
  it('a shaky band shows the icon with the jitter line', () => {
    expect(shakeHint({ jitter: { score: 3.2, band: 'shaky' }, shakes: [] })).toBe('Shaky \u00b7 Jitter shaky \u00b7 3.20 %');
  });
  it('a high-confidence shake shows the icon with the shake line (low confidence does not)', () => {
    expect(shakeHint({ jitter: { score: 0.5, band: 'locked' }, shakes: [k('low'), k('high')] })).toBe(`Shake \u00b7 ${shakeLine(k('high'))}`);
  });
  it('shaky and shake: both lines', () => {
    const h = shakeHint({ jitter: { score: 3.2, band: 'shaky' }, shakes: [k('high')] })!;
    expect(h).toContain('Jitter shaky');
    expect(h).toContain('Shake 0:01.2');
  });
  it('a shake the fit kept shows the icon with the reason, even when only low-confidence shakes remain', () => {
    expect(shakeHint({ jitter: { score: 0.5, band: 'locked' }, shakes: [k('low')], shake_status: 'kept', shake_note: 'the kiss is in the shake' }))
      .toBe('Shake \u00b7 Shake kept \u2014 the kiss is in the shake');
    expect(shakeHint({ jitter: { score: 0.5, band: 'locked' }, shakes: [], shake_status: 'fixed' })).toBeNull();
    expect(shakeHint({ shakes: [], shake_status: 'clean' })).toBeNull();
  });
});

describe('shakeFitLine (drawer)', () => {
  it('kept with the reason, trimmed out, nothing for clean / not checked', () => {
    expect(shakeFitLine({ shake_status: 'kept', shake_note: 'the kiss is in the shake' })).toBe('Shake kept \u2014 the kiss is in the shake');
    expect(shakeFitLine({ shake_status: 'kept', shake_note: null })).toBe('Shake kept');
    expect(shakeFitLine({ shake_status: 'fixed' })).toBe('Shake trimmed out');
    expect(shakeFitLine({ shake_status: 'clean' })).toBeNull();
    expect(shakeFitLine({ shake_status: null })).toBeNull();
    expect(shakeFitLine({})).toBeNull();
  });
});
