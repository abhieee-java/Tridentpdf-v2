/**
 * Empirical Challenger Test Suite: Milestone 1 Challenger 2
 * Focus: Ranking Calibration, Relevance Scoring, Category Filtering, and Edge Cases
 *
 * Tests the implementation in src/config/toolRegistry.ts
 */

import {
  searchTools,
  stemWord,
  getCategoryMatchCounts,
  TOOL_REGISTRY,
  TOOL_CATEGORIES,
  ToolCategory,
  SEARCH_SYNONYMS,
} from '../../src/config/toolRegistry';

interface RankingTestCase {
  query: string;
  expectedTopIds: string[];
  description: string;
}

interface TestReportItem {
  id: string;
  category: string;
  name: string;
  status: 'PASS' | 'FAIL';
  details: string;
  actualTop?: string;
  score?: number;
}

const report: TestReportItem[] = [];

function recordTest(
  id: string,
  category: string,
  name: string,
  passed: boolean,
  details: string,
  actualTop?: string
) {
  report.push({
    id,
    category,
    name,
    status: passed ? 'PASS' : 'FAIL',
    details,
    actualTop,
  });
  const symbol = passed ? '✅ [PASS]' : '❌ [FAIL]';
  console.log(`${symbol} ${id} - ${name}: ${details}`);
}

console.log('='.repeat(80));
console.log('RUNNING EMPIRICAL CHALLENGER TEST SUITE: RANKING & CATEGORY CALIBRATION');
console.log('='.repeat(80));

// -----------------------------------------------------------------------------
// SECTION 1: MANDATORY RANKING CONSISTENCY VERIFICATION
// -----------------------------------------------------------------------------
console.log('\n--- Section 1: Mandatory Ranking Consistency Queries ---');

const mandatoryQueries: RankingTestCase[] = [
  { query: 'sign', expectedTopIds: ['sign', 'sign-fill'], description: '"sign" ranks sign or sign-fill at #1' },
  { query: 'signs', expectedTopIds: ['sign', 'sign-fill'], description: '"signs" ranks sign or sign-fill at #1' },
  { query: 'signature', expectedTopIds: ['sign', 'sign-fill'], description: '"signature" ranks sign or sign-fill at #1' },
  { query: 'compression', expectedTopIds: ['compress'], description: '"compression" ranks compress at #1' },
  { query: 'convert', expectedTopIds: ['convert'], description: '"convert" ranks convert at #1' },
  { query: 'converter', expectedTopIds: ['convert'], description: '"converter" ranks convert at #1' },
  { query: 'merger', expectedTopIds: ['merge'], description: '"merger" ranks merge at #1' },
  { query: 'splitter', expectedTopIds: ['split'], description: '"splitter" ranks split at #1' },
  { query: 'splitting', expectedTopIds: ['split'], description: '"splitting" ranks split at #1' },
  { query: 'cropping', expectedTopIds: ['crop'], description: '"cropping" ranks crop at #1' },
  { query: 'redact pdf', expectedTopIds: ['redact'], description: '"redact pdf" ranks redact at #1' },
  { query: 'crop pdf', expectedTopIds: ['crop'], description: '"crop pdf" ranks crop at #1' },
  { query: 'metadata pdf', expectedTopIds: ['metadata'], description: '"metadata pdf" ranks metadata at #1' },
];

mandatoryQueries.forEach((tc, idx) => {
  const results = searchTools(tc.query, 'all');
  const topTool = results[0]?.id;
  const isPass = results.length > 0 && tc.expectedTopIds.includes(topTool);
  const details = `Top: ${topTool || 'NONE'} (expected: ${tc.expectedTopIds.join(' or ')}), total matches: ${results.length}`;
  recordTest(`MAND-RANK-${idx + 1}`, 'Mandatory Queries', tc.description, isPass, details, topTool);
});

// -----------------------------------------------------------------------------
// SECTION 2: EXTENDED VOCABULARY & MORPHOLOGICAL STEM VARIATIONS
// -----------------------------------------------------------------------------
console.log('\n--- Section 2: Extended Morphology & Intent Ranking ---');

const extendedQueries: RankingTestCase[] = [
  { query: 'compressor', expectedTopIds: ['compress'], description: '"compressor" ranks compress at #1' },
  { query: 'conversion', expectedTopIds: ['convert'], description: '"conversion" ranks convert at #1' },
  { query: 'merging', expectedTopIds: ['merge'], description: '"merging" ranks merge at #1' },
  { query: 'combination', expectedTopIds: ['merge'], description: '"combination" ranks merge at #1' },
  { query: 'division', expectedTopIds: ['split'], description: '"division" ranks split at #1' },
  { query: 'cutting', expectedTopIds: ['split'], description: '"cutting" ranks split at #1' },
  { query: 'cutter', expectedTopIds: ['split'], description: '"cutter" ranks split at #1' },
  { query: 'signer', expectedTopIds: ['sign', 'sign-fill'], description: '"signer" ranks sign or sign-fill at #1' },
  { query: 'signing', expectedTopIds: ['sign', 'sign-fill'], description: '"signing" ranks sign or sign-fill at #1' },
  { query: 'signatures', expectedTopIds: ['sign', 'sign-fill'], description: '"signatures" ranks sign or sign-fill at #1' },
  { query: 'redaction', expectedTopIds: ['redact'], description: '"redaction" ranks redact at #1' },
  { query: 'protection', expectedTopIds: ['security'], description: '"protection" ranks security at #1' },
  { query: 'encryption', expectedTopIds: ['security'], description: '"encryption" ranks security at #1' },
  { query: 'password', expectedTopIds: ['security'], description: '"password" ranks security at #1' },
  { query: 'organization', expectedTopIds: ['organize'], description: '"organization" ranks organize at #1' },
  { query: 'organizer', expectedTopIds: ['organize'], description: '"organizer" ranks organize at #1' },
  { query: 'rotating', expectedTopIds: ['organize'], description: '"rotating" ranks organize at #1' },
  { query: 'resizing', expectedTopIds: ['crop'], description: '"resizing" ranks crop at #1' },
  { query: 'extraction', expectedTopIds: ['extract'], description: '"extraction" ranks extract at #1' },
  { query: 'extractor', expectedTopIds: ['extract'], description: '"extractor" ranks extract at #1' },
  { query: 'watermark', expectedTopIds: ['watermark'], description: '"watermark" ranks watermark at #1' },
  { query: 'comparison', expectedTopIds: ['compare'], description: '"comparison" ranks compare at #1' },
  { query: 'scanner', expectedTopIds: ['scanner'], description: '"scanner" ranks scanner at #1' },
  { query: 'ocr', expectedTopIds: ['ocr'], description: '"ocr" ranks ocr at #1' },
  { query: 'forms', expectedTopIds: ['forms'], description: '"forms" ranks forms at #1' },
];

extendedQueries.forEach((tc, idx) => {
  const results = searchTools(tc.query, 'all');
  const topTool = results[0]?.id;
  const isPass = results.length > 0 && tc.expectedTopIds.includes(topTool);
  const details = `Top: ${topTool || 'NONE'} (expected: ${tc.expectedTopIds.join(' or ')}), total matches: ${results.length}`;
  recordTest(`EXT-RANK-${idx + 1}`, 'Extended Queries', tc.description, isPass, details, topTool);
});

// -----------------------------------------------------------------------------
// SECTION 3: CATEGORY FILTERING & RANKING RETENTION
// -----------------------------------------------------------------------------
console.log('\n--- Section 3: Category Filtering & Ranking Retention ---');

const categories: ToolCategory[] = [
  'all',
  'core',
  'organize',
  'convert',
  'sign_forms',
  'security',
  'extract_ocr',
  'ai_smart',
];

// Test 3.1: Empty query category partition
categories.forEach((cat) => {
  const filtered = searchTools('', cat);
  const expectedCount = cat === 'all'
    ? TOOL_REGISTRY.length
    : TOOL_REGISTRY.filter((t) => t.category === cat).length;
  const matchesCategory = cat === 'all' || filtered.every((t) => t.category === cat);
  const isPass = filtered.length === expectedCount && matchesCategory;
  recordTest(
    `CAT-EMPTY-${cat}`,
    'Category Empty Query',
    `searchTools("", "${cat}") partitions correctly`,
    isPass,
    `Count: ${filtered.length} (expected: ${expectedCount}), all in category: ${matchesCategory}`
  );
});

// Test 3.2: Universal query "pdf" filtered by category preserves relative ranking
const globalPdfResults = searchTools('pdf', 'all');
categories.filter((c) => c !== 'all').forEach((cat) => {
  const catPdfResults = searchTools('pdf', cat);
  const expectedToolsInCat = globalPdfResults.filter((t) => t.category === cat);

  // Check 1: Every result belongs to cat
  const allInCat = catPdfResults.every((t) => t.category === cat);
  // Check 2: Result count equals expected tools in cat
  const countMatch = catPdfResults.length === expectedToolsInCat.length;
  // Check 3: Relative ranking is preserved
  let relativeOrderPreserved = true;
  for (let i = 0; i < catPdfResults.length; i++) {
    if (catPdfResults[i].id !== expectedToolsInCat[i]?.id) {
      relativeOrderPreserved = false;
      break;
    }
  }

  const isPass = allInCat && countMatch && relativeOrderPreserved;
  recordTest(
    `CAT-RANK-PRESERVE-${cat}`,
    'Category Ranking Preservation',
    `Query "pdf" in "${cat}" maintains ranking order`,
    isPass,
    `Count: ${catPdfResults.length}/${expectedToolsInCat.length}, pure category: ${allInCat}, order preserved: ${relativeOrderPreserved}`
  );
});

// Test 3.3: Specific queries with target categories vs non-target categories
const crossCategoryScenarios: Array<{
  query: string;
  targetCat: ToolCategory;
  expectedToolId: string;
  nonTargetCat: ToolCategory;
}> = [
  { query: 'merge', targetCat: 'core', expectedToolId: 'merge', nonTargetCat: 'security' },
  { query: 'compress', targetCat: 'core', expectedToolId: 'compress', nonTargetCat: 'sign_forms' },
  { query: 'crop', targetCat: 'organize', expectedToolId: 'crop', nonTargetCat: 'convert' },
  { query: 'convert', targetCat: 'convert', expectedToolId: 'convert', nonTargetCat: 'security' },
  { query: 'sign', targetCat: 'sign_forms', expectedToolId: 'sign', nonTargetCat: 'core' },
  { query: 'password', targetCat: 'security', expectedToolId: 'security', nonTargetCat: 'extract_ocr' },
  { query: 'ocr', targetCat: 'extract_ocr', expectedToolId: 'ocr', nonTargetCat: 'organize' },
  { query: 'summarize', targetCat: 'ai_smart', expectedToolId: 'ai-summarize', nonTargetCat: 'core' },
];

crossCategoryScenarios.forEach((sc, idx) => {
  // In target category
  const targetResults = searchTools(sc.query, sc.targetCat);
  const targetTop = targetResults[0]?.id;
  const isTargetPass = targetResults.length > 0 && targetResults.some((t) => t.id === sc.expectedToolId);

  recordTest(
    `CAT-CROSS-TARGET-${idx + 1}`,
    'Category Filtering Accuracy',
    `Query "${sc.query}" in target category "${sc.targetCat}" returns expected tool`,
    isTargetPass,
    `Top: ${targetTop || 'NONE'}, contains ${sc.expectedToolId}: ${isTargetPass}`
  );

  // In non-target category
  const nonTargetResults = searchTools(sc.query, sc.nonTargetCat);
  const containsExcludedTool = nonTargetResults.some((t) => t.id === sc.expectedToolId);
  const allInNonTarget = nonTargetResults.every((t) => t.category === sc.nonTargetCat);
  const isNonTargetPass = !containsExcludedTool && allInNonTarget;

  recordTest(
    `CAT-CROSS-EXCLUDE-${idx + 1}`,
    'Category Filtering Isolation',
    `Query "${sc.query}" in non-target category "${sc.nonTargetCat}" excludes "${sc.expectedToolId}"`,
    isNonTargetPass,
    `Matches in non-target: ${nonTargetResults.length}, contains excluded: ${containsExcludedTool}`
  );
});

// Test 3.4: getCategoryMatchCounts parity check
const parityQueries = ['pdf', 'sign', 'compress', 'convert', 'crop', 'redact', 'split', 'how to compress'];
parityQueries.forEach((q, idx) => {
  const counts = getCategoryMatchCounts(q);
  let allCategoriesMatch = true;
  const discrepancies: string[] = [];

  for (const cat of categories) {
    const actualMatches = searchTools(q, cat).length;
    if (counts[cat] !== actualMatches) {
      allCategoriesMatch = false;
      discrepancies.push(`${cat}: count=${counts[cat]} vs actual=${actualMatches}`);
    }
  }

  recordTest(
    `CAT-COUNT-PARITY-${idx + 1}`,
    'Category Count Parity',
    `getCategoryMatchCounts parity for "${q}"`,
    allCategoriesMatch,
    allCategoriesMatch ? 'All 8 category counts match exactly' : `Discrepancies: ${discrepancies.join(', ')}`
  );
});

// -----------------------------------------------------------------------------
// SECTION 4: ADVERSARIAL STRESS TESTING & EDGE CASES
// -----------------------------------------------------------------------------
console.log('\n--- Section 4: Adversarial Stress Testing & Edge Cases ---');

// 4.1 Case Insensitivity & Mixed Casing
const caseTests = [
  { q: 'SIGN', exp: ['sign', 'sign-fill'] },
  { q: 'Signs', exp: ['sign', 'sign-fill'] },
  { q: 'CoMpReSsIoN', exp: ['compress'] },
  { q: 'cRoP pDf', exp: ['crop'] },
  { q: 'mEtAdAtA pDf', exp: ['metadata'] },
  { q: 'SPLITTER', exp: ['split'] },
];

caseTests.forEach((tc, idx) => {
  const results = searchTools(tc.q, 'all');
  const top = results[0]?.id;
  const isPass = results.length > 0 && tc.exp.includes(top);
  recordTest(
    `EDGE-CASE-${idx + 1}`,
    'Case Insensitivity',
    `Mixed/Upper case "${tc.q}" resolves correctly`,
    isPass,
    `Top: ${top || 'NONE'}, expected: ${tc.exp.join(' or ')}`
  );
});

// 4.2 Punctuation, Whitespace & Special Characters
const punctTests = [
  { q: '  sign  ', exp: ['sign', 'sign-fill'], desc: 'Leading/trailing whitespace' },
  { q: 'sign!', exp: ['sign', 'sign-fill'], desc: 'Exclamation mark' },
  { q: 'crop... pdf?', exp: ['crop'], desc: 'Ellipsis and question mark' },
  { q: 'metadata-pdf', exp: ['metadata'], desc: 'Hyphenated query' },
  { q: 'split & merge', exp: ['split', 'merge'], desc: 'Ampersand separator' },
  { q: '#compress', exp: ['compress'], desc: 'Hash symbol prefix' },
];

punctTests.forEach((tc, idx) => {
  const results = searchTools(tc.q, 'all');
  const top = results[0]?.id;
  const isPass = results.length > 0 && tc.exp.includes(top);
  recordTest(
    `EDGE-PUNCT-${idx + 1}`,
    'Punctuation & Whitespace',
    tc.desc + ` ("${tc.q}")`,
    isPass,
    `Top: ${top || 'NONE'}, total: ${results.length}`
  );
});

// 4.3 Stopword Conversational Queries
const conversationalTests = [
  { q: 'how to compress pdf', exp: ['compress'], desc: '"how to compress pdf"' },
  { q: 'tool to merge pdf files', exp: ['merge'], desc: '"tool to merge pdf files"' },
  { q: 'best tool for split pdf', exp: ['split'], desc: '"best tool for split pdf"' },
  { q: 'i want to sign a document', exp: ['sign', 'sign-fill'], desc: '"i want to sign a document"' },
  { q: 'can you redact pdf for me', exp: ['redact'], desc: '"can you redact pdf for me"' },
  { q: 'how do i convert pdf', exp: ['convert'], desc: '"how do i convert pdf"' },
];

conversationalTests.forEach((tc, idx) => {
  const results = searchTools(tc.q, 'all');
  const top = results[0]?.id;
  const isPass = results.length > 0 && tc.exp.includes(top);
  recordTest(
    `CONV-QUERY-${idx + 1}`,
    'Conversational Stopwords',
    tc.desc,
    isPass,
    `Top: ${top || 'NONE'}, expected: ${tc.exp.join(' or ')}`
  );
});

// 4.4 Degenerate, Stopwords-Only & Gibberish Inputs
const degenerateTests = [
  {
    q: 'xyzqwerty987654321nonsense',
    desc: 'Unmatched random alphanumeric gibberish',
    assertFn: (res: any[]) => res.length === 0,
  },
  {
    q: 'how to for a the best',
    desc: 'Stopwords-only query (should fallback to raw words and not crash)',
    assertFn: (res: any[]) => Array.isArray(res),
  },
  {
    q: '<script>alert("xss")</script>',
    desc: 'XSS attempt query string (should not throw, strips punctuation)',
    assertFn: (res: any[]) => Array.isArray(res),
  },
  {
    q: "' OR '1'='1",
    desc: 'SQL injection attempt string',
    assertFn: (res: any[]) => Array.isArray(res),
  },
  {
    q: '   \t   \n  ',
    desc: 'Pure whitespace query (should return all 25 tools)',
    assertFn: (res: any[]) => res.length === TOOL_REGISTRY.length,
  },
  {
    q: 'a',
    desc: 'Single character stopword query',
    assertFn: (res: any[]) => Array.isArray(res),
  },
  {
    q: 'z',
    desc: 'Single character non-stopword query',
    assertFn: (res: any[]) => Array.isArray(res),
  },
];

degenerateTests.forEach((tc, idx) => {
  try {
    const results = searchTools(tc.q, 'all');
    const isPass = tc.assertFn(results);
    recordTest(
      `EDGE-DEGEN-${idx + 1}`,
      'Degenerate & Adversarial Inputs',
      tc.desc,
      isPass,
      `Returned ${results.length} results without runtime exception`
    );
  } catch (err: any) {
    recordTest(
      `EDGE-DEGEN-${idx + 1}`,
      'Degenerate & Adversarial Inputs',
      tc.desc,
      false,
      `Threw exception: ${err?.message || err}`
    );
  }
});

// 4.5 Ranking Margin & Tie-Breaker Stress Test (Specific tools vs General tools)
// Verify that "compress" ranks `compress` higher than `compress-jpg`
const compressRes = searchTools('compress', 'all');
const compressTop = compressRes[0]?.id;
const compressJpgIndex = compressRes.findIndex((t) => t.id === 'compress-jpg');
const compressPass = compressTop === 'compress' && compressJpgIndex > 0;
recordTest(
  'RANK-DISCRIM-1',
  'Ranking Discrimination',
  '"compress" prioritizes "compress" over "compress-jpg"',
  compressPass,
  `Top: ${compressTop}, compress-jpg index: ${compressJpgIndex}`
);

// Verify that "compress jpg" ranks `compress-jpg` higher than `compress`
const compressJpgRes = searchTools('compress jpg', 'all');
const compressJpgTop = compressJpgRes[0]?.id;
const compressJpgPass = compressJpgTop === 'compress-jpg';
recordTest(
  'RANK-DISCRIM-2',
  'Ranking Discrimination',
  '"compress jpg" prioritizes "compress-jpg" over "compress"',
  compressJpgPass,
  `Top: ${compressJpgTop}`
);

// Verify that "redact" prioritizes manual "redact" over "ai-redact"
const redactRes = searchTools('redact', 'all');
const redactTop = redactRes[0]?.id;
const aiRedactIndex = redactRes.findIndex((t) => t.id === 'ai-redact');
const redactPass = redactTop === 'redact' && aiRedactIndex > 0;
recordTest(
  'RANK-DISCRIM-3',
  'Ranking Discrimination',
  '"redact" prioritizes "redact" over "ai-redact"',
  redactPass,
  `Top: ${redactTop}, ai-redact index: ${aiRedactIndex}`
);

// Verify that "ai redact" prioritizes "ai-redact" over "redact"
const aiRedactRes = searchTools('ai redact', 'all');
const aiRedactTop = aiRedactRes[0]?.id;
const aiRedactPass = aiRedactTop === 'ai-redact';
recordTest(
  'RANK-DISCRIM-4',
  'Ranking Discrimination',
  '"ai redact" prioritizes "ai-redact" over "redact"',
  aiRedactPass,
  `Top: ${aiRedactTop}`
);

// -----------------------------------------------------------------------------
// SUMMARY & VERDICT CALCULATION
// -----------------------------------------------------------------------------
console.log('\n' + '='.repeat(80));
console.log('SUMMARY & VERDICT');
console.log('='.repeat(80));

const totalTests = report.length;
const passedTests = report.filter((r) => r.status === 'PASS').length;
const failedTests = report.filter((r) => r.status === 'FAIL').length;
const passRate = ((passedTests / totalTests) * 100).toFixed(2);

console.log(`Total Empirical Checks: ${totalTests}`);
console.log(`Passed: ${passedTests}`);
console.log(`Failed: ${failedTests}`);
console.log(`Pass Rate: ${passRate}%`);

if (failedTests > 0) {
  console.log('\nFAILED TESTS:');
  report
    .filter((r) => r.status === 'FAIL')
    .forEach((f) => console.log(`  - [${f.id}] ${f.name}: ${f.details}`));
}

const verdict = failedTests === 0 ? 'APPROVE' : 'REQUEST_CHANGES';
console.log(`\nFINAL CHALLENGER VERDICT: ${verdict}`);
console.log('='.repeat(80));

if (failedTests > 0) {
  process.exit(1);
}
