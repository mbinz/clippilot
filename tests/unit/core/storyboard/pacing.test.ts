import { describe, it, expect } from 'vitest';
import { pacingOf, DEFAULT_PACING } from '../../../../src/core/storyboard/pacing.js';
import { BriefSchema } from '../../../../src/core/storyboard/schema.js';

const base = { target_sec: 60, audience: 'family', mood: 'calm', must_have: [], ending: 'x' };

describe('pacingOf', () => {
  it('no brief / no pacing gives the defaults', () => {
    const d = { hold_sec: [2, 3], max_static_sec: 8, max_action_sec: 20 };
    expect(DEFAULT_PACING).toEqual(d);
    expect(pacingOf(null)).toEqual(d);
    expect(pacingOf(BriefSchema.parse(base))).toEqual(d);
  });

  it('partial pacing: the rest is defaulted', () => {
    expect(pacingOf(BriefSchema.parse({ ...base, pacing: { hold_sec: [0.8, 1.5] } })))
      .toEqual({ hold_sec: [0.8, 1.5], max_static_sec: 8, max_action_sec: 20 });
    expect(pacingOf(BriefSchema.parse({ ...base, pacing: { max_static_sec: 3 } })))
      .toEqual({ hold_sec: [2, 3], max_static_sec: 3, max_action_sec: 20 });
  });

  it('tolerates an unparsable pacing in a stored brief by using the defaults', () => {
    expect(pacingOf({ pacing: { hold_sec: [3, 1] } })).toEqual(DEFAULT_PACING);
  });

  it('schema rejects min > max and zero / negative values; a brief without pacing parses', () => {
    expect(BriefSchema.safeParse({ ...base, pacing: { hold_sec: [3, 1] } }).success).toBe(false);
    expect(BriefSchema.safeParse({ ...base, pacing: { hold_sec: [0, 1] } }).success).toBe(false);
    expect(BriefSchema.safeParse({ ...base, pacing: { max_static_sec: -1 } }).success).toBe(false);
    expect(BriefSchema.safeParse({ ...base, pacing: { max_action_sec: 0 } }).success).toBe(false);
    expect(BriefSchema.safeParse(base).success).toBe(true);
    expect(BriefSchema.safeParse({ ...base, pacing: { hold_sec: [1, 1] } }).success).toBe(true);
  });
});
