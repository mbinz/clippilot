import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setup, setLook } from '../../storyboard/_helpers.js';
import { createCutRoutes } from '../../../../../src/core/server/routes/cuts.js';
import type { LookEmbedder } from '../../../../../src/core/look/index.js';

/** Stale look fingerprints (moment re-trimmed, e.g. by the CLI) are refreshed in the background when the board loads moments. */
describe('GET /projects/:id/moments refreshes stale look fingerprints', () => {
  let t: ReturnType<typeof setup>;
  let embedded: number;
  let fail: boolean;
  let m: number[];

  const embedder: LookEmbedder = {
    model: 'fake',
    embed: async (imgs) => {
      embedded++;
      if (fail) throw new Error('boom');
      return imgs.map(() => new Float32Array([1, 0]));
    },
  };
  const app = () => createCutRoutes(t.db, { look: { embedder, grab: async () => Buffer.from('x') } });
  const get = async (a: ReturnType<typeof app>) => {
    const res = await a.request(`/projects/${t.projectId}/moments`);
    expect(res.status).toBe(200);
    return ((await res.json()) as any).data as any[];
  };
  const row = (id: number) => t.db.prepare('SELECT * FROM highlights WHERE id = ?').get(id) as any;

  beforeEach(() => {
    t = setup();
    embedded = 0;
    fail = false;
    const clip = t.addClip({ duration: 60 }).id;
    m = t.addMoments(clip, [{ start_sec: 2, end_sec: 6 }, { start_sec: 10, end_sec: 14 }]);
    setLook(t.db, m);
  });

  it('answers at once with the stale vector as estimate, then recomputes it for the current range', async () => {
    t.db.prepare('UPDATE highlights SET start_sec = 3 WHERE id = ?').run(m[0]); // trimmed by the CLI
    const a = app();
    const rows = await get(a);
    expect(rows.find((r) => r.id === m[0]).similar_ids).toEqual([m[1]]);
    await vi.waitFor(() => expect(row(m[0]!)).toMatchObject({ look_model: 'fake', look_start_sec: 3, look_end_sec: 6 }));
    expect(row(m[1]!).look_model).toBe('test'); // fresh ones untouched
  });

  it('fresh fingerprints only: nothing is queued', async () => {
    await get(app());
    await new Promise((r) => setTimeout(r, 20));
    expect(embedded).toBe(0);
  });

  it('a moment that fails is not retried on every load (until its range changes again)', async () => {
    fail = true;
    t.db.prepare('UPDATE highlights SET start_sec = 3 WHERE id = ?').run(m[0]);
    const a = app();
    await get(a);
    await vi.waitFor(() => expect(embedded).toBe(1));
    await get(a);
    await get(a);
    await new Promise((r) => setTimeout(r, 20));
    expect(embedded).toBe(1);
    fail = false;
    t.db.prepare('UPDATE highlights SET start_sec = 4 WHERE id = ?').run(m[0]);
    await get(a);
    await vi.waitFor(() => expect(row(m[0]!)).toMatchObject({ look_start_sec: 4 }));
  });

  it('several loads while a refresh is pending queue the clip once', async () => {
    t.db.prepare('UPDATE highlights SET start_sec = 3 WHERE id = ?').run(m[0]);
    const a = app();
    await Promise.all([get(a), get(a), get(a)]);
    await vi.waitFor(() => expect(row(m[0]!).look_start_sec).toBe(3));
    await new Promise((r) => setTimeout(r, 20));
    expect(embedded).toBe(1);
  });
});
