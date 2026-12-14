import { CoverageReport } from 'monocart-coverage-reports';
import { coverageEnabled, coverageOptions } from './coverage';

/** Merge the per-test V8 entries of this run into reports/e2e/lcov.info. */
export default async function globalTeardown() {
  if (!coverageEnabled) return;
  await new CoverageReport(coverageOptions).generate();
}
