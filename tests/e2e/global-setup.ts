import { coverageEnabled } from './coverage';
import { newRunId, RUN_ENV, sweepStaleRuns } from '../support/coverage-run';

/** Give this run its own coverage accumulation dir (workers inherit the env var). */
export default async function globalSetup() {
  if (!coverageEnabled) return;
  sweepStaleRuns();
  process.env[RUN_ENV] = newRunId();
}
