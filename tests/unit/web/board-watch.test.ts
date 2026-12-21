import { describe, it, expect } from 'vitest';
import { watchSeq, stepShot, whereLabel, cueKey, deckStep, stripThumbSize } from '../../../web/src/board/watch.js';
import type { BoardPanel, BoardScene } from '../../../web/src/board/types.js';

let id = 0;
const filled = (proxy: string | null = 'p.mp4', a = 1, b = 3, speed = 1): BoardPanel => ({
  id: ++id, scene_id: 0, position: 0, intent: 'i', state: 'filled', source: 'ai', clip_id: 7, moment_id: 70,
  start_sec: a, end_sec: b, speed, clip: { proxy_url: proxy, fps: 25 } as never, moment: null, candidates: [],
});
const gap = (): BoardPanel => ({ ...filled(), state: 'gap', clip_id: null, moment_id: null, start_sec: null, end_sec: null, clip: null });
const choose = (): BoardPanel => ({
  ...gap(), state: 'candidates',
  candidates: [{ id: 5, clip_id: 9, start_sec: 4, end_sec: 8, speed: 2, proxy_url: 'c.mp4', clip: { proxy_url: 'c.mp4' } } as never, { id: 6, clip_id: 10, start_sec: 0, end_sec: 1, speed: 1 } as never],
});
const scene = (sid: number, name: string, panels: BoardPanel[]): BoardScene => ({ id: sid, name, panels } as never);

describe('watchSeq', () => {
  const scenes = [
    scene(1, 'Beach day', [filled(), gap(), filled('x.mp4')]),
    scene(2, 'Dinner', [filled(null), choose(), filled()]),
  ];
  it('whole cut: skips gaps and panels without proxy; CHOOSE uses first candidate', () => {
    const seq = watchSeq(scenes);
    expect(seq.map((s) => [s.sceneIndex, s.panelIndex])).toEqual([[0, 0], [0, 2], [1, 1], [1, 2]]);
    const c = seq[2];
    expect(c.range).toEqual({ clipId: 9, a: 4, b: 8, speed: 2 });
    expect(c.src).toBe('c.mp4');
    expect(c.panelId).toBe(scenes[1].panels[1].id);
  });
  it('carries the clip fps (filled: panel clip; CHOOSE: first candidate clip), null when unknown', () => {
    const f = filled();
    (f.clip as { fps: number | null }).fps = 50;
    const c = choose();
    (c.candidates[0].clip as unknown as { fps: number }).fps = 30;
    const seq = watchSeq([scene(1, 'S', [f, c])]);
    expect(seq.map((x) => x.fps)).toEqual([50, 30]);
    const noFps = filled();
    (noFps.clip as { fps: number | null }).fps = null;
    expect(watchSeq([scene(1, 'S', [noFps])])[0].fps).toBeNull();
  });
  it('firstOfScene is true exactly at scene changes incl. the first item', () => {
    expect(watchSeq(scenes).map((s) => s.firstOfScene)).toEqual([true, false, true, false]);
  });
  it('one scene only', () => {
    const seq = watchSeq(scenes, 2);
    expect(seq.map((s) => s.sceneIndex)).toEqual([1, 1]);
    expect(seq[0].firstOfScene).toBe(true);
  });
  it('unknown scene or empty cut: empty', () => {
    expect(watchSeq(scenes, 99)).toEqual([]);
    expect(watchSeq([])).toEqual([]);
  });
});

describe('stepShot', () => {
  it('clamps at both ends', () => {
    expect(stepShot(0, -1, 5)).toBe(0);
    expect(stepShot(4, 1, 5)).toBe(4);
    expect(stepShot(2, 1, 5)).toBe(3);
    expect(stepShot(2, -1, 5)).toBe(1);
    expect(stepShot(0, 1, 0)).toBe(0);
  });
});

describe('whereLabel', () => {
  it('counts all panels of the scene, gaps included', () => {
    const scenes = [scene(1, 'Beach day', [filled(), gap(), filled()])];
    const item = watchSeq(scenes)[1];
    expect(whereLabel(item, scenes)).toBe('Beach day · shot 3 of 3');
  });
});

describe('cueKey', () => {
  it('same source + in point + speed = same key; anything else differs', () => {
    const [x, y] = watchSeq([scene(1, 'S', [filled('p.mp4', 1, 3), filled('p.mp4', 1, 5)])]);
    expect(cueKey(x)).toBe(cueKey(y));
    const [z] = watchSeq([scene(1, 'S', [filled('p.mp4', 2, 3)])]);
    expect(cueKey(z)).not.toBe(cueKey(x));
    const [w] = watchSeq([scene(1, 'S', [filled('q.mp4', 1, 3)])]);
    expect(cueKey(w)).not.toBe(cueKey(x));
  });
});

describe('deckStep (double-buffered Watch)', () => {
  it('first shot: loads in place on the active slot, cues the next shot in the other', () => {
    const s = deckStep({ active: 0, cued: null }, 'A', 'B');
    expect(s).toEqual({ play: 0, swap: false, cue: 1, cueKey: 'B', recue: true, deck: { active: 0, cued: 'B' } });
  });
  it('next shot already cued: swaps to the other slot and cues the one after in the freed slot', () => {
    const s = deckStep({ active: 0, cued: 'B' }, 'B', 'C');
    expect(s).toEqual({ play: 1, swap: true, cue: 0, cueKey: 'C', recue: true, deck: { active: 1, cued: 'C' } });
  });
  it('jump to a shot that is not cued: loads in place, keeps a still-valid cue', () => {
    const s = deckStep({ active: 1, cued: 'F' }, 'E', 'F');
    expect(s).toEqual({ play: 1, swap: false, cue: 0, cueKey: 'F', recue: false, deck: { active: 1, cued: 'F' } });
  });
  it('jump elsewhere: loads in place, re-cues the other slot', () => {
    const s = deckStep({ active: 1, cued: 'F' }, 'X', 'Y');
    expect(s).toMatchObject({ play: 1, swap: false, cue: 0, cueKey: 'Y', recue: true });
  });
  it('last shot: nothing to cue', () => {
    const s = deckStep({ active: 0, cued: 'Z' }, 'Z', null);
    expect(s).toEqual({ play: 1, swap: true, cue: 0, cueKey: null, recue: false, deck: { active: 1, cued: null } });
  });
});

describe('stripThumbSize', () => {
  it('fixed 16:9 pixel box (not derived from the poster image, which made Safari space thumbs apart)', () => {
    expect(stripThumbSize(52)).toEqual({ width: 92, height: 52 });
    expect(stripThumbSize(38)).toEqual({ width: 68, height: 38 });
  });
});
