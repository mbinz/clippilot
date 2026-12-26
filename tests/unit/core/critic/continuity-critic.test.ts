import { describe, it, expect } from 'vitest';
import { setup } from '../storyboard/_helpers.js';
import { HighlightRepository } from '../../../../src/db/repositories/highlight.repository.js';
import { buildContinuityPrompt, runContinuityCritic } from '../../../../src/core/critic/continuity-critic.js';
import type { StoryCriticClient } from '../../../../src/core/critic/story-critic.js';

function fixture() {
  const s = setup();
  const clip = s.addClip();
  const clip2 = s.addClip();
  // no timezone suffix = local time, so the expected strings do not depend on the machine's zone
  s.db.prepare('UPDATE clips SET recorded_at = ? WHERE id = ?').run('2026-08-10T14:00:00', clip.id);
  const ev = s.db.prepare("INSERT INTO events (project_id, name, source) VALUES (?, 'Beach day', 'time')").run(s.projectId).lastInsertRowid;
  s.db.prepare('UPDATE clips SET event_id = ? WHERE id = ?').run(ev, clip.id);
  const [m1] = s.addMoments(clip.id, [{ start_sec: 8, end_sec: 12, description: 'wave' }]);
  const [m2] = s.addMoments(clip2.id, [{ start_sec: 1, end_sec: 3, description: 'sand' }]);
  const cut = s.svc.createCut(s.projectId, 'Main');
  s.svc.setBrief(cut.id, { target_sec: 90, audience: 'family', mood: 'calm', must_have: [], ending: 'sunset on the pier' }, 'confirmed');
  const sc = s.svc.addScene(cut.id, 'Beach');
  const p1 = s.svc.addPanel(sc.id, { intent: 'opening wave', momentId: m1!, source: 'ai' });
  const p2 = s.svc.addPanel(sc.id, { intent: 'sand close-up', momentId: m2!, source: 'ai' });
  return { ...s, cut, sc, p1, p2 };
}

const good = (f: ReturnType<typeof fixture>) => JSON.stringify({
  findings: [{ id: 'F1', severity: 'should', kind: 'reorder', panel_id: f.p2.id, message: 'sand is before the swim', proposal: { position: 1 } }],
});

function fake(responses: string[]): StoryCriticClient & { calls: number } {
  const c = { calls: 0, async review() { return responses[Math.min(c.calls++, responses.length - 1)]!; } };
  return c;
}

describe('buildContinuityPrompt', () => {
  it('names the four checks in order and says the brief wins', () => {
    const f = fixture();
    const p = buildContinuityPrompt(f.svc.getCut(f.cut.id)!);
    const s = p.system.toLowerCase();
    const idx = ['story logic', 'people & look', 'cut matching', 'thread'].map((w) => s.indexOf(w));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    expect(s).toContain('the brief wins');
  });

  it('includes the brief, the recording time, the event and the proposal format', () => {
    const f = fixture();
    const p = buildContinuityPrompt(f.svc.getCut(f.cut.id)!);
    expect(p.user).toContain('sunset on the pier');
    expect(p.user).toMatch(/S1·P1.*recorded 2026-08-10T14:00:08.*event Beach day.*opening wave/);
    expect(p.user).toMatch(/S1·P2.*recorded unknown.*sand close-up/);
    for (const k of ['move_scene', 'cut_out', 'severity', 'panel_id']) expect(p.user).toContain(k);
  });
});

describe('runContinuityCritic', () => {
  const run = (f: ReturnType<typeof fixture>, client: StoryCriticClient) =>
    runContinuityCritic({ client, model: 'm', preview: '/p.mp4', tree: f.svc.getCut(f.cut.id)!, hl: new HighlightRepository(f.db), round: 2 });

  it('saves critic "continuity" with the round', async () => {
    const f = fixture();
    const r = await run(f, fake([good(f)]));
    expect(r).toMatchObject({ critic: 'continuity', cut_id: f.cut.id, round: 2 });
    expect(r.findings).toHaveLength(1);
  });

  it('retries invalid JSON and invalid ids, gives up after 3 attempts', async () => {
    const f = fixture();
    const c1 = fake(['nope', JSON.stringify({ findings: [{ id: 'F1', severity: 'must', kind: 'remove', panel_id: 99999, message: 'x' }] }), good(f)]);
    expect((await run(f, c1)).findings).toHaveLength(1);
    expect(c1.calls).toBe(3);
    const c2 = fake(['nope']);
    await expect(run(f, c2)).rejects.toThrow(/Continuity critic answer was invalid after 3 attempts/);
    expect(c2.calls).toBe(3);
  });
});
