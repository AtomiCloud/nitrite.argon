import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { newRunId, publishRun, runDir, sweepStaleRuns } from './coverage-run';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'argon-cov-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const seed = (id: string, files: Record<string, string>) => {
  const dir = runDir(id, root);
  mkdirSync(dir, { recursive: true });
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, name), body);
  return dir;
};

describe('e2e coverage run isolation (ARGON-R4-01)', () => {
  it('gives every run its own accumulation directory', () => {
    // Arrange
    const a = newRunId(100, 1);
    const b = newRunId(100, 2);
    const c = newRunId(200, 1);
    // Act
    const dirs = new Set([runDir(a, root), runDir(b, root), runDir(c, root)]);
    // Assert
    expect(dirs.size).toBe(3);
  });

  it('removes only interrupted runs and keeps a live run untouched', () => {
    // Arrange
    const live = newRunId(111, 1);
    const dead = newRunId(222, 1);
    const liveDir = seed(live, { 'cache.json': 'live entries' });
    const deadDir = seed(dead, { 'cache.json': 'stale entries' });
    // Act
    const removed = sweepStaleRuns(root, pid => pid === 111);
    // Assert
    expect(removed).toEqual([dead]);
    expect(existsSync(deadDir)).toBe(false);
    expect(readFileSync(join(liveDir, 'cache.json'), 'utf8')).toBe('live entries');
  });

  it('never lets an interrupted run leak entries into the next run or the published report', () => {
    // Arrange: a previous good report, then an interrupted run that never published
    mkdirSync(root, { recursive: true });
    writeFileSync(join(root, 'lcov.info'), 'GOOD-PREVIOUS');
    const interrupted = newRunId(333, 1);
    seed(interrupted, { 'cache.json': 'half-collected' });
    const next = newRunId(444, 2);
    // Act: next run starts (sweep), collects nothing from the dead run, finishes
    sweepStaleRuns(root, pid => pid === 444);
    const nextDir = seed(next, { 'lcov.info': 'NEXT-REPORT' });
    const published = publishRun(next, root);
    // Assert
    expect(existsSync(runDir(interrupted, root))).toBe(false);
    expect(published).toBe(true);
    expect(readFileSync(join(root, 'lcov.info'), 'utf8')).toBe('NEXT-REPORT');
    expect(existsSync(nextDir)).toBe(false);
  });

  it('leaves the previous report alone when a run produced no finished report', () => {
    // Arrange
    writeFileSync(join(root, 'lcov.info'), 'GOOD-PREVIOUS');
    const id = newRunId(555, 1);
    seed(id, { 'cache.json': 'entries but no report' });
    // Act
    const published = publishRun(id, root);
    // Assert
    expect(published).toBe(false);
    expect(readFileSync(join(root, 'lcov.info'), 'utf8')).toBe('GOOD-PREVIOUS');
    expect(existsSync(runDir(id, root))).toBe(false);
  });

  it('publishing one run never removes another overlapping run', () => {
    // Arrange
    const a = newRunId(601, 1);
    const b = newRunId(602, 1);
    seed(a, { 'lcov.info': 'A' });
    const otherDir = seed(b, { 'cache.json': 'B still collecting' });
    // Act
    publishRun(a, root);
    // Assert
    expect(readFileSync(join(otherDir, 'cache.json'), 'utf8')).toBe('B still collecting');
    expect(readFileSync(join(root, 'lcov.info'), 'utf8')).toBe('A');
  });
});
