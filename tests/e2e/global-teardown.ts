import { CoverageReport } from 'monocart-coverage-reports';
import { coverageEnabled, coverageOptions } from './coverage';
import { publishRun, RUN_ENV } from '../support/coverage-run';

/** Generate this run's LCOV in its own dir, then publish only the finished file. */
export default async function globalTeardown() {
  if (!coverageEnabled) return;
  const runId = process.env[RUN_ENV];
  if (!runId) throw new Error(`${RUN_ENV} is not set; global setup did not run`);
  await new CoverageReport(coverageOptions(runId)).generate();
  publishRun(runId);
}
