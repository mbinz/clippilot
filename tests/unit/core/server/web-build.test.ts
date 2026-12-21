import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { webBuildNeeded, newestMtime } from '../../../../src/core/server/web-build.js';

describe('webBuildNeeded (F2)', () => {
  it('missing index -> needed', () => expect(webBuildNeeded(null, 100)).toBe(true));
  it('index older than the sources -> needed', () => expect(webBuildNeeded(100, 200)).toBe(true));
  it('index newer -> not needed', () => expect(webBuildNeeded(200, 100)).toBe(false));
  it('equal -> not needed', () => expect(webBuildNeeded(100, 100)).toBe(false));
});

describe('newestMtime (F2)', () => {
  it('finds the newest file in nested dirs; 0 for a missing or empty dir', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-'));
    fs.mkdirSync(path.join(dir, 'a', 'b'), { recursive: true });
    const f1 = path.join(dir, 'x.ts'), f2 = path.join(dir, 'a', 'b', 'y.ts');
    fs.writeFileSync(f1, '1'); fs.writeFileSync(f2, '2');
    fs.utimesSync(f1, 1000, 1000); fs.utimesSync(f2, 5000, 5000);
    expect(newestMtime(dir)).toBe(5000 * 1000);
    expect(newestMtime(path.join(dir, 'nope'))).toBe(0);
    expect(newestMtime(path.join(dir, 'a', 'b', 'empty-none'))).toBe(0);
  });
});
