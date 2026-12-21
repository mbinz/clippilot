import { describe, it, expect } from 'vitest';
import { candidateGroups, flatOrder, rowEnd, afterUse, nextPanel, type PVTree, type CandidateGroups } from '../../../web/src/board/panelview.js';
import type { PoolMoment, PoolPanel } from '../../../web/src/board/pool.js';

const T0 = 1_700_000_000;
const mo = (id: number, o: Partial<PoolMoment> & { rec?: number; ev?: number; hidden?: boolean } = {}): PoolMoment => {
  const { rec, ev, hidden, ...rest } = o;
  return {
    id, clip_id: id, start_sec: 0, end_sec: 4, tier: 'solid', user_tier: null, role: 'action', shot: 'wide',
    status: 'proposed', seen: false,
    clip: { event_id: ev ?? 1, recorded_at: new Date((T0 + (rec ?? id * 100)) * 1000).toISOString(), hidden: hidden ?? false },
    ...rest,
  };
};
const filled = (id: number, moment_id: number): PoolPanel => ({ id, state: 'filled', source: 'user', moment_id, candidates: [] });
const choose = (id: number, cands: number[]): PoolPanel => ({ id, state: 'candidates', source: 'ai', moment_id: null, candidates: cands.map((c) => ({ id: c })) });
const gap = (id: number): PoolPanel => ({ id, state: 'gap', source: 'ai', moment_id: null, candidates: [] });
const tree = (...scenes: PoolPanel[][]): PVTree => ({ scenes: scenes.map((panels, i) => ({ id: 100 + i, event_id: 1, panels })) });
const idsOf = (r: { id: number }[]) => r.map((c) => c.id);

describe('candidateGroups', () => {
  const keys = (g: { groups: { key: string }[] }) => g.groups.map((x) => x.key);
  const items = (g: CandidateGroups, key: string) => idsOf(g.groups.find((x) => x.key === key)?.items ?? []);

  it('filled panel: Similar takes (nearest first), ★ from the event (by distance), More = the rest (by distance)', () => {
    const ms = [
      mo(1, { rec: 1000, similar_ids: [2, 3] }), mo(2, { rec: 5000 }), mo(3, { rec: 6000 }),
      mo(4, { rec: 9000, user_tier: 'hero' }), mo(5, { rec: 1100 }), mo(6, { rec: 3000 }), mo(7, { rec: 1200, tier: 'hero' }),
    ];
    const p = filled(1, 1);
    const g = candidateGroups(p, tree([p]), ms);
    expect(keys(g)).toEqual(['similar', 'star']);
    expect(items(g, 'similar')).toEqual([2, 3]);
    expect(items(g, 'star')).toEqual([7, 4]); // by distance to the panel moment
    expect(idsOf(g.more!.items)).toEqual([5, 6]);
    expect(g.more!.key).toBe('more');
    expect(g.moreOpen).toBe(false);
    expect(g.hidden).toBeNull();
  });

  it('CHOOSE panel: AI picks (the other candidates) come first; the first candidate is the left side and never offered', () => {
    const ms = [mo(20, { rec: 1000, similar_ids: [30] }), mo(21), mo(22), mo(30)];
    const p = choose(1, [20, 21, 22]);
    const g = candidateGroups(p, tree([p]), ms);
    expect(keys(g)).toEqual(['ai', 'similar']);
    expect(items(g, 'ai')).toEqual([21, 22]);
    expect(items(g, 'similar')).toEqual([30]);
    expect(g.groups[0].items.every((c) => c.group === 'ai')).toBe(true);
  });

  it('no moment appears twice across similar / ★ / more', () => {
    const ms = [mo(1, { rec: 100, similar_ids: [2] }), mo(2, { rec: 200, tier: 'hero' }), mo(3, { rec: 300 }), mo(4, { rec: 400, tier: 'hero' })];
    const p = filled(1, 1);
    const g = candidateGroups(p, tree([p]), ms);
    expect(items(g, 'similar')).toEqual([2]);
    expect(items(g, 'star')).toEqual([4]);
    expect(idsOf(g.more!.items)).toEqual([3]);
    expect(flatOrder(g, { more: true })).toEqual([2, 4, 3]);
  });

  it('a Similar takes group with no members stays as an empty group on a filled panel', () => {
    const ms = [mo(1, { rec: 100 }), mo(2, { rec: 200, tier: 'hero' })];
    const p = filled(1, 1);
    const g = candidateGroups(p, tree([p]), ms);
    expect(keys(g)).toEqual(['similar', 'star']);
    expect(items(g, 'similar')).toEqual([]);
  });

  it('never the own moment; rejected moments and hidden clips are not offered', () => {
    const ms = [mo(1, { rec: 100, similar_ids: [2, 3, 4, 5] }), mo(2, { status: 'rejected' }), mo(3, { hidden: true }), mo(4), mo(5, { similar_ids: [1] })];
    const p = filled(1, 1);
    const g = candidateGroups(p, tree([p]), ms);
    expect(items(g, 'similar')).toEqual([4, 5]);
  });

  it('same scene: moments of the scene other panels (filled or any CHOOSE candidate) are never offered, in any group', () => {
    const ms = [mo(1, { rec: 100, similar_ids: [2] }), mo(2, { rec: 200 }), mo(3, { rec: 300, tier: 'hero' }), mo(4, { rec: 400 }), mo(5, { rec: 500 })];
    const p1 = filled(1, 1);
    const g = candidateGroups(p1, tree([p1, filled(2, 2), choose(3, [3, 4])]), ms);
    expect(flatOrder(g, { more: true, hidden: true })).toEqual([5]);
  });

  it('CHOOSE own other candidates are still offered even if another same-scene panel uses a different one', () => {
    const ms = [mo(20), mo(21), mo(22)];
    const p1 = choose(1, [20, 21, 22]);
    const g = candidateGroups(p1, tree([p1, filled(2, 22)]), ms);
    expect(items(g, 'ai')).toEqual([21]);
  });

  it('used in another scene: offered with its mark in AI / similar / ★, left out of More', () => {
    const ms = [mo(1, { rec: 100, similar_ids: [2] }), mo(2, { rec: 200 }), mo(3, { rec: 300, tier: 'hero' }), mo(4, { rec: 400 })];
    const p1 = filled(1, 1);
    const g = candidateGroups(p1, tree([p1], [filled(2, 2), filled(3, 3), filled(4, 4)]), ms);
    expect(items(g, 'similar')).toEqual([2]);
    expect(g.groups[0].items[0].inPanel).toEqual({ panelId: 2, sceneIndex: 1, panelNo: 1 });
    expect(items(g, 'star')).toEqual([3]);
    expect(g.groups[1].items[0].inPanel).toEqual({ panelId: 3, sceneIndex: 1, panelNo: 2 });
    expect(g.more).toBeNull();
  });

  it('More is expanded from the start only when every group before it is empty', () => {
    const ms = [mo(1, { rec: 100 }), mo(2, { rec: 200 })];
    const p = filled(1, 1);
    const g = candidateGroups(p, tree([p]), ms);
    expect(g.moreOpen).toBe(true);
    expect(flatOrder(g, {})).toEqual([2]);
    const ms2 = [mo(1, { rec: 100, similar_ids: [3] }), mo(2, { rec: 200 }), mo(3, { rec: 300 })];
    const g2 = candidateGroups(p, tree([p]), ms2);
    expect(g2.moreOpen).toBe(false);
    expect(flatOrder(g2, {})).toEqual([3]);
    expect(flatOrder(g2, { more: true })).toEqual([3, 2]);
  });

  it('only the scene event is considered', () => {
    const ms = [mo(1, { rec: 100 }), mo(2, { ev: 2, tier: 'hero' }), mo(3, { ev: 1 })];
    const p = filled(1, 1);
    expect(flatOrder(candidateGroups(p, tree([p]), ms), { more: true })).toEqual([3]);
  });

  it('empty panel: look groups of >= 2 (groups with a ★ first, then by time), then Single takes; inside ★ first then time', () => {
    const ms = [
      mo(1, { rec: 100, look_group: 7 }), mo(2, { rec: 150, look_group: 7 }),
      mo(3, { rec: 500, look_group: 8 }), mo(4, { rec: 600, look_group: 8, tier: 'hero' }),
      mo(5, { rec: 50, look_group: 9 }), // alone in its group (others used / out): single
      mo(6, { rec: 70 }),
      mo(9, { rec: 10, look_group: 5 }), // used in the same scene: not offered, so group 5 does not exist
    ];
    const t = tree([gap(10), filled(11, 9)]);
    const g = candidateGroups(t.scenes[0].panels[0], t, ms);
    expect(g.groups.map((x) => [x.key, x.index, idsOf(x.items)])).toEqual([
      ['look', 1, [4, 3]],
      ['look', 2, [1, 2]],
      ['single', undefined, [5, 6]],
    ]);
    expect(g.more).toBeNull();
    expect(g.moreOpen).toBe(false);
  });

  it('empty panel: moments used in other scenes are left out', () => {
    const ms = [mo(1, { rec: 100 }), mo(2, { rec: 200 })];
    const t = tree([gap(10)], [filled(11, 1)]);
    const g = candidateGroups(t.scenes[0].panels[0], t, ms);
    expect(g.groups.flatMap((x) => idsOf(x.items))).toEqual([2]);
  });

  it('hidden: rejected moments that would belong to a group are left out and collected (clip-hidden ones vanish)', () => {
    const ms = [
      mo(1, { rec: 100, similar_ids: [2] }), mo(2, { status: 'rejected', rec: 200 }), mo(3, { status: 'rejected', rec: 150 }),
      mo(4, { hidden: true, status: 'rejected' }), mo(5, { rec: 300 }),
    ];
    const p = filled(1, 1);
    const g = candidateGroups(p, tree([p]), ms);
    expect(items(g, 'similar')).toEqual([]);
    expect(idsOf(g.hidden!.items)).toEqual([3, 2]); // by distance to the spot
    expect(g.hidden!.key).toBe('hidden');
    expect(flatOrder(g, { more: true })).toEqual([5]);
    expect(flatOrder(g, { more: true, hidden: true })).toEqual([5, 3, 2]);
  });

  it('hidden on an empty panel; none -> null', () => {
    const ms = [mo(1, { rec: 100 }), mo(2, { status: 'rejected' })];
    const t = tree([gap(10)]);
    const g = candidateGroups(t.scenes[0].panels[0], t, ms);
    expect(idsOf(g.hidden!.items)).toEqual([2]);
    expect(candidateGroups(t.scenes[0].panels[0], t, [mo(1)]).hidden).toBeNull();
  });

  it('unknown candidate ids are skipped', () => {
    const p = choose(1, [20, 99, 21]);
    expect(items(candidateGroups(p, tree([p]), [mo(20), mo(21)]), 'ai')).toEqual([21]);
  });
});

describe('rowEnd (index of the last panel of the row, where the view is inserted)', () => {
  it('full rows', () => {
    expect(rowEnd(0, 4, 10)).toBe(3);
    expect(rowEnd(3, 4, 10)).toBe(3);
    expect(rowEnd(4, 4, 10)).toBe(7);
  });
  it('last row is shorter', () => {
    expect(rowEnd(8, 4, 10)).toBe(9);
    expect(rowEnd(9, 4, 10)).toBe(9);
  });
  it('degenerate perRow behaves like 1 per row', () => {
    expect(rowEnd(2, 0, 5)).toBe(2);
  });
});

describe('afterUse', () => {
  const row = [{ id: 7 }, { id: 8 }];
  it('the previous moment becomes the right-hand candidate (swap back is one more use)', () => {
    expect(afterUse(5, row)).toBe(5);
  });
  it('no previous moment (empty panel): first candidate of the new row, or null', () => {
    expect(afterUse(null, row)).toBe(7);
    expect(afterUse(null, [])).toBeNull();
  });
});

describe('nextPanel (cut order, across scenes)', () => {
  const t = tree([filled(1, 1), filled(2, 2)], [], [filled(3, 3)]);
  it('next / previous inside a scene', () => {
    expect(nextPanel(t, 1, 1)).toBe(2);
    expect(nextPanel(t, 2, -1)).toBe(1);
  });
  it('crosses scenes (skipping empty ones)', () => {
    expect(nextPanel(t, 2, 1)).toBe(3);
    expect(nextPanel(t, 3, -1)).toBe(2);
  });
  it('null at the ends and for unknown panels', () => {
    expect(nextPanel(t, 3, 1)).toBeNull();
    expect(nextPanel(t, 1, -1)).toBeNull();
    expect(nextPanel(t, 99, 1)).toBeNull();
  });
});
