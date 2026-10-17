/**
 * Test Suite: Document Retention & 1-Hour Time-To-Live (TTL) Policy
 * Verifies that active documents auto-expire and are never retained for eternity.
 */
import {
  ACTIVE_DOCUMENT_TTL_MS,
  setActiveDocument,
  getActiveDocument,
  expireActiveDocument,
  checkDocumentExpiration,
  subscribeToActiveDocument,
} from '../src/utils/activeDocumentStore';
import { DocumentInfo } from '../src/types';

function runTtlTests() {
  console.log('========================================================================');
  console.log('       TRIDENTPDF: 1-HOUR ACTIVE DOCUMENT RETENTION (TTL) TEST SUITE     ');
  console.log('========================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, details?: string) {
    total++;
    if (condition) {
      passed++;
      console.log(`✅ [PASS] ${testName}${details ? ` (${details})` : ''}`);
    } else {
      console.error(`❌ [FAIL] ${testName}${details ? ` (${details})` : ''}`);
      throw new Error(`Test failed: ${testName}`);
    }
  }

  // 1. Verify TTL constant is exactly 1 hour
  assert(
    ACTIVE_DOCUMENT_TTL_MS === 60 * 60 * 1000,
    'TTL Constant',
    `Expected 3600000ms (1 hour), got ${ACTIVE_DOCUMENT_TTL_MS}ms`
  );

  // 2. Setting an active document initializes loadedAt and expiresAt
  const dummyDoc: DocumentInfo = {
    name: 'aadhaar_card.pdf',
    type: 'pdf',
    totalPages: 1,
    fileSize: 102400,
  };

  const beforeLoad = Date.now();
  setActiveDocument(dummyDoc, []);
  const afterLoad = Date.now();

  const active = getActiveDocument();
  assert(active.info !== null, 'Active document is populated in memory');
  assert(active.info?.name === 'aadhaar_card.pdf', 'Document name matches');
  assert(
    typeof active.loadedAt === 'number' &&
      active.loadedAt >= beforeLoad &&
      active.loadedAt <= afterLoad,
    'loadedAt timestamp initialized correctly'
  );
  assert(
    typeof active.expiresAt === 'number' &&
      active.expiresAt === active.loadedAt! + ACTIVE_DOCUMENT_TTL_MS,
    'expiresAt timestamp is exactly loadedAt + 1 hour'
  );

  // 3. checkDocumentExpiration returns false when document is fresh
  const isExpiredFresh = checkDocumentExpiration();
  assert(isExpiredFresh === false, 'Fresh document is not expired');
  assert(getActiveDocument().info !== null, 'Document remains in memory while fresh');

  // 4. Expiration purge mechanism
  let notifiedState: any = null;
  const unsubscribe = subscribeToActiveDocument((state) => {
    notifiedState = state;
  });

  expireActiveDocument('Manual test expiration');
  assert(getActiveDocument().info === null, 'Active document cleared from memory after expiration');
  assert(getActiveDocument().pages.length === 0, 'Active pages cleared from memory');
  assert(notifiedState !== null && notifiedState.info === null, 'Subscribers notified of null document');

  unsubscribe();

  // 5. Expired timestamp simulation (simulating 1 hour and 1 second having elapsed)
  const oldLoadedAt = Date.now() - (ACTIVE_DOCUMENT_TTL_MS + 1000);
  setActiveDocument(dummyDoc, [], oldLoadedAt);

  const simulatedState = getActiveDocument();
  assert(simulatedState.loadedAt === oldLoadedAt, 'Simulated past loadedAt timestamp applied');
  assert(Date.now() >= (simulatedState.expiresAt || 0), 'Document is now past expiresAt threshold');

  // Trigger expiration check (as occurs on tab visibility or heartbeat)
  const expiredNow = checkDocumentExpiration();
  assert(expiredNow === true, 'checkDocumentExpiration detected elapsed 1-hour TTL');
  assert(getActiveDocument().info === null, 'Document purged after checkDocumentExpiration');

  console.log('\n========================================================================');
  console.log(`  ALL RETENTION & TTL TESTS PASSED: ${passed}/${total} passed`);
  console.log('========================================================================\n');
}

runTtlTests();
