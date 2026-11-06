/**
 * E2E Test Suite - Types and Core Assertion Helpers
 * TridentPDF Document Engineering Platform
 */

export type FeatureId =
  | 'F1'  // Advanced In-App Search Stemming
  | 'F2'  // Bidirectional Synonym Clusters
  | 'F3'  // Tool Metadata Keyword Enrichment
  | 'F4'  // Conversational Query Stopword Stripping
  | 'F5'  // Primary Missing Route (/sign-pdf)
  | 'F6'  // Programmatic Keyword Route Expansion
  | 'F7'  // Robots.txt Crawler Allow Directives
  | 'F8'  // Dynamic Dual-Sitemap Generation
  | 'F9'  // Local PDF.js Worker Bundling
  | 'F10' // Client-Side PDF.js Memory Leak Cleanup
  | 'F11' // Object URL Revocation & Scanner Data URL Decoding
  | 'F12' // Batch Signer Mobile Action Bar De-Duplication
  | 'F13' // Signature Drag Touch Gesture Fix
  | 'F14' // Organizer Light/Dark Theme & Mobile Thumb Bar
  | 'F15' // Full Build & SEO Pre-Rendering Verification
  | 'F16' // Local Route & Browser Verification
  | 'F17'; // Git Commit and Push to GitHub

export type TestTier = 1 | 2 | 3 | 4;

export interface TestCase {
  id: string;
  name: string;
  feature: FeatureId;
  tier: TestTier;
  run: () => Promise<void> | void;
}

export interface TestResult {
  id: string;
  name: string;
  feature: FeatureId;
  tier: TestTier;
  status: 'PASS' | 'FAIL';
  durationMs: number;
  error?: string;
  stack?: string;
}

export interface TierSummary {
  tier: TestTier;
  name: string;
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
}

export interface FeatureSummary {
  feature: FeatureId;
  title: string;
  total: number;
  passed: number;
  failed: number;
}

export interface SuiteSummary {
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
  tierSummaries: TierSummary[];
  featureSummaries: FeatureSummary[];
}

export const FEATURE_TITLES: Record<FeatureId, string> = {
  F1: 'Advanced In-App Search Stemming',
  F2: 'Bidirectional Synonym Clusters',
  F3: 'Tool Metadata Keyword Enrichment',
  F4: 'Conversational Query Stopword Stripping',
  F5: 'Primary Missing Route (/sign-pdf)',
  F6: 'Programmatic Keyword Route Expansion',
  F7: 'Robots.txt Crawler Allow Directives',
  F8: 'Dynamic Dual-Sitemap Generation',
  F9: 'Local PDF.js Worker Bundling',
  F10: 'Client-Side PDF.js Memory Leak Cleanup',
  F11: 'Object URL Revocation & Scanner Data URL Decoding',
  F12: 'Batch Signer Mobile Action Bar De-Duplication',
  F13: 'Signature Drag Touch Gesture Fix',
  F14: 'Organizer Light/Dark Theme & Mobile Thumb Bar',
  F15: 'Full Build & SEO Pre-Rendering Verification',
  F16: 'Local Route & Browser Verification',
  F17: 'Git Commit and Push to GitHub',
};

// Assertion Helpers
export function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

export function assertEqual<T>(actual: T, expected: T, message?: string): void {
  if (actual !== expected) {
    throw new Error(
      `${message ? message + ' - ' : ''}Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`
    );
  }
}

export function assertTrue(actual: boolean, message?: string): void {
  if (actual !== true) {
    throw new Error(`${message ? message + ' - ' : ''}Expected true, received ${actual}`);
  }
}

export function assertFalse(actual: boolean, message?: string): void {
  if (actual !== false) {
    throw new Error(`${message ? message + ' - ' : ''}Expected false, received ${actual}`);
  }
}

export function assertContains(haystack: string, needle: string, message?: string): void {
  if (!haystack.includes(needle)) {
    throw new Error(
      `${message ? message + ' - ' : ''}Expected string to contain "${needle}"\nHaystack snippet: "${haystack.slice(0, 300)}"`
    );
  }
}

export function assertNotContains(haystack: string, needle: string, message?: string): void {
  if (haystack.includes(needle)) {
    throw new Error(
      `${message ? message + ' - ' : ''}Expected string NOT to contain "${needle}"\nHaystack snippet: "${haystack.slice(0, 300)}"`
    );
  }
}

export function assertMatches(val: string, regex: RegExp, message?: string): void {
  if (!regex.test(val)) {
    throw new Error(`${message ? message + ' - ' : ''}Value "${val}" does not match regex ${regex}`);
  }
}

export function assertGreaterThanOrEqual(actual: number, expected: number, message?: string): void {
  if (actual < expected) {
    throw new Error(
      `${message ? message + ' - ' : ''}Expected ${actual} >= ${expected}`
    );
  }
}

export async function assertThrowsAsync(
  fn: () => Promise<any>,
  expectedErrorSubstring?: string
): Promise<void> {
  let threw = false;
  try {
    await fn();
  } catch (err: any) {
    threw = true;
    if (expectedErrorSubstring && !String(err?.message || err).includes(expectedErrorSubstring)) {
      throw new Error(
        `Expected error containing "${expectedErrorSubstring}", got "${err?.message || err}"`
      );
    }
  }
  if (!threw) {
    throw new Error('Expected function to throw an error, but it succeeded.');
  }
}
