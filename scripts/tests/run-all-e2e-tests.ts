/**
 * Comprehensive Opaque-Box E2E Test Suite Runner
 * TridentPDF Document Engineering Platform
 *
 * Executes Tiers 1-4 covering all 17 features from PROJECT.md § Feature Inventory.
 * Reports pass/fail statistics with tabular summaries and exits with code 0 on pass, 1 on fail.
 */

import { TestCase, TestResult, FeatureId, TestTier, FEATURE_TITLES, TierSummary, FeatureSummary } from './types';
import { tier1Tests } from './tier1-feature-coverage.test';
import { tier2Tests } from './tier2-boundary-corner.test';
import { tier3Tests } from './tier3-cross-feature.test';
import { tier4Tests } from './tier4-real-world.test';

// Map features to Milestones for progressive verification
export const FEATURE_MILESTONE_MAP: Record<FeatureId, string> = {
  F1: 'M1',
  F2: 'M1',
  F3: 'M1',
  F4: 'M1',
  F5: 'M2',
  F6: 'M2',
  F7: 'M2',
  F8: 'M2',
  F9: 'M3',
  F10: 'M3',
  F11: 'M3',
  F12: 'M3',
  F13: 'M3',
  F14: 'M3',
  F15: 'M4',
  F16: 'M4',
  F17: 'M4',
};

const allTests: TestCase[] = [
  ...tier1Tests,
  ...tier2Tests,
  ...tier3Tests,
  ...tier4Tests,
];

// Parse CLI flags
const args = process.argv.slice(2);
const tierArg = args.find((a) => a.startsWith('--tier='));
const featureArg = args.find((a) => a.startsWith('--feature='));
const milestoneArg = args.find((a) => a.startsWith('--milestone='));
const verbose = args.includes('--verbose') || args.includes('-v');
const bail = args.includes('--bail');

let filterTier: number | null = tierArg ? parseInt(tierArg.split('=')[1], 10) : null;
let filterFeature: string | null = featureArg ? featureArg.split('=')[1].toUpperCase() : null;
let filterMilestone: string | null = milestoneArg ? milestoneArg.split('=')[1].toUpperCase() : null;

async function runTestSuite() {
  const startTime = Date.now();
  console.log('========================================================================');
  console.log('       TRIDENTPDF COMPREHENSIVE OPAQUE-BOX E2E TEST SUITE RUNNER       ');
  console.log('========================================================================');
  console.log(`Discovered ${allTests.length} total test cases across 4 tiers and 17 features.`);
  if (filterTier) console.log(`[Filter Active] Running only Tier ${filterTier}`);
  if (filterFeature) console.log(`[Filter Active] Running only Feature ${filterFeature}`);
  if (filterMilestone) console.log(`[Filter Active] Running only Milestone ${filterMilestone}`);
  console.log('------------------------------------------------------------------------\n');

  // Filter tests based on CLI arguments
  const testsToRun = allTests.filter((test) => {
    if (filterTier && test.tier !== filterTier) return false;
    if (filterFeature && test.feature !== filterFeature) return false;
    if (filterMilestone && FEATURE_MILESTONE_MAP[test.feature] !== filterMilestone) return false;
    return true;
  });

  if (testsToRun.length === 0) {
    console.error('❌ No tests matched the specified filter criteria.');
    process.exit(1);
  }

  const results: TestResult[] = [];
  let passedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < testsToRun.length; i++) {
    const test = testsToRun[i];
    const testStart = Date.now();
    let status: 'PASS' | 'FAIL' = 'PASS';
    let errorMessage: string | undefined;
    let stackTrace: string | undefined;

    try {
      await test.run();
      passedCount++;
      if (verbose) {
        console.log(`  ✅ [${test.id}] (${test.feature}) ${test.name} (${Date.now() - testStart}ms)`);
      }
    } catch (err: any) {
      status = 'FAIL';
      failedCount++;
      errorMessage = err?.message || String(err);
      stackTrace = err?.stack;
      console.log(`  ❌ [${test.id}] (${test.feature}) ${test.name}`);
      console.log(`     Error: ${errorMessage}`);
      if (bail) {
        console.error('\n[Bail Triggered] Halting suite on first failure.');
        break;
      }
    }

    results.push({
      id: test.id,
      name: test.name,
      feature: test.feature,
      tier: test.tier,
      status,
      durationMs: Date.now() - testStart,
      error: errorMessage,
      stack: stackTrace,
    });
  }

  const totalDuration = Date.now() - startTime;

  // 1. Tier Summaries
  const tierMap: Record<number, { total: number; passed: number; failed: number; duration: number }> = {
    1: { total: 0, passed: 0, failed: 0, duration: 0 },
    2: { total: 0, passed: 0, failed: 0, duration: 0 },
    3: { total: 0, passed: 0, failed: 0, duration: 0 },
    4: { total: 0, passed: 0, failed: 0, duration: 0 },
  };

  const tierNames: Record<number, string> = {
    1: 'Tier 1: Feature Coverage (>=5 per feature)',
    2: 'Tier 2: Boundary & Corner Cases',
    3: 'Tier 3: Cross-Feature Combinations',
    4: 'Tier 4: Real-World Scenarios & Compliance',
  };

  for (const r of results) {
    tierMap[r.tier].total++;
    tierMap[r.tier].duration += r.durationMs;
    if (r.status === 'PASS') tierMap[r.tier].passed++;
    else tierMap[r.tier].failed++;
  }

  console.log('\n========================================================================');
  console.log('                          TIER EXECUTION SUMMARY                        ');
  console.log('========================================================================');

  const tierTable = Object.entries(tierMap)
    .filter(([_, stats]) => stats.total > 0)
    .map(([tierNum, stats]) => ({
      Tier: `Tier ${tierNum}`,
      Scope: tierNames[parseInt(tierNum, 10)],
      Total: stats.total,
      Passed: stats.passed,
      Failed: stats.failed,
      Rate: `${((stats.passed / stats.total) * 100).toFixed(1)}%`,
      Duration: `${stats.duration}ms`,
    }));

  console.table(tierTable);

  // 2. Feature Summaries
  console.log('\n========================================================================');
  console.log('                    FEATURE INVENTORY COVERAGE MATRIX                   ');
  console.log('========================================================================');

  const featureKeys: FeatureId[] = [
    'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8',
    'F9', 'F10', 'F11', 'F12', 'F13', 'F14', 'F15', 'F16', 'F17',
  ];

  const featureTable = featureKeys.map((fId) => {
    const fResults = results.filter((r) => r.feature === fId);
    const total = fResults.length;
    const passed = fResults.filter((r) => r.status === 'PASS').length;
    const failed = fResults.filter((r) => r.status === 'FAIL').length;
    const milestone = FEATURE_MILESTONE_MAP[fId];
    const status = total === 0 ? 'SKIPPED' : failed === 0 ? 'PASSED' : 'DEFECTS FOUND';

    return {
      'Feature #': fId,
      'Milestone': milestone,
      'Feature Title': FEATURE_TITLES[fId],
      'Tests': total,
      'Pass': passed,
      'Fail': failed,
      'Status': status,
    };
  });

  console.table(featureTable);

  // 3. Final Verdict
  console.log('========================================================================');
  console.log('                             FINAL VERDICT                              ');
  console.log('========================================================================');
  console.log(`Executed: ${results.length} tests`);
  console.log(`Passed:   ${passedCount} tests`);
  console.log(`Failed:   ${failedCount} tests`);
  console.log(`Duration: ${(totalDuration / 1000).toFixed(2)}s`);
  const successPercent = ((passedCount / results.length) * 100).toFixed(1);
  console.log(`Success:  ${successPercent}%`);

  if (failedCount > 0) {
    console.log('\n❌ [FAILURES REQUIRING ATTENTION]');
    const failedResults = results.filter((r) => r.status === 'FAIL');
    for (const f of failedResults) {
      console.log(`  - [${f.id}] (${f.feature} / ${FEATURE_MILESTONE_MAP[f.feature]}): ${f.name}`);
      console.log(`    Reason: ${f.error}`);
    }
    console.log('========================================================================\n');
    process.exit(1);
  } else {
    console.log('\n🎉 ALL EXECUTED TESTS PASSED CLEANLY (100% SUCCESS RATE)!');
    console.log('========================================================================\n');
    process.exit(0);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal unhandled error in test suite runner:', err);
  process.exit(1);
});
