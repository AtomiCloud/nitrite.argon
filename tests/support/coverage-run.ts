import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Run isolation for the e2e coverage tier. Every Playwright run accumulates in
 * its own directory `reports/e2e/.runs/<pid>-<time>`; only a finished LCOV
 * report is published to `reports/e2e/lcov.info` (written to a temp name, then
 * renamed). So an interrupted run leaves nothing the next run can read, and
 * overlapping runs never combine or delete each other's entries.
 */
export const COVERAGE_ROOT = join('reports', 'e2e');
export const RUN_ENV = 'PW_COVERAGE_RUN';

export function newRunId(pid: number = process.pid, now: number = Date.now()): string {
  return `${pid}-${now}`;
}

export function runDir(runId: string, root: string = COVERAGE_ROOT): string {
  return join(root, '.runs', runId);
}

function pidOf(runId: string): number {
  return Number(runId.split('-')[0]);
}

function alive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Remove accumulation dirs of interrupted runs (owner process gone). Never touches a live run's dir. */
export function sweepStaleRuns(root: string = COVERAGE_ROOT, isAlive: (pid: number) => boolean = alive): string[] {
  const runs = join(root, '.runs');
  if (!existsSync(runs)) return [];
  const removed: string[] = [];
  for (const id of readdirSync(runs)) {
    if (!isAlive(pidOf(id))) {
      rmSync(join(runs, id), { recursive: true, force: true });
      removed.push(id);
    }
  }
  return removed;
}

/** Publish a finished report atomically and drop this run's accumulation dir. */
export function publishRun(runId: string, root: string = COVERAGE_ROOT): boolean {
  const finished = join(runDir(runId, root), 'lcov.info');
  if (!existsSync(finished)) {
    rmSync(runDir(runId, root), { recursive: true, force: true });
    return false;
  }
  mkdirSync(root, { recursive: true });
  const tmp = join(root, `.lcov.info.${runId}.tmp`);
  copyFileSync(finished, tmp);
  renameSync(tmp, join(root, 'lcov.info'));
  rmSync(runDir(runId, root), { recursive: true, force: true });
  return true;
}
