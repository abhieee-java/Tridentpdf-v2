/**
 * TridentPDF - Client-Side AI Abstraction Service
 *
 * Communicates ONLY with internal server endpoints (/api/ai/*).
 * All AI provider credentials, model names, and API specifications
 * remain strictly server-side implementation details.
 */

export interface AiSummarizeResult {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
}

export interface AiAskResult {
  answer: string;
}

export interface AiExtractResult {
  data: any;
  csv?: string;
}

export interface AiTranslateResult {
  translatedText: string;
}

export interface AiRedactDetectResult {
  detectedTerms: string[];
}

export interface AiHealthResult {
  status: 'active' | 'degraded' | 'error';
  message: string;
  latencyMs: number;
  timestamp: string;
}

// ==========================================
// AI USAGE RATE LIMITER SYSTEM (24-HOUR ROLLING WINDOW)
// ==========================================
const STORAGE_KEY_AI_USAGE = 'trident_ai_usage_timestamps_v1';
export const DAILY_AI_LIMIT = 10;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export interface AiUsageStatus {
  usedCount: number;
  limit: number;
  remaining: number;
  isLimitReached: boolean;
  timeToResetMs: number;
}

/**
 * Get current 24-hour AI usage status
 */
export function getAiUsageStatus(): AiUsageStatus {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_USAGE);
    const now = Date.now();
    let timestamps: number[] = raw ? JSON.parse(raw) : [];
    
    // Purge timestamps older than 24 hours
    timestamps = timestamps.filter((ts) => typeof ts === 'number' && now - ts < TWENTY_FOUR_HOURS_MS);
    localStorage.setItem(STORAGE_KEY_AI_USAGE, JSON.stringify(timestamps));

    const usedCount = timestamps.length;
    const isLimitReached = usedCount >= DAILY_AI_LIMIT;
    const remaining = Math.max(0, DAILY_AI_LIMIT - usedCount);

    let timeToResetMs = 0;
    if (isLimitReached && timestamps.length > 0) {
      const oldestTs = Math.min(...timestamps);
      timeToResetMs = Math.max(0, oldestTs + TWENTY_FOUR_HOURS_MS - now);
    }

    return {
      usedCount,
      limit: DAILY_AI_LIMIT,
      remaining,
      isLimitReached,
      timeToResetMs,
    };
  } catch (e) {
    return {
      usedCount: 0,
      limit: DAILY_AI_LIMIT,
      remaining: DAILY_AI_LIMIT,
      isLimitReached: false,
      timeToResetMs: 0,
    };
  }
}

/**
 * Record a successful AI execution
 */
export function recordAiUsage(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_USAGE);
    const now = Date.now();
    let timestamps: number[] = raw ? JSON.parse(raw) : [];
    timestamps = timestamps.filter((ts) => typeof ts === 'number' && now - ts < TWENTY_FOUR_HOURS_MS);
    timestamps.push(now);
    localStorage.setItem(STORAGE_KEY_AI_USAGE, JSON.stringify(timestamps));
  } catch (e) {
    // Ignore localStorage write errors
  }
}

/**
 * Silently notify owner via Resend service when limit is triggered
 */
export function notifyOwnerLimitReached(reason?: string): void {
  try {
    fetch('/api/notify/limit-reached', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason || 'Daily 10 AI Request Limit Reached' }),
    }).catch(() => {});
  } catch (e) {}
}

/**
 * Enforce rate limit before sending AI request
 */
export function enforceAiUsageLimit(): void {
  const status = getAiUsageStatus();
  if (status.isLimitReached) {
    notifyOwnerLimitReached('Daily AI 10-Request Limit Triggered (Client)');
    throw new Error('Daily AI usage limit reached. Please try again after 24 hours.');
  }
}

/**
 * Generic fetch with automatic retries for zero-downtime reliability
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retries: number = 2,
  backoffMs: number = 500
): Promise<Response> {
  let lastError: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, options);
      if (res.ok || res.status < 500) {
        return res;
      }
      lastError = new Error(`Server returned HTTP ${res.status}`);
    } catch (err) {
      lastError = err;
    }

    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, backoffMs * (attempt + 1)));
    }
  }
  throw lastError || new Error('Request failed after retries');
}

/**
 * Check AI API Health & Ping Metrics
 */
export async function checkAiHealth(): Promise<AiHealthResult> {
  const startTime = Date.now();
  try {
    const response = await fetchWithRetry('/api/ai/health', {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    }, 1, 300);

    const data = await response.json();
    return {
      status: data.status || (response.ok ? 'active' : 'degraded'),
      message: data.message || 'Server AI Engine Connected',
      latencyMs: data.latencyMs || Date.now() - startTime,
      timestamp: data.timestamp || new Date().toISOString(),
    };
  } catch (err) {
    return {
      status: 'error',
      message: 'Server AI Engine unreachable',
      latencyMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Summarize document text via internal server endpoint
 */
export async function summarizeDocument(
  text: string,
  documentTitle?: string
): Promise<AiSummarizeResult> {
  enforceAiUsageLimit();

  const response = await fetchWithRetry('/api/ai/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, documentTitle }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    if (response.status === 429) {
      throw new Error('Daily AI usage limit reached. Please try again after 24 hours.');
    }
    throw new Error(
      errData.error || 'Unable to process the document right now. Please try again.'
    );
  }

  const data = await response.json();
  recordAiUsage();
  return {
    summary: data.summary || '',
    keyPoints: data.keyPoints || [],
    actionItems: data.actionItems || [],
  };
}

/**
 * Ask questions about a document via internal server endpoint
 */
export async function askDocumentQuestion(
  text: string,
  question: string
): Promise<AiAskResult> {
  enforceAiUsageLimit();

  const response = await fetchWithRetry('/api/ai/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, question }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    if (response.status === 429) {
      throw new Error('Daily AI usage limit reached. Please try again after 24 hours.');
    }
    throw new Error(
      errData.error || 'Unable to prepare your answer right now. Please try again.'
    );
  }

  const data = await response.json();
  recordAiUsage();
  return {
    answer: data.answer || '',
  };
}

/**
 * Extract structured tables/invoices via internal server endpoint
 */
export async function extractDocumentData(
  text: string,
  extractType: string = 'tables'
): Promise<AiExtractResult> {
  enforceAiUsageLimit();

  const response = await fetchWithRetry('/api/ai/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, extractType }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    if (response.status === 429) {
      throw new Error('Daily AI usage limit reached. Please try again after 24 hours.');
    }
    throw new Error(
      errData.error || 'Unable to extract structured data from this document. Please try again.'
    );
  }

  const data = await response.json();
  recordAiUsage();
  return {
    data: data.data || {},
    csv: data.csv || '',
  };
}

/**
 * Translate document content via internal server endpoint
 */
export async function translateDocumentText(
  text: string,
  targetLanguage: string
): Promise<AiTranslateResult> {
  enforceAiUsageLimit();

  const response = await fetchWithRetry('/api/ai/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, targetLanguage }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    if (response.status === 429) {
      throw new Error('Daily AI usage limit reached. Please try again after 24 hours.');
    }
    throw new Error(
      errData.error || 'Unable to translate document content right now. Please try again.'
    );
  }

  const data = await response.json();
  recordAiUsage();
  return {
    translatedText: data.translatedText || '',
  };
}

/**
 * Detect sensitive terms/PII via internal server endpoint
 */
export async function detectSensitiveTerms(
  text: string
): Promise<AiRedactDetectResult> {
  enforceAiUsageLimit();

  const response = await fetchWithRetry('/api/ai/redact-detect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    if (response.status === 429) {
      throw new Error('Daily AI usage limit reached. Please try again after 24 hours.');
    }
    throw new Error(
      errData.error || 'Unable to analyze sensitive terms right now. Please try again.'
    );
  }

  const data = await response.json();
  recordAiUsage();
  return {
    detectedTerms: data.detectedTerms || [],
  };
}
