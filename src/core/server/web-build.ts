import fs from 'node:fs';
import path from 'node:path';

/** A rebuild is needed when the built index is missing or older than the newest web source. */
export function webBuildNeeded(indexMtimeMs: number | null, newestSrcMtimeMs: number): boolean {
  return indexMtimeMs === null || indexMtimeMs < newestSrcMtimeMs;
}

/** Newest mtime (ms) of any file under `dir`, recursively; 0 when the dir is missing or empty. */
export function newestMtime(dir: string): number {
  let newest = 0;
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return 0; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    const m = e.isDirectory() ? newestMtime(p) : fs.statSync(p).mtimeMs;
    if (m > newest) newest = m;
  }
  return newest;
}
