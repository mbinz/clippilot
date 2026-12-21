import { describe, it, expect } from 'vitest';
import { cueAt, splitCue, cutMarks, subtitlesOn, toggleSubtitles, type Cue } from '../../../web/src/board/subtitles.js';

const c = (start: number, end: number, text: string): Cue => ({ start, end, text });

describe('cueAt', () => {
  const cues = [c(1, 3, 'a'), c(3, 5, 'b'), c(8, 9, 'c')];
  it('inside a sentence returns it', () => expect(cueAt(cues, 2)?.text).toBe('a'));
  it('start is inclusive', () => expect(cueAt(cues, 1)?.text).toBe('a'));
  it('t === end belongs to the next sentence', () => expect(cueAt(cues, 3)?.text).toBe('b'));
  it('between sentences, before first, after last, empty list: null', () => {
    expect(cueAt(cues, 6)).toBeNull();
    expect(cueAt(cues, 0.5)).toBeNull();
    expect(cueAt(cues, 9)).toBeNull();
    expect(cueAt([], 1)).toBeNull();
  });
});

describe('splitCue', () => {
  it('short sentence unchanged', () => {
    const x = c(0, 2, 'hello there');
    expect(splitCue(x)).toEqual([x]);
  });
  it('long sentence: chunks <= max, contiguous, covering [start,end), proportional', () => {
    const text = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen';
    const x = c(10, 20, text);
    const parts = splitCue(x, 40);
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(p.text.length).toBeLessThanOrEqual(40);
    expect(parts[0].start).toBe(10);
    expect(parts[parts.length - 1].end).toBeCloseTo(20, 9);
    for (let i = 1; i < parts.length; i++) expect(parts[i].start).toBeCloseTo(parts[i - 1].end, 9);
    expect(parts.map((p) => p.text).join(' ')).toBe(text);
    const total = parts.reduce((s, p) => s + p.text.length, 0);
    for (const p of parts) expect((p.end - p.start) / 10).toBeCloseTo(p.text.length / total, 6);
  });
  it('a single word longer than max stays one chunk', () => {
    const w = 'x'.repeat(100);
    expect(splitCue(c(0, 4, w))).toEqual([c(0, 4, w)]);
  });
  it('default max is 84', () => {
    const text = Array.from({ length: 30 }, () => 'word').join(' '); // 149 chars
    for (const p of splitCue(c(0, 10, text))) expect(p.text.length).toBeLessThanOrEqual(84);
  });
});

describe('cutMarks', () => {
  const x = c(2, 6, 'hello');
  it('prefix when started before a', () => expect(cutMarks(x, 3, 10)).toBe('…hello'));
  it('suffix when ends after b', () => expect(cutMarks(x, 0, 5)).toBe('hello…'));
  it('both', () => expect(cutMarks(x, 3, 5)).toBe('…hello…'));
  it('neither; ending exactly at b is not cut', () => {
    expect(cutMarks(x, 0, 10)).toBe('hello');
    expect(cutMarks(x, 2, 6)).toBe('hello');
  });
});

describe('subtitlesOn / toggleSubtitles', () => {
  const mem = (init?: string) => {
    const m = new Map<string, string>();
    if (init !== undefined) m.set('clippilot.subtitles', init);
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it('defaults to true', () => expect(subtitlesOn(mem())).toBe(true));
  it('toggles and persists', () => {
    const s = mem();
    expect(toggleSubtitles(s)).toBe(false);
    expect(subtitlesOn(s)).toBe(false);
    expect(toggleSubtitles(s)).toBe(true);
    expect(subtitlesOn(s)).toBe(true);
  });
  it('a broken stored value is true', () => expect(subtitlesOn(mem('garbage'))).toBe(true));
  it('throwing storage is true', () => {
    const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(subtitlesOn(bad)).toBe(true);
    expect(toggleSubtitles(bad)).toBe(false);
  });
});
