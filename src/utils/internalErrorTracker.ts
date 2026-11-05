/**
 * Automated Internal Error Tracker
 * 
 * Captures genuine internal system / engine errors across all tools and
 * silently dispatches an incident report to the owner (ad4064773@gmail.com) via Resend.
 * 
 * Completely decoupled from tool logic: never interferes with user experience or other tools.
 * Excludes normal validation warnings, benign crawler aborts, and adblock noise.
 */

import { isBotOrCrawler, isChunkLoadError } from './lazyWithRetry';

// User validation / non-internal message patterns to strictly ignore
const BENIGN_OR_VALIDATION_PATTERNS: RegExp[] = [
  /at least/i,
  /minimum/i,
  /select at least/i,
  /please select/i,
  /please upload/i,
  /please enter/i,
  /choose a file/i,
  /no file selected/i,
  /incorrect password/i,
  /invalid password/i,
  /password required/i,
  /password is incorrect/i,
  /file size exceeds/i,
  /user cancelled/i,
  /user aborted/i,
  /aborterror/i,
  /operation cancelled/i,
  /resizeobserver loop/i,
  /adsbygoogle/i,
  /fundingchoices/i,
  /googlefc/i,
  /monetization/i,
  /fc-recovery/i,
  /script error/i,
  /websocket/i,
  /ws:\/\/|wss:\/\//i,
  /chrome-extension/i,
  /moz-extension/i,
];

const reportedFingerprints = new Set<string>();

/**
 * Checks if a given message is a user input validation notice or benign crawler noise
 * rather than a genuine application defect.
 */
export function isValidationWarning(message: string): boolean {
  if (!message || typeof message !== 'string') return false;

  // Search crawlers aborting in-flight subresource requests are not genuine crashes
  if (isBotOrCrawler()) {
    if (isChunkLoadError(message) || /aborterror/i.test(message)) {
      return true;
    }
  }

  return BENIGN_OR_VALIDATION_PATTERNS.some((pattern) => pattern.test(message));
}

/**
 * Reports a genuine internal error to the backend for direct email alert to the owner.
 */
export function reportInternalError(
  error: unknown,
  context?: {
    tool?: string;
    action?: string;
    componentStack?: string;
    extra?: Record<string, any>;
  }
): void {
  try {
    let errorMessage = '';
    let errorStack = '';

    if (error instanceof Error) {
      errorMessage = error.message || error.name || 'Unknown Error';
      errorStack = error.stack || '';
    } else if (typeof error === 'string') {
      errorMessage = error;
    } else if (error && typeof error === 'object') {
      try {
        errorMessage = (error as any).message || JSON.stringify(error);
        errorStack = (error as any).stack || '';
      } catch {
        errorMessage = 'Non-serializable object error';
      }
    } else {
      errorMessage = String(error);
    }

    // Ignore benign validation warnings or bot aborts per specification
    if (isValidationWarning(errorMessage)) {
      return;
    }

    // Derive active tool if not explicitly supplied
    let activeTool = context?.tool;
    if (!activeTool && typeof window !== 'undefined') {
      const path = window.location.pathname.replace(/^\//, '');
      activeTool = path || 'home';
    }

    // Deduplicate identical error within session
    const fingerprint = `${activeTool}_${errorMessage.slice(0, 100)}`;
    if (reportedFingerprints.has(fingerprint)) {
      return;
    }
    reportedFingerprints.add(fingerprint);

    // Prepare payload
    const payload = {
      tool: activeTool,
      action: context?.action || 'tool_processing',
      errorMessage: errorMessage.slice(0, 2000),
      errorStack: errorStack ? errorStack.slice(0, 4000) : undefined,
      componentStack: context?.componentStack ? context.componentStack.slice(0, 3000) : undefined,
      pageUrl: typeof window !== 'undefined' ? window.location.href : undefined,
      viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : undefined,
    };

    // Use keepalive fetch so it succeeds even if the tab or page is navigating
    fetch('/api/internal-error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Completely silent: error reporting failures never affect the user
    });
  } catch {
    // Fail-safe wrapper ensures error tracker never causes a secondary crash
  }
}

let isGlobalTrackingInitialized = false;

/**
 * Initializes global uncaught runtime error and unhandled rejection listeners.
 */
export function setupGlobalInternalErrorTracking(): void {
  if (isGlobalTrackingInitialized || typeof window === 'undefined') return;
  isGlobalTrackingInitialized = true;

  // Global uncaught JavaScript exceptions
  window.addEventListener('error', (event) => {
    try {
      const error = event.error || event.message;
      if (!error) return;
      
      const msg = typeof error === 'string' ? error : error.message || '';
      // Exclude third-party or benign scripts
      if (isValidationWarning(msg)) return;

      reportInternalError(error, {
        action: 'uncaught_window_error',
      });
    } catch {}
  });

  // Global unhandled Promise rejections (e.g. async tool functions, WebAssembly, canvas)
  window.addEventListener('unhandledrejection', (event) => {
    try {
      const reason = event.reason;
      if (!reason) return;

      const msg = typeof reason === 'string' ? reason : reason.message || '';
      if (isValidationWarning(msg)) return;

      reportInternalError(reason, {
        action: 'unhandled_promise_rejection',
      });
    } catch {}
  });
}
