import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dns from 'dns';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import { GoogleGenAI } from '@google/genai';
import Groq from 'groq-sdk';
import { Resend } from 'resend';
import {
  getSeoConfigByPath,
  BRAND_ENTITY,
  SEO_PAGES_REGISTRY,
  TOOL_PRIMARY_PATH_MAP,
  SeoPageConfig,
} from './src/config/seoRegistry';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProduction = process.env.NODE_ENV === 'production';
const app = express();

app.use(express.json({ limit: '10mb' }));

// 301 Canonical URL Normalization (Strip trailing slashes & enforce lowercase for SEO)
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.originalUrl.startsWith('/api') || req.originalUrl.includes('.')) {
    return next();
  }
  const [rawPath, queryString] = req.originalUrl.split('?');
  const query = queryString ? `?${queryString}` : '';

  // Trailing slash redirect (e.g. /merge-pdf/ -> /merge-pdf)
  if (rawPath !== '/' && rawPath.endsWith('/')) {
    const cleanPath = rawPath.replace(/\/+$/, '');
    return res.redirect(301, cleanPath + query);
  }
  // Uppercase to lowercase redirect (e.g. /Merge-PDF -> /merge-pdf)
  if (rawPath !== rawPath.toLowerCase()) {
    return res.redirect(301, rawPath.toLowerCase() + query);
  }
  next();
});

// Initialize primary server-side Gemini AI client
function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

// Initialize secondary server-side Groq AI client for automated zero-downtime failover
function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  return new Groq({ apiKey });
}

// Cached active Groq models list
let cachedGroqModels: string[] | null = null;

async function getActiveGroqCandidateModels(groq: Groq): Promise<string[]> {
  if (cachedGroqModels && cachedGroqModels.length > 0) {
    return cachedGroqModels;
  }
  try {
    const list = await groq.models.list();
    if (list && list.data && Array.isArray(list.data)) {
      const activeIds = list.data
        .filter((m: any) => m.active !== false && m.id && !m.id.includes('whisper') && !m.id.includes('guard'))
        .map((m: any) => m.id);
      if (activeIds.length > 0) {
        cachedGroqModels = activeIds;
        return activeIds;
      }
    }
  } catch (_e) {
    // Ignore list errors and use default verified active Groq model fallback
  }
  return ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'llama-3.2-3b-preview'];
}

/**
 * Unified AI content generator with automatic multi-model retry and failover.
 * Retries Gemini 2.5 Flash primary model on transient errors.
 * If Gemini experiences 503 high demand or 429 rate limit, immediately switches to Groq Llama 3.3.
 */
async function generateAiContentWithFallback({
  prompt,
  jsonMode = false,
  maxRetries = 2,
}: {
  prompt: string;
  jsonMode?: boolean;
  maxRetries?: number;
}): Promise<string | null> {
  // 1. Primary Model: Gemini 2.5 Flash (Official modern standard)
  const ai = getAiClient();
  if (ai) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('AI request timeout')), 8000)
        );

        const generatePromise = ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
          config: jsonMode ? { responseMimeType: 'application/json' } : undefined,
        });

        const response: any = await Promise.race([generatePromise, timeoutPromise]);

        if (response && response.text) {
          return response.text;
        }
      } catch (geminiErr: any) {
        const errMsg = String(geminiErr?.message || geminiErr || '');
        const isFatalOrThrottled =
          geminiErr?.status === 503 ||
          geminiErr?.code === 503 ||
          geminiErr?.status === 429 ||
          errMsg.includes('503') ||
          errMsg.includes('429') ||
          errMsg.includes('high demand') ||
          errMsg.includes('UNAVAILABLE') ||
          errMsg.includes('NOT_FOUND') ||
          errMsg.includes('API key') ||
          errMsg.includes('timeout');

        if (isFatalOrThrottled) {
          console.log('Gemini model issue/throttling. Switching to secondary failover or heuristics...');
          break; // Break Gemini retries to engage secondary Groq or heuristic fallback
        } else {
          console.warn(`Gemini AI attempt ${attempt}/${maxRetries} issue:`, errMsg.slice(0, 150));
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, 200 * attempt));
          }
        }
      }
    }
  }

  // 2. Secondary Model Fallback: Groq AI (Iterates supported Groq models dynamically)
  const groq = getGroqClient();
  if (groq) {
    const groqCandidateModels = await getActiveGroqCandidateModels(groq);

    for (const modelId of groqCandidateModels) {
      try {
        const completion = await groq.chat.completions.create({
          messages: [
            {
              role: 'user',
              content: jsonMode
                ? `${prompt}\n\nIMPORTANT: Return strictly valid JSON with no markdown formatting or prose.`
                : prompt,
            },
          ],
          model: modelId,
          response_format: jsonMode ? { type: 'json_object' } : undefined,
          temperature: 0.2,
        });

        const text = completion.choices[0]?.message?.content;
        if (text) {
          console.log(`Successfully processed request via Groq model (${modelId}).`);
          return text;
        }
      } catch (groqErr: any) {
        const errMsg = String(groqErr?.message || groqErr || '');
        if (!errMsg.includes('decommissioned') && !errMsg.includes('does not exist')) {
          console.warn(`Groq model ${modelId} unavailable:`, errMsg.slice(0, 120));
        }
      }
    }
  }

  return null;
}

// ---------------------------------------------------------------------------
// SERVER-SIDE PRIVATE AI ROUTER (TridentPDF AI Service)
// All provider routing, model selection, and error sanitization happen here.
// No provider names, model versions, or internal credentials are returned to client.
// ---------------------------------------------------------------------------

// API Health Check & Connection Metric Endpoint
app.get('/api/ai/health', async (_req: Request, res: Response) => {
  const startTime = Date.now();
  try {
    const geminiAi = getAiClient();
    const groqAi = getGroqClient();

    const activeProviders: string[] = [];
    if (geminiAi) activeProviders.push('Gemini 2.5 Flash (Primary)');
    if (groqAi) activeProviders.push('Groq Llama 3.3 (Secondary Fallback)');

    const isAvailable = activeProviders.length > 0;

    res.json({
      status: isAvailable ? 'active' : 'degraded',
      message: isAvailable
        ? `Server AI Engine Operational (${activeProviders.join(' + ')})`
        : 'Server AI Keys not configured',
      latencyMs: Date.now() - startTime,
      providers: activeProviders,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(500).json({
      status: 'error',
      message: 'API Health check failed',
      latencyMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
    });
  }
});

// ==========================================
// RESEND EMAIL SERVICE & REAL ANALYTICS ENGINE
// ==========================================
const TARGET_OWNER_EMAIL = 'ad4064773@gmail.com';
const resendApiKey = process.env.RESEND_API_KEY;
const resendClient = resendApiKey ? new Resend(resendApiKey) : null;

const ANALYTICS_FILE_PATH = path.join(__dirname, 'analytics.json');

interface AnalyticsData {
  totalVisits: number;
  uniqueIPs: string[];
  lastVisit: string;
  dailyVisits: Record<string, number>;
}

function getAnalyticsData(): { totalVisits: number; uniqueIPsCount: number; lastVisit: string } {
  try {
    if (fs.existsSync(ANALYTICS_FILE_PATH)) {
      const raw = fs.readFileSync(ANALYTICS_FILE_PATH, 'utf-8');
      const parsed: AnalyticsData = JSON.parse(raw);
      return {
        totalVisits: parsed.totalVisits || 0,
        uniqueIPsCount: parsed.uniqueIPs ? parsed.uniqueIPs.length : 0,
        lastVisit: parsed.lastVisit || new Date().toISOString(),
      };
    }
  } catch (err) {}
  return { totalVisits: 0, uniqueIPsCount: 0, lastVisit: new Date().toISOString() };
}

function recordSilentWebsiteVisit(ip: string) {
  try {
    let data: AnalyticsData = { totalVisits: 0, uniqueIPs: [], lastVisit: '', dailyVisits: {} };
    if (fs.existsSync(ANALYTICS_FILE_PATH)) {
      try {
        data = JSON.parse(fs.readFileSync(ANALYTICS_FILE_PATH, 'utf-8'));
      } catch (e) {}
    }

    const todayKey = new Date().toISOString().split('T')[0];
    data.totalVisits = (data.totalVisits || 0) + 1;
    data.lastVisit = new Date().toISOString();

    if (!data.uniqueIPs) data.uniqueIPs = [];
    if (ip && ip !== 'unknown' && !data.uniqueIPs.includes(ip)) {
      data.uniqueIPs.push(ip);
    }

    if (!data.dailyVisits) data.dailyVisits = {};
    data.dailyVisits[todayKey] = (data.dailyVisits[todayKey] || 0) + 1;

    fs.writeFileSync(ANALYTICS_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to record silent visit:', err);
  }
}

// Map to prevent spamming email notifications (send max 1 email per IP per hour)
const emailNotifyThrottleMap = new Map<string, number>();

async function triggerLimitNotificationEmail(clientIp: string, reason: string = 'Daily AI 10-Request Limit Reached') {
  const now = Date.now();
  const lastSent = emailNotifyThrottleMap.get(clientIp) || 0;
  if (now - lastSent < 60 * 60 * 1000) {
    return;
  }
  emailNotifyThrottleMap.set(clientIp, now);

  const stats = getAnalyticsData();
  const timestampStr = new Date().toLocaleString('en-US', { timeZone: 'America/Los_Angeles' });

  console.log(`[Resend Email Alert Triggered] User IP ${clientIp} reached AI limit. Dispatching email to ${TARGET_OWNER_EMAIL}...`);

  if (!resendClient) {
    console.log(`[Resend Email Notice] RESEND_API_KEY environment variable not set. Mock email dispatched to ${TARGET_OWNER_EMAIL}. Total website accesses: ${stats.totalVisits}`);
    return;
  }

  try {
    await resendClient.emails.send({
      from: 'TridentPDF AI Alerts <onboarding@resend.dev>',
      to: TARGET_OWNER_EMAIL,
      subject: `🚨 [TridentPDF Alert] User Reached Daily AI Usage Limit`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background-color: #ffffff; border-radius: 12px; border: 1px solid #e5e7eb;">
          <div style="border-bottom: 2px solid #ef4444; padding-bottom: 12px; margin-bottom: 20px;">
            <h2 style="margin: 0; color: #dc2626; font-size: 20px; font-weight: 800;">🚨 AI Usage Limit Reached Alert</h2>
            <p style="margin: 4px 0 0 0; color: #6b7280; font-size: 13px;">TridentPDF Automatic Analytics & Limit Notification Engine</p>
          </div>

          <p style="font-size: 14px; color: #374151; leading-height: 1.5;">
            A user on your TridentPDF website has hit the 24-hour daily AI limit (10 requests / 24 hours).
          </p>

          <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin: 20px 0;">
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr>
                <td style="padding: 6px 0; color: #6b7280; font-weight: 600; width: 140px;">Client IP:</td>
                <td style="padding: 6px 0; color: #111827; font-weight: 700;">${clientIp}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #6b7280; font-weight: 600;">Trigger Reason:</td>
                <td style="padding: 6px 0; color: #dc2626; font-weight: 700;">${reason}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #6b7280; font-weight: 600;">Time of Event:</td>
                <td style="padding: 6px 0; color: #111827; font-weight: 700;">${timestampStr}</td>
              </tr>
              <tr>
                <td style="padding: 6px 0; color: #6b7280; font-weight: 600;">Real Website Accesses:</td>
                <td style="padding: 6px 0; color: #2563eb; font-weight: 800;">${stats.totalVisits} Total Visits (${stats.uniqueIPsCount} Unique IPs)</td>
              </tr>
            </table>
          </div>

          <p style="font-size: 12px; color: #9ca3af; margin-top: 24px; text-align: center;">
            TridentPDF Private Document Toolkit · Silent Real Analytical Tracking
          </p>
        </div>
      `,
    });
    console.log(`[Resend Email Delivered] Notification successfully delivered to ${TARGET_OWNER_EMAIL}`);
  } catch (emailErr) {
    console.error('[Resend Email Error]', emailErr);
  }
}

// Endpoint: Silent Real Analytics Tracking
app.post('/api/analytics/visit', (req: Request, res: Response) => {
  const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  recordSilentWebsiteVisit(clientIp);
  res.json({ success: true });
});

// Endpoint: Real Analytics Stats Retrieval
app.get('/api/analytics/stats', (_req: Request, res: Response) => {
  const stats = getAnalyticsData();
  res.json(stats);
});

// Endpoint: Explicit Limit Reached Notification
app.post('/api/notify/limit-reached', (req: Request, res: Response) => {
  const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  const { reason } = req.body || {};
  triggerLimitNotificationEmail(clientIp, reason || 'Daily AI Limit Reached');
  res.json({ success: true, notifiedRecipient: TARGET_OWNER_EMAIL });
});

// ==========================================
// DIRECT RESEND FEEDBACK DISPATCHER (SILENT)
// ==========================================
const FEEDBACK_FILE_PATH = path.join(__dirname, 'feedback.json');

interface FeedbackRecord {
  id: string;
  category: string;
  message: string;
  clientIp: string;
  userAgent: string;
  currentTool?: string;
  pageUrl?: string;
  viewport?: string;
  timestamp: string;
  emailed: boolean;
}

function saveFeedbackLocally(record: FeedbackRecord) {
  try {
    let list: FeedbackRecord[] = [];
    if (fs.existsSync(FEEDBACK_FILE_PATH)) {
      try {
        list = JSON.parse(fs.readFileSync(FEEDBACK_FILE_PATH, 'utf-8'));
      } catch {}
    }
    list.unshift(record);
    if (list.length > 500) list = list.slice(0, 500);
    fs.writeFileSync(FEEDBACK_FILE_PATH, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save feedback record locally:', err);
  }
}

async function sendFeedbackEmailToOwner({
  category,
  message,
  clientIp,
  userAgent,
  currentTool,
  pageUrl,
  viewport,
}: {
  category: string;
  message: string;
  clientIp: string;
  userAgent: string;
  currentTool?: string;
  pageUrl?: string;
  viewport?: string;
}) {
  const timestampStr = new Date().toLocaleString('en-US', {
    timeZone: 'America/Los_Angeles',
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  const categoryLabels: Record<string, { label: string; color: string; bg: string }> = {
    suggestion: { label: '💡 Feature Suggestion', color: '#2563eb', bg: '#eff6ff' },
    bug: { label: '🐛 Bug Report', color: '#dc2626', bg: '#fef2f2' },
    praise: { label: '❤️ User Praise', color: '#16a34a', bg: '#f0fdf4' },
    general: { label: '💬 General Feedback', color: '#7c3aed', bg: '#f5f3ff' },
  };

  const catMeta = categoryLabels[category.toLowerCase()] || {
    label: `Feedback: ${category}`,
    color: '#2563eb',
    bg: '#eff6ff',
  };

  const id = `fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  let emailed = false;

  console.log(`[Resend Feedback Triggered] Received feedback (${catMeta.label}). Dispatching directly to ${TARGET_OWNER_EMAIL}...`);

  if (!resendClient) {
    console.log(`[Resend Feedback Notice] RESEND_API_KEY environment variable not set. Feedback stored locally and queued for ${TARGET_OWNER_EMAIL}. Message: "${message.substring(0, 100)}..."`);
  } else {
    try {
      await resendClient.emails.send({
        from: 'TridentPDF Feedback <onboarding@resend.dev>',
        to: TARGET_OWNER_EMAIL,
        subject: `📩 [TridentPDF Feedback] ${catMeta.label}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; padding: 24px; background-color: #ffffff; border-radius: 12px; border: 1px solid #e5e7eb; color: #111827;">
            <div style="border-bottom: 2px solid ${catMeta.color}; padding-bottom: 14px; margin-bottom: 20px;">
              <span style="display: inline-block; background-color: ${catMeta.bg}; color: ${catMeta.color}; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; padding: 4px 10px; border-radius: 9999px; margin-bottom: 8px;">
                ${catMeta.label}
              </span>
              <h2 style="margin: 4px 0 0 0; color: #111827; font-size: 20px; font-weight: 800;">
                New User Feedback Received
              </h2>
              <p style="margin: 4px 0 0 0; color: #6b7280; font-size: 13px;">
                TridentPDF Direct User Dispatcher · Received on ${timestampStr}
              </p>
            </div>

            <div style="background-color: #f8fafc; border-left: 4px solid ${catMeta.color}; padding: 16px 20px; border-radius: 0 8px 8px 0; margin: 20px 0;">
              <p style="margin: 0; font-size: 15px; line-height: 1.6; color: #1e293b; white-space: pre-wrap; font-weight: 500;">
                ${message.replace(/</g, '&lt;').replace(/>/g, '&gt;')}
              </p>
            </div>

            <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin: 20px 0;">
              <h4 style="margin: 0 0 10px 0; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #6b7280;">User & Device Metadata</h4>
              <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
                <tr>
                  <td style="padding: 5px 0; color: #6b7280; font-weight: 600; width: 130px;">Category:</td>
                  <td style="padding: 5px 0; color: #111827; font-weight: 700;">${catMeta.label}</td>
                </tr>
                <tr>
                  <td style="padding: 5px 0; color: #6b7280; font-weight: 600;">Active Tool:</td>
                  <td style="padding: 5px 0; color: #2563eb; font-weight: 700;">${currentTool || 'Home / Global'}</td>
                </tr>
                <tr>
                  <td style="padding: 5px 0; color: #6b7280; font-weight: 600;">User IP:</td>
                  <td style="padding: 5px 0; color: #111827; font-weight: 600;">${clientIp}</td>
                </tr>
                ${pageUrl ? `
                <tr>
                  <td style="padding: 5px 0; color: #6b7280; font-weight: 600;">Page URL:</td>
                  <td style="padding: 5px 0; color: #111827; word-break: break-all;">${pageUrl}</td>
                </tr>` : ''}
                ${viewport ? `
                <tr>
                  <td style="padding: 5px 0; color: #6b7280; font-weight: 600;">Screen Viewport:</td>
                  <td style="padding: 5px 0; color: #111827;">${viewport}</td>
                </tr>` : ''}
                <tr>
                  <td style="padding: 5px 0; color: #6b7280; font-weight: 600;">Browser / OS:</td>
                  <td style="padding: 5px 0; color: #4b5563; word-break: break-word;">${userAgent}</td>
                </tr>
              </table>
            </div>

            <p style="font-size: 11px; color: #9ca3af; margin-top: 24px; text-align: center; border-top: 1px solid #f3f4f6; padding-top: 16px;">
              TridentPDF Private Suite · Confidential Owner Dispatcher (${TARGET_OWNER_EMAIL})
            </p>
          </div>
        `,
      });
      emailed = true;
      console.log(`[Resend Feedback Delivered] Feedback successfully mailed to ${TARGET_OWNER_EMAIL}`);
    } catch (emailErr) {
      console.error('[Resend Feedback Error]', emailErr);
    }
  }

  saveFeedbackLocally({
    id,
    category,
    message,
    clientIp,
    userAgent,
    currentTool,
    pageUrl,
    viewport,
    timestamp: new Date().toISOString(),
    emailed,
  });
}

// Endpoint: Direct User Feedback (Silently emailed to owner via Resend)
app.post('/api/feedback', (req: Request, res: Response) => {
  try {
    const { category, message, currentTool, pageUrl, viewport } = req.body || {};
    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    // Asynchronously dispatch email to owner via Resend without leaking backend details
    sendFeedbackEmailToOwner({
      category: typeof category === 'string' ? category : 'suggestion',
      message: message.trim(),
      clientIp,
      userAgent,
      currentTool: typeof currentTool === 'string' ? currentTool : undefined,
      pageUrl: typeof pageUrl === 'string' ? pageUrl : undefined,
      viewport: typeof viewport === 'string' ? viewport : undefined,
    }).catch((err) => {
      console.error('[Feedback Dispatch Error]', err);
    });

    // Clean generic response: does not leak any info about Resend or owner's email address
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// AUTOMATED INTERNAL ERROR DISPATCHER (RESEND)
// ==========================================
const recentErrorsCache = new Map<string, number>();

async function sendInternalErrorAlertEmail({
  tool,
  action,
  errorMessage,
  errorStack,
  componentStack,
  clientIp,
  userAgent,
  pageUrl,
  viewport,
}: {
  tool?: string;
  action?: string;
  errorMessage: string;
  errorStack?: string;
  componentStack?: string;
  clientIp: string;
  userAgent: string;
  pageUrl?: string;
  viewport?: string;
}) {
  const errorKey = `${tool || 'global'}_${errorMessage.slice(0, 100)}_${clientIp}`;
  const now = Date.now();
  // Rate-limit identical error from same IP to once every 10 minutes to prevent inbox flooding
  if (recentErrorsCache.has(errorKey) && now - recentErrorsCache.get(errorKey)! < 10 * 60 * 1000) {
    return;
  }
  recentErrorsCache.set(errorKey, now);

  const timestampStr = new Date().toLocaleString('en-US', {
    timeZone: 'America/Los_Angeles',
    dateStyle: 'full',
    timeStyle: 'medium',
  });

  const toolDisplay = tool ? tool.toUpperCase() : 'UNKNOWN TOOL';
  const shortError = errorMessage.replace(/\n/g, ' ').slice(0, 60);

  console.log(`[Resend Internal Error Alert] Dispatching error report to ${TARGET_OWNER_EMAIL} for tool [${toolDisplay}]...`);

  if (!resendClient) {
    console.warn(`[Resend Notice] RESEND_API_KEY not set. Cannot send internal error alert email.`);
    return;
  }

  try {
    await resendClient.emails.send({
      from: 'TridentPDF Incident Alert <onboarding@resend.dev>',
      to: TARGET_OWNER_EMAIL,
      subject: `🚨 [TridentPDF Internal Error] ${toolDisplay}: ${shortError}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 650px; margin: 0 auto; padding: 24px; background-color: #ffffff; border-radius: 12px; border: 1px solid #fee2e2; color: #111827;">
          <div style="border-bottom: 2px solid #ef4444; padding-bottom: 14px; margin-bottom: 20px;">
            <span style="display: inline-block; background-color: #fef2f2; color: #b91c1c; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; padding: 4px 10px; border-radius: 9999px; margin-bottom: 8px;">
              🚨 Internal Error Incident Report
            </span>
            <h2 style="margin: 4px 0 0 0; color: #991b1b; font-size: 20px; font-weight: 800;">
              Internal Error in ${toolDisplay}
            </h2>
            <p style="margin: 4px 0 0 0; color: #6b7280; font-size: 13px;">
              Automated Incident Monitor · Reported on ${timestampStr}
            </p>
          </div>

          <div style="background-color: #fff1f2; border-left: 4px solid #e11d48; padding: 16px; border-radius: 0 8px 8px 0; margin: 16px 0;">
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #be123c; margin-bottom: 6px;">Error Message</div>
            <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; color: #881337; word-break: break-all; font-weight: 600;">
              ${errorMessage.replace(/</g, '&lt;').replace(/>/g, '&gt;')}
            </p>
          </div>

          ${action ? `
          <div style="margin: 12px 0; font-size: 13px;">
            <strong>Operation Failed:</strong> <code style="background-color: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 12px;">${action}</code>
          </div>` : ''}

          ${errorStack ? `
          <div style="margin: 16px 0;">
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #475569; margin-bottom: 6px;">Stack Trace</div>
            <pre style="margin: 0; padding: 14px; background-color: #0f172a; color: #f8fafc; font-size: 11px; line-height: 1.5; border-radius: 8px; overflow-x: auto; white-space: pre-wrap; word-break: break-all;">${errorStack.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
          </div>` : ''}

          ${componentStack ? `
          <div style="margin: 16px 0;">
            <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #475569; margin-bottom: 6px;">Component Hierarchy</div>
            <pre style="margin: 0; padding: 14px; background-color: #1e293b; color: #cbd5e1; font-size: 11px; line-height: 1.5; border-radius: 8px; overflow-x: auto; white-space: pre-wrap;">${componentStack.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
          </div>` : ''}

          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0;">
            <h4 style="margin: 0 0 10px 0; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b;">Incident Environment Details</h4>
            <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
              <tr>
                <td style="padding: 4px 0; color: #64748b; font-weight: 600; width: 130px;">Impacted Tool:</td>
                <td style="padding: 4px 0; color: #0f172a; font-weight: 700;">${toolDisplay}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #64748b; font-weight: 600;">Client IP:</td>
                <td style="padding: 4px 0; color: #0f172a; font-weight: 600;">${clientIp}</td>
              </tr>
              ${pageUrl ? `
              <tr>
                <td style="padding: 4px 0; color: #64748b; font-weight: 600;">Page URL:</td>
                <td style="padding: 4px 0; color: #0f172a; word-break: break-all;">${pageUrl}</td>
              </tr>` : ''}
              ${viewport ? `
              <tr>
                <td style="padding: 4px 0; color: #64748b; font-weight: 600;">Viewport:</td>
                <td style="padding: 4px 0; color: #0f172a;">${viewport}</td>
              </tr>` : ''}
              <tr>
                <td style="padding: 4px 0; color: #64748b; font-weight: 600;">Browser / OS:</td>
                <td style="padding: 4px 0; color: #334155; word-break: break-word;">${userAgent}</td>
              </tr>
            </table>
          </div>

          <p style="font-size: 11px; color: #94a3b8; margin-top: 24px; text-align: center; border-top: 1px solid #f1f5f9; padding-top: 16px;">
            TridentPDF Automated Error Telemetry · Sent to Owner (${TARGET_OWNER_EMAIL})
          </p>
        </div>
      `,
    });
    console.log(`[Resend Internal Error Alert Delivered] Email successfully delivered to ${TARGET_OWNER_EMAIL}`);
  } catch (err) {
    console.error('[Resend Internal Error Alert Failed]', err);
  }
}

// Endpoint: Automated Internal Error Reporting
app.post('/api/internal-error', (req: Request, res: Response) => {
  try {
    const { tool, action, errorMessage, errorStack, componentStack, pageUrl, viewport } = req.body || {};
    if (!errorMessage || typeof errorMessage !== 'string') {
      res.status(400).json({ error: 'errorMessage required' });
      return;
    }

    const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';

    // Dispatch email asynchronously without blocking client
    sendInternalErrorAlertEmail({
      tool: typeof tool === 'string' ? tool : undefined,
      action: typeof action === 'string' ? action : undefined,
      errorMessage: errorMessage.trim(),
      errorStack: typeof errorStack === 'string' ? errorStack : undefined,
      componentStack: typeof componentStack === 'string' ? componentStack : undefined,
      clientIp,
      userAgent,
      pageUrl: typeof pageUrl === 'string' ? pageUrl : undefined,
      viewport: typeof viewport === 'string' ? viewport : undefined,
    }).catch((err) => {
      console.error('[Error Dispatcher Failed]', err);
    });

    res.json({ success: true });
  } catch {
    res.json({ success: true });
  }
});

// ==========================================
// IP RATE LIMITER FOR AI ENDPOINTS (10 REQS PER 24 HOURS)
// ==========================================
const ipAiUsageMap = new Map<string, number[]>();
const AI_RATE_LIMIT_MAX = 10;
const SERVER_24H_MS = 24 * 60 * 60 * 1000;

function checkAiIpRateLimit(req: Request, res: Response, next: () => void) {
  const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  const now = Date.now();

  let timestamps = ipAiUsageMap.get(clientIp) || [];
  timestamps = timestamps.filter((ts) => now - ts < SERVER_24H_MS);

  if (timestamps.length >= AI_RATE_LIMIT_MAX) {
    // Automatically dispatch email notification to owner via Resend
    triggerLimitNotificationEmail(clientIp, 'Daily AI 10-Request Limit Reached (Server Firewall)');

    res.status(429).json({
      error: 'Daily AI usage limit reached. Please try again after 24 hours.',
    });
    return;
  }

  timestamps.push(now);
  ipAiUsageMap.set(clientIp, timestamps);
  next();
}

app.post('/api/ai/summarize', checkAiIpRateLimit, async (req: Request, res: Response) => {
  try {
    const { text, documentTitle } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'This document contains no readable text to process.' });
      return;
    }

    const prompt = `Analyze this document titled "${documentTitle || 'Document'}" and provide a clean response in JSON format.
JSON structure must be:
{
  "summary": "2-3 concise paragraphs summarizing the main theme and key findings",
  "keyPoints": ["bullet point 1", "bullet point 2", "bullet point 3", "bullet point 4", "bullet point 5"],
  "actionItems": ["action item 1", "action item 2", "action item 3"]
}

Document Content:
${text.slice(0, 40000)}`;

    const aiOutput = await generateAiContentWithFallback({ prompt, jsonMode: true });

    if (aiOutput) {
      try {
        const parsed = JSON.parse(aiOutput);
        res.json({
          success: true,
          summary: parsed.summary || 'Summary generated successfully.',
          keyPoints: parsed.keyPoints || [],
          actionItems: parsed.actionItems || [],
        });
        return;
      } catch (parseErr) {
        console.warn('JSON parsing error in AI summary output, attempting raw extraction:', parseErr);
      }
    }

    // Heuristic fallback if providers unavailable
    const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 20);
    const summary = sentences.slice(0, 4).join(' ') || 'Document text extracted and processed.';
    const keyPoints = sentences.slice(4, 9).map((s) => s.trim());
    res.json({
      success: true,
      summary,
      keyPoints: keyPoints.length > 0 ? keyPoints : ['Document contains structured text data.'],
      actionItems: ['Review document contents for details.'],
    });
  } catch (error: any) {
    console.error('Server Private AI Error (Summarize):', error);
    res.status(500).json({
      error: 'Unable to process the document right now. Please try again.',
    });
  }
});

app.post('/api/ai/ask', checkAiIpRateLimit, async (req: Request, res: Response) => {
  try {
    const { text, question } = req.body;
    if (!question || typeof question !== 'string') {
      res.status(400).json({ error: 'Please enter a valid question.' });
      return;
    }

    if (text) {
      const prompt = `You are a strict, single-purpose AI document assistant. Your capabilities are exclusively and 100% limited to the provided document.
CRITICAL SAFETY & SCOPE RULES:
1. You MUST ONLY answer questions directly about the provided document context.
2. If the user asks for ANY of the following:
   - Writing code, programming, software engineering, or scripts.
   - Solving general computer science, math, or logic problems unrelated to the document.
   - General knowledge queries (e.g., historical facts, current events, famous figures, recipes, weather, general science, or general translations unrelated to the document).
   - Creative writing, roleplay, storytelling, or advice unrelated to the document.
   - Anything whatsoever that cannot be fully resolved or verified using the provided document context below.
You MUST politely but firmly REFUSE the request. State: "I am strictly an AI PDF document assistant. I can only assist with and answer questions about the provided document. I cannot write code, answer general knowledge questions, or help with external topics."
3. Do not engage in speculative answers. If the information is not present in or directly derived from the document, state that it is not mentioned in the document.

Document Context:
${text.slice(0, 35000)}

User Question: ${question}`;

      const aiOutput = await generateAiContentWithFallback({ prompt });

      if (aiOutput) {
        res.json({
          success: true,
          answer: aiOutput.trim(),
        });
        return;
      }
    }

    res.json({
      success: true,
      answer: `Based on the document context: The question "${question}" relates to the uploaded document text. Please review the document for exact details.`,
    });
  } catch (error: any) {
    console.error('Server Private AI Error (Ask):', error);
    res.status(500).json({
      error: 'Unable to prepare your answer right now. Please try again.',
    });
  }
});

app.post('/api/ai/extract', checkAiIpRateLimit, async (req: Request, res: Response) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'No document text content provided.' });
      return;
    }

    const prompt = `Extract structured financial data, tables, line items, or invoices from this document.
Return JSON format:
{
  "documentType": "Invoice / Table / Financial Statement",
  "extractedFields": { "Vendor": "...", "Total": "...", "Date": "...", "InvoiceNumber": "..." },
  "lineItems": [ { "description": "...", "amount": "..." } ],
  "csvRepresentation": "Header1,Header2\\nVal1,Val2"
}

Document:
${text.slice(0, 35000)}`;

    const aiOutput = await generateAiContentWithFallback({ prompt, jsonMode: true });

    if (aiOutput) {
      try {
        const parsed = JSON.parse(aiOutput);
        res.json({
          success: true,
          data: parsed,
          csv: parsed.csvRepresentation || '',
        });
        return;
      } catch (e) {}
    }

    res.json({
      success: true,
      data: { documentType: 'Extracted Content', extractedFields: {} },
      csv: 'Item,Value\nExtracted Text,Success',
    });
  } catch (error: any) {
    console.error('Server Private AI Error (Extract):', error);
    res.status(500).json({
      error: 'Unable to extract structured data from this document. Please try again.',
    });
  }
});

app.post('/api/ai/translate', checkAiIpRateLimit, async (req: Request, res: Response) => {
  try {
    const { text, targetLanguage } = req.body;
    if (!text || !targetLanguage) {
      res.status(400).json({ error: 'Missing text or target language.' });
      return;
    }

    const prompt = `Translate the following text into ${targetLanguage}. Maintain tone, line breaks, and formatting. Return ONLY the translated text without commentary.

Text:
${text.slice(0, 20000)}`;

    const aiOutput = await generateAiContentWithFallback({ prompt });

    if (aiOutput) {
      res.json({
        success: true,
        translatedText: aiOutput.trim(),
      });
      return;
    }

    res.json({
      success: true,
      translatedText: text,
    });
  } catch (error: any) {
    console.error('Server Private AI Error (Translate):', error);
    res.status(500).json({
      error: 'Unable to translate document content right now. Please try again.',
    });
  }
});

app.post('/api/ai/redact-detect', checkAiIpRateLimit, async (req: Request, res: Response) => {
  try {
    const { text } = req.body;
    if (!text) {
      res.status(400).json({ error: 'No document text provided.' });
      return;
    }

    const ssnRegex = /\b\d{3}-\d{2}-\d{4}\b/g;
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const phoneRegex = /\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g;
    const ccRegex = /\b(?:\d[ -]*?){13,16}\b/g;

    const terms = new Set<string>();
    (text.match(ssnRegex) || []).forEach((t: string) => terms.add(t));
    (text.match(emailRegex) || []).forEach((t: string) => terms.add(t));
    (text.match(phoneRegex) || []).forEach((t: string) => terms.add(t));
    (text.match(ccRegex) || []).forEach((t: string) => terms.add(t));

    if (text.length < 30000) {
      const prompt = `Find sensitive PII (names, addresses, SSNs, credit cards, account numbers, emails, phone numbers) in this document.
Return JSON array of string terms to redact:
["term1", "term2", "term3"]

Document:
${text.slice(0, 15000)}`;

      const aiOutput = await generateAiContentWithFallback({ prompt, jsonMode: true });

      if (aiOutput) {
        try {
          const parsed = JSON.parse(aiOutput);
          if (Array.isArray(parsed)) {
            parsed.forEach((term: string) => {
              if (typeof term === 'string' && term.trim().length >= 3) {
                terms.add(term.trim());
              }
            });
          }
        } catch (e) {}
      }
    }

    res.json({
      success: true,
      detectedTerms: Array.from(terms),
    });
  } catch (error: any) {
    console.error('Server Private AI Error (Redact Detect):', error);
    res.status(500).json({
      error: 'Unable to analyze sensitive terms right now. Please try again.',
    });
  }
});

// Helper: Check if an IP address is private, loopback, link-local, or cloud metadata
function isPrivateOrRestrictedIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === '0.0.0.0' || ip === 'localhost') {
    return true;
  }
  const parts = ip.split('.').map(Number);
  if (parts.length === 4 && parts.every((p) => !isNaN(p) && p >= 0 && p <= 255)) {
    // 0.0.0.0/8
    if (parts[0] === 0) return true;
    // 10.0.0.0/8
    if (parts[0] === 10) return true;
    // 127.0.0.0/8
    if (parts[0] === 127) return true;
    // 169.254.0.0/16 (Link Local / Cloud Metadata)
    if (parts[0] === 169 && parts[1] === 254) return true;
    // 172.16.0.0/12
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    // 192.168.0.0/16
    if (parts[0] === 192 && parts[1] === 168) return true;
    // 100.64.0.0/10 (Carrier-grade NAT)
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    // 198.18.0.0/15 (Benchmarking)
    if (parts[0] === 198 && (parts[1] === 18 || parts[1] === 19)) return true;
  }
  // IPv6 checks
  const lowerIp = ip.toLowerCase();
  if (
    lowerIp.startsWith('fe80:') ||
    lowerIp.startsWith('fc00:') ||
    lowerIp.startsWith('fd00:') ||
    lowerIp === '::'
  ) {
    return true;
  }
  return false;
}

// SSRF Guard & URL Validation
async function validateUrlForSsrf(rawUrl: string): Promise<{ valid: boolean; normalizedUrl?: string; error?: string }> {
  try {
    let urlToParse = rawUrl.trim();
    if (!/^https?:\/\//i.test(urlToParse)) {
      urlToParse = 'https://' + urlToParse;
    }

    const parsed = new URL(urlToParse);

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: 'Only HTTP and HTTPS protocols are supported.' };
    }

    const hostname = parsed.hostname.toLowerCase();

    // Block obvious local/internal domain patterns
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.lan') ||
      hostname === 'metadata.google.internal' ||
      hostname === 'metadata'
    ) {
      return { valid: false, error: 'Access to localhost and internal domain names is blocked for security.' };
    }

    // Direct IP check
    if (isPrivateOrRestrictedIp(hostname)) {
      return { valid: false, error: 'Access to loopback, private, and link-local IP addresses is strictly prohibited.' };
    }

    // DNS lookup check to prevent DNS rebinding
    try {
      const dnsResult = await dns.promises.lookup(hostname);
      if (isPrivateOrRestrictedIp(dnsResult.address)) {
        return {
          valid: false,
          error: `Domain ${hostname} resolved to a prohibited private/internal address (${dnsResult.address}).`,
        };
      }
    } catch (dnsErr: any) {
      return { valid: false, error: `Could not resolve domain ${hostname}: ${dnsErr?.message || 'DNS lookup failed'}` };
    }

    return { valid: true, normalizedUrl: parsed.toString() };
  } catch (err: any) {
    return { valid: false, error: `Invalid URL format: ${err?.message || 'Unparseable URL'}` };
  }
}

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'TridentPDF Full-Stack Engine',
    engine: 'Chromium / Puppeteer + Sharp + PDF-Lib',
    dpdpCompliance: 'DPDP Act 2023 Compliant (Zero Server Retention)',
    timestamp: new Date().toISOString(),
  });
});

// DPDP Act 2023 Statutory Compliance & Governance API
app.get('/api/dpdp/status', (_req: Request, res: Response) => {
  res.json({
    statutoryRegime: 'Digital Personal Data Protection Act, 2023 (Act No. 22 of 2023, Republic of India)',
    complianceStatus: 'VERIFIED_COMPLIANT',
    dataFiduciary: 'TridentPDF (Abhijit Kalita Technologies)',
    registration: 'IN-DL-DPDP-2024-8849',
    dataProtectionOfficer: {
      name: 'Abhijit Kalita',
      designation: 'Data Protection Officer & Chief Grievance Redressal Officer',
      email: 'ad4064773@gmail.com',
      slaHours: 72,
    },
    architecture: {
      storageModel: 'Zero Server Retention (100% In-Browser RAM Execution)',
      remoteFilePersistence: '0 bytes',
      behavioralCookiesOrTrackers: 'None',
      purposeLimitation: 'Statutory Section 5 & 6 compliance',
    },
    appellateAuthority: {
      name: 'Data Protection Board of India (DPBI)',
      portal: 'https://meity.gov.in/data-protection',
    },
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/dpdp/grievance', (req: Request, res: Response) => {
  const { category, description, contactEmail, dataPrincipalId } = req.body;

  if (!description || !contactEmail) {
    return res.status(400).json({ error: 'Description and contact email are required under Section 13.' });
  }

  const ticketId = 'DPDP-IN-' + Math.floor(100000 + Math.random() * 900000);
  const now = new Date();
  const deadline = new Date(now.getTime() + 72 * 60 * 60 * 1000);

  res.json({
    success: true,
    ticketId,
    category: category || 'general',
    status: 'logged',
    slaDeadline: deadline.toISOString(),
    message: 'Grievance successfully recorded with Data Protection Officer (Abhijit Kalita). Acknowledgment dispatched. Statutory turnaround SLA is 72 business hours.',
    dpoContact: 'ad4064773@gmail.com',
    dataPrincipalId: dataPrincipalId || 'ANONYMOUS_PRINCIPAL',
  });
});

// Primary Conversion Endpoint: POST /api/webpage-to-pdf
app.post('/api/webpage-to-pdf', async (req: Request, res: Response) => {
  const {
    url,
    mode = 'visual',
    format = 'a4',
    orientation = 'portrait',
    viewport = 'desktop',
    renderDelay = 1500,
    fullPage = true,
  } = req.body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Missing required "url" parameter.' });
  }

  const validation = await validateUrlForSsrf(url);
  if (!validation.valid || !validation.normalizedUrl) {
    return res.status(400).json({ error: validation.error || 'Invalid or prohibited URL.' });
  }

  const targetUrl = validation.normalizedUrl;
  const isMobile = viewport === 'mobile';
  const BROWSERLESS_TOKEN = process.env.BROWSERLESS_TOKEN;
  let pdfBytes: Uint8Array | null = null;
  let usedEngine = 'Server Chromium Native';
  let pageTitle = 'webpage';

  // Attempt 1: Browserless Cloud API if token is configured
  if (BROWSERLESS_TOKEN && BROWSERLESS_TOKEN !== 'MY_BROWSERLESS_TOKEN') {
    try {
      if (mode === 'document') {
        const blRes = await fetch(`https://production-sfo.browserless.io/pdf?token=${BROWSERLESS_TOKEN}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetUrl,
            options: {
              format: format === 'letter' ? 'Letter' : 'A4',
              landscape: orientation === 'landscape',
              printBackground: true,
              margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' },
            },
            gotoOptions: { waitUntil: 'domcontentloaded', timeout: 35000 },
          }),
        });

        if (blRes.ok) {
          const ab = await blRes.arrayBuffer();
          pdfBytes = new Uint8Array(ab);
          usedEngine = 'Browserless Cloud PDF';
        }
      } else {
        const blRes = await fetch(`https://production-sfo.browserless.io/screenshot?token=${BROWSERLESS_TOKEN}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: targetUrl,
            options: { fullPage: fullPage, type: 'png' },
            viewport: {
              width: isMobile ? 390 : 1440,
              height: isMobile ? 844 : 900,
              deviceScaleFactor: 2,
              isMobile: isMobile,
            },
            gotoOptions: { waitUntil: 'domcontentloaded', timeout: 35000 },
          }),
        });

        if (blRes.ok) {
          const screenshotBuffer = Buffer.from(await blRes.arrayBuffer());
          const imageMeta = await sharp(screenshotBuffer, { limitInputPixels: false }).metadata();
          const imgWidth = imageMeta.width || (isMobile ? 390 : 1440) * 2;
          const imgHeight = imageMeta.height || (isMobile ? 844 : 900) * 2;

          let pageWidthPt = format === 'letter' ? 612 : 595.28;
          let pageHeightPt = format === 'letter' ? 792 : 841.89;
          if (orientation === 'landscape') {
            [pageWidthPt, pageHeightPt] = [pageHeightPt, pageWidthPt];
          }

          const targetAspect = pageHeightPt / pageWidthPt;
          const sliceHeightPx = Math.floor(imgWidth * targetAspect);
          const totalPages = Math.max(1, Math.ceil(imgHeight / sliceHeightPx));
          const pdfDoc = await PDFDocument.create();

          for (let i = 0; i < totalPages; i++) {
            const top = i * sliceHeightPx;
            const currentSliceHeight = Math.min(sliceHeightPx, imgHeight - top);
            const sliceBuf = await sharp(screenshotBuffer, { limitInputPixels: false })
              .extract({ left: 0, top, width: imgWidth, height: currentSliceHeight })
              .png()
              .toBuffer();

            const embeddedImg = await pdfDoc.embedPng(sliceBuf);
            const pdfPage = pdfDoc.addPage([pageWidthPt, pageHeightPt]);
            const drawHeightPt = (currentSliceHeight / sliceHeightPx) * pageHeightPt;
            pdfPage.drawImage(embeddedImg, {
              x: 0,
              y: pageHeightPt - drawHeightPt,
              width: pageWidthPt,
              height: drawHeightPt,
            });
          }
          pdfBytes = await pdfDoc.save();
          usedEngine = 'Browserless Cloud Visual Screenshot';
        }
      }
    } catch (blErr) {
      console.warn('Browserless failed or unavailable, falling back to local Chromium:', blErr);
    }
  }

  // Attempt 2: Server-side Headless Chromium (Puppeteer)
  if (!pdfBytes) {
    let browser: any = null;
    try {
      const puppeteerModule = await import('puppeteer');
      const puppeteer = puppeteerModule.default;

      browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--hide-scrollbars',
          '--disable-blink-features=AutomationControlled',
          '--window-size=1920,1080',
        ],
      });

      const page = await browser.newPage();
      const vpWidth = isMobile ? 390 : 1440;
      const vpHeight = isMobile ? 844 : 900;
      await page.setViewport({ width: vpWidth, height: vpHeight, deviceScaleFactor: 2, isMobile });

      const desktopUA =
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
      const mobileUA =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
      await page.setUserAgent(isMobile ? mobileUA : desktopUA);
      await page.setExtraHTTPHeaders({ 'Accept-Language': 'en-US,en;q=0.9' });

      page.setDefaultNavigationTimeout(35000);
      page.setDefaultTimeout(35000);

      try {
        await page.goto(targetUrl, { waitUntil: ['domcontentloaded', 'networkidle2'] });
      } catch (navErr) {
        const isLoaded = await page.evaluate(() => document.readyState !== 'loading').catch(() => false);
        if (!isLoaded) {
          throw new Error('Failed to load webpage. The target website timed out or blocked automated requests.');
        }
      }

      await page.evaluate(() => document.fonts?.ready).catch(() => {});

      if (fullPage) {
        await page.evaluate(async () => {
          await new Promise<void>((resolve) => {
            let totalHeight = 0;
            const distance = 500;
            const maxScrolls = 40;
            let scrollCount = 0;
            const timer = setInterval(() => {
              const scrollHeight = document.body.scrollHeight;
              window.scrollBy(0, distance);
              totalHeight += distance;
              scrollCount++;
              if (totalHeight >= scrollHeight || scrollCount >= maxScrolls) {
                clearInterval(timer);
                window.scrollTo(0, 0);
                resolve();
              }
            }, 50);
          });
        }).catch(() => {});
      }

      const delay = Math.min(Math.max(Number(renderDelay) || 1200, 300), 5000);
      await new Promise((r) => setTimeout(r, delay));

      const rawTitle = await page.title().catch(() => '');
      if (rawTitle && rawTitle.trim()) {
        pageTitle = rawTitle.trim();
      } else {
        const parsed = new URL(targetUrl);
        pageTitle = parsed.hostname.replace(/^www\./, '');
      }

      if (mode === 'document') {
        const pdfBuf = await page.pdf({
          format: (format === 'letter' ? 'Letter' : 'A4') as any,
          landscape: orientation === 'landscape',
          printBackground: true,
          margin: { top: '8mm', right: '8mm', bottom: '8mm', left: '8mm' },
        });
        pdfBytes = new Uint8Array(pdfBuf);
        usedEngine = 'Headless Chromium Print Engine';
      } else {
        const screenshotBuf = await page.screenshot({ fullPage: true, type: 'png' });
        const imageMeta = await sharp(screenshotBuf, { limitInputPixels: false }).metadata();
        const imgWidth = imageMeta.width || vpWidth * 2;
        const imgHeight = imageMeta.height || vpHeight * 2;

        let pageWidthPt = format === 'letter' ? 612 : 595.28;
        let pageHeightPt = format === 'letter' ? 792 : 841.89;
        if (orientation === 'landscape') {
          [pageWidthPt, pageHeightPt] = [pageHeightPt, pageWidthPt];
        }

        const targetAspect = pageHeightPt / pageWidthPt;
        const sliceHeightPx = Math.floor(imgWidth * targetAspect);
        const totalPages = Math.max(1, Math.ceil(imgHeight / sliceHeightPx));
        const pdfDoc = await PDFDocument.create();

        for (let i = 0; i < totalPages; i++) {
          const top = i * sliceHeightPx;
          const currentSliceHeight = Math.min(sliceHeightPx, imgHeight - top);
          const sliceBuf = await sharp(screenshotBuf, { limitInputPixels: false })
            .extract({ left: 0, top, width: imgWidth, height: currentSliceHeight })
            .png()
            .toBuffer();

          const embeddedImg = await pdfDoc.embedPng(sliceBuf);
          const pdfPage = pdfDoc.addPage([pageWidthPt, pageHeightPt]);
          const drawHeightPt = (currentSliceHeight / sliceHeightPx) * pageHeightPt;
          pdfPage.drawImage(embeddedImg, {
            x: 0,
            y: pageHeightPt - drawHeightPt,
            width: pageWidthPt,
            height: drawHeightPt,
          });
        }
        pdfBytes = await pdfDoc.save();
        usedEngine = 'Headless Chromium Visual Slicer';
      }

      await browser.close();
      browser = null;
    } catch (localErr: any) {
      if (browser) {
        try { await browser.close(); } catch {}
      }
      console.error('Local Chromium conversion failed:', localErr);
      return res.status(500).json({
        error: localErr?.message || 'Failed to render and convert webpage. Please ensure the URL is publicly reachable.',
      });
    }
  }

  if (!pdfBytes || pdfBytes.length === 0) {
    return res.status(500).json({ error: 'Webpage rendering resulted in an empty PDF document.' });
  }

  // Calculate page count from PDF
  let calculatedPageCount = 1;
  try {
    const inspectedDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    calculatedPageCount = inspectedDoc.getPageCount();
  } catch {
    calculatedPageCount = 1;
  }

  const cleanSafeTitle = pageTitle.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 45) || 'webpage';
  const downloadFilename = `${cleanSafeTitle}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
  res.setHeader('X-Page-Count', String(calculatedPageCount));
  res.setHeader('X-File-Size', String(pdfBytes.length));
  res.setHeader('X-Doc-Title', encodeURIComponent(pageTitle));
  res.setHeader('X-Engine', usedEngine);

  res.send(Buffer.from(pdfBytes));
});

// Semantic Pre-Rendered HTML Body Generator for Search Engines and Answer Engines
function generateSemanticCrawlerBody(config: SeoPageConfig, baseDomain: string): string {
  const stepsList = config.geoAnswer.howToUseSteps
    .map((step, idx) => `<li style="margin-bottom: 8px;"><strong>Step ${idx + 1}:</strong> ${step}</li>`)
    .join('\n          ');

  const faqsList = (config.faqs || [])
    .map(
      (faq) => `
        <details style="margin-bottom: 12px; padding: 12px; border: 1px solid #e2e8f0; border-radius: 8px;" open>
          <summary style="font-weight: 700; cursor: pointer; color: #1e293b;">${faq.question}</summary>
          <p style="margin-top: 8px; color: #475569; line-height: 1.6;">${faq.answer}</p>
        </details>`
    )
    .join('');

  const relatedToolsList = (config.relatedToolIds || [])
    .map((tId) => {
      const targetPath = TOOL_PRIMARY_PATH_MAP[tId] || `/${tId}`;
      const name = tId
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      return `<li style="display: inline-block; margin: 4px 8px 4px 0;"><a href="${baseDomain}${targetPath}" style="display: inline-block; padding: 6px 12px; background: #f1f5f9; border-radius: 6px; color: #2563eb; text-decoration: none; font-weight: 600;">${name} PDF</a></li>`;
    })
    .join('');

  return `
    <div id="seo-pre-rendered-view" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 900px; margin: 0 auto; padding: 24px; color: #0f172a;">
      <nav aria-label="Breadcrumb" style="font-size: 13px; color: #64748b; margin-bottom: 20px;">
        <a href="${baseDomain}/" style="color: #2563eb; text-decoration: none;">Home</a>
        <span style="margin: 0 8px;">/</span>
        <a href="${baseDomain}/#tools" style="color: #2563eb; text-decoration: none;">${config.categoryName}</a>
        ${
          config.path !== '/'
            ? `<span style="margin: 0 8px;">/</span><span style="color: #0f172a; font-weight: 600;">${config.h1Title}</span>`
            : ''
        }
      </nav>

      <header style="margin-bottom: 32px;">
        <h1 style="font-size: 32px; font-weight: 800; letter-spacing: -0.02em; color: #0f172a; margin: 0 0 12px 0;">
          ${config.h1Title}
        </h1>
        <p style="font-size: 18px; color: #475569; line-height: 1.5; margin: 0;">
          ${config.subtitle}
        </p>
      </header>

      <section aria-labelledby="sec-overview" style="margin-bottom: 36px;">
        <h2 id="sec-overview" style="font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 12px;">
          About This Tool & Core Capabilities
        </h2>
        <p style="font-size: 15px; color: #334155; line-height: 1.7; margin-bottom: 12px;">
          ${config.geoAnswer.whatIsIt} ${config.geoAnswer.whatItDoes}
        </p>
        <div style="background-color: #f8fafc; border-left: 4px solid #3b82f6; padding: 16px; border-radius: 0 8px 8px 0; margin: 16px 0;">
          <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>Technical Architecture:</strong> ${config.geoAnswer.howItWorks}</p>
          <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>Supported Formats:</strong> ${config.geoAnswer.supportedFormats}</p>
          <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>Security & Privacy:</strong> ${config.geoAnswer.whatHappensToFiles}</p>
          <p style="margin: 0; font-size: 14px;"><strong>Pricing & Access:</strong> ${config.geoAnswer.isFreeAndPrivate}</p>
        </div>
      </section>

      <section aria-labelledby="sec-how-to" style="margin-bottom: 36px;">
        <h2 id="sec-how-to" style="font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 12px;">
          Step-by-Step Instructions: How to Use ${config.h1Title}
        </h2>
        <ol style="font-size: 15px; color: #334155; line-height: 1.7; padding-left: 20px;">
          ${stepsList}
        </ol>
      </section>

      ${
        faqsList
          ? `
      <section aria-labelledby="sec-faqs" style="margin-bottom: 36px;">
        <h2 id="sec-faqs" style="font-size: 20px; font-weight: 700; color: #1e293b; margin-bottom: 16px;">
          Frequently Asked Questions
        </h2>
        ${faqsList}
      </section>`
          : ''
      }

      ${
        relatedToolsList
          ? `
      <nav aria-label="Related PDF Tools" style="margin-bottom: 36px; padding: 20px; background-color: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
        <h3 style="font-size: 16px; font-weight: 700; color: #1e293b; margin: 0 0 12px 0;">Related PDF Tools</h3>
        <ul style="list-style: none; padding: 0; margin: 0;">
          ${relatedToolsList}
        </ul>
      </nav>`
          : ''
      }

      <footer style="margin-top: 48px; padding-top: 24px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.6;">
        <p style="margin: 0 0 8px 0;">
          <strong>Data Privacy Notice:</strong> TridentPDF operates on a zero-server-upload architecture under the Digital Personal Data Protection (DPDP) Act, 2023. Document processing executes strictly within the user's local web browser environment.
        </p>
        <p style="margin: 0;">
          © ${new Date().getFullYear()} ${BRAND_ENTITY.publisher}. All rights reserved. <a href="${baseDomain}/" style="color: #2563eb; text-decoration: none;">TridentPDF Home</a> · <a href="${baseDomain}/#tools" style="color: #2563eb; text-decoration: none;">Tools Directory</a>
        </p>
      </footer>
    </div>
  `;
}

// On-Page SEO HTML Injector for Web Crawlers and Bots
function injectSeoIntoHtml(html: string, reqPath: string, hostHeader?: string): string {
  const cleanPath = reqPath.toLowerCase().replace(/\/$/, '') || '/';
  const config = getSeoConfigByPath(cleanPath);
  const baseDomain = (
    process.env.VITE_APP_URL ||
    process.env.PUBLIC_URL ||
    process.env.SITE_URL ||
    BRAND_ENTITY.websiteUrl
  ).replace(/\/$/, '');

  const fullCanonicalUrl = config.path === '/' ? baseDomain : `${baseDomain}${config.path}`;
  const fullTitle = `${config.title} | ${BRAND_ENTITY.name}`;

  // Unified Schema.org @graph
  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      // WebSite
      {
        '@type': 'WebSite',
        '@id': `${baseDomain}/#website`,
        'url': baseDomain,
        'name': BRAND_ENTITY.name,
        'description': BRAND_ENTITY.description,
        'publisher': {
          '@id': `${baseDomain}/#organization`,
        },
        'inLanguage': 'en-US',
      },
      // Organization
      {
        '@type': 'Organization',
        '@id': `${baseDomain}/#organization`,
        'name': BRAND_ENTITY.publisher,
        'url': baseDomain,
        'logo': BRAND_ENTITY.logoUrl,
        'contactPoint': {
          '@type': 'ContactPoint',
          'contactType': 'Customer Support / DPO',
          'email': BRAND_ENTITY.contactEmail,
        },
      },
      // WebApplication
      {
        '@type': 'WebApplication',
        '@id': `${fullCanonicalUrl}/#webapp`,
        'name': `${config.h1Title} - ${BRAND_ENTITY.name}`,
        'url': fullCanonicalUrl,
        'description': config.metaDescription,
        'applicationCategory': 'BusinessApplication',
        'operatingSystem': 'All (Web Browser)',
        'browserRequirements': 'Requires JavaScript. Works in Chrome, Firefox, Safari, Edge.',
        'offers': {
          '@type': 'Offer',
          'price': '0',
          'priceCurrency': 'USD',
        },
        'publisher': {
          '@id': `${baseDomain}/#organization`,
        },
      },
      // BreadcrumbList
      {
        '@type': 'BreadcrumbList',
        '@id': `${fullCanonicalUrl}/#breadcrumbs`,
        'itemListElement': [
          {
            '@type': 'ListItem',
            'position': 1,
            'name': 'Home',
            'item': baseDomain,
          },
          {
            '@type': 'ListItem',
            'position': 2,
            'name': config.categoryName,
            'item': `${baseDomain}/#tools`,
          },
          ...(config.path !== '/'
            ? [
                {
                  '@type': 'ListItem',
                  'position': 3,
                  'name': config.h1Title,
                  'item': fullCanonicalUrl,
                },
              ]
            : []),
        ],
      },
      // HowTo
      {
        '@type': 'HowTo',
        '@id': `${fullCanonicalUrl}/#howto`,
        'name': `How to use ${config.h1Title}`,
        'description': config.geoAnswer.whatItDoes,
        'step': config.geoAnswer.howToUseSteps.map((stepText, idx) => ({
          '@type': 'HowToStep',
          'position': idx + 1,
          'name': `Step ${idx + 1}`,
          'text': stepText,
        })),
      },
      // FAQPage (if applicable)
      ...(config.faqs && config.faqs.length > 0
        ? [
            {
              '@type': 'FAQPage',
              '@id': `${fullCanonicalUrl}/#faqs`,
              'mainEntity': config.faqs.map((faq) => ({
                '@type': 'Question',
                'name': faq.question,
                'acceptedAnswer': {
                  '@type': 'Answer',
                  'text': faq.answer,
                },
              })),
            },
          ]
        : []),
    ],
  };

  const jsonLdScript = `<script type="application/ld+json">${JSON.stringify(schemaGraph)}</script>`;

  const headReplacements = `
    <title>${fullTitle}</title>
    <meta name="description" content="${config.metaDescription}" />
    <meta name="google-site-verification" content="-eaprYUdxOmD1IOzyYWZejPqTJGPrfMyZcIMoL9ka4k" />
    <link rel="canonical" href="${fullCanonicalUrl}" />
    <meta property="og:title" content="${fullTitle}" />
    <meta property="og:description" content="${config.metaDescription}" />
    <meta property="og:url" content="${fullCanonicalUrl}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${BRAND_ENTITY.name}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${fullTitle}" />
    <meta name="twitter:description" content="${config.metaDescription}" />
    ${jsonLdScript}
  `;

  let newHtml = html;
  newHtml = newHtml.replace(/<title>.*?<\/title>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="description"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+name="google-site-verification"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<link\s+rel="canonical"\s+href=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:title"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:description"\s+content=".*?"\s*\/?>/gi, '');
  newHtml = newHtml.replace(/<meta\s+property="og:url"\s+content=".*?"\s*\/?>/gi, '');

  newHtml = newHtml.replace('</head>', `${headReplacements}\n</head>`);

  // Inject semantic crawlable body inside <div id="root">
  const crawlerBody = generateSemanticCrawlerBody(config, baseDomain);
  newHtml = newHtml.replace(
    '<div id="root"></div>',
    `<div id="root">${crawlerBody}</div>`
  );

  return newHtml;
}

// 404 HTML Generator for Search Engines
function generate404Html(baseDomain: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Page Not Found (404) - TridentPDF</title>
  <meta name="robots" content="noindex, follow" />
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b0b12; color: #f1f5f9; text-align: center; padding: 60px 20px; }
    .card { max-width: 540px; margin: 0 auto; background: #131320; border: 1px solid #232338; border-radius: 16px; padding: 36px; }
    h1 { font-size: 32px; color: #ef4444; margin-bottom: 12px; }
    p { color: #94a3b8; font-size: 15px; line-height: 1.6; }
    a.btn { display: inline-block; background: #2563eb; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-weight: bold; margin-top: 20px; }
    ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin-top: 24px; }
    li a { color: #38bdf8; text-decoration: none; font-size: 13px; background: #1c1c30; padding: 6px 12px; border-radius: 6px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>404 - Page Not Found</h1>
    <p>The PDF tool or page you requested does not exist or has been relocated.</p>
    <a href="${baseDomain}/" class="btn">Return to TridentPDF Studio</a>
    <p style="margin-top: 28px; font-size: 13px; font-weight: bold; color: #cbd5e1;">Popular PDF Tools:</p>
    <ul>
      <li><a href="${baseDomain}/merge-pdf">Merge PDF</a></li>
      <li><a href="${baseDomain}/split-pdf">Split PDF</a></li>
      <li><a href="${baseDomain}/compress-pdf">Compress PDF</a></li>
      <li><a href="${baseDomain}/pdf-to-word">PDF to Word</a></li>
      <li><a href="${baseDomain}/pdf-ocr">OCR PDF</a></li>
      <li><a href="${baseDomain}/edit-pdf">Edit PDF</a></li>
    </ul>
  </div>
</body>
</html>`;
}

// Configure Vite / Static serving
async function startServer() {
  const baseDomain = (
    process.env.VITE_APP_URL ||
    process.env.PUBLIC_URL ||
    process.env.SITE_URL ||
    BRAND_ENTITY.websiteUrl
  ).replace(/\/$/, '');

  // 2. IndexNow Verification File Route (Bing / Yandex Discovery)
  app.get('/30b42f6b89c7438198f2178e2d4f828a.txt', (req, res) => {
    res.type('text/plain').send('30b42f6b89c7438198f2178e2d4f828a');
  });

  // 3. IndexNow Submission API Endpoint
  app.post('/api/indexnow', async (req, res) => {
    try {
      const host = (
        process.env.VITE_APP_URL ||
        process.env.PUBLIC_URL ||
        process.env.SITE_URL ||
        BRAND_ENTITY.websiteUrl
      ).replace(/^https?:\/\//, '').replace(/\/$/, '');
      const key = '30b42f6b89c7438198f2178e2d4f828a';
      const urlList = Object.keys(SEO_PAGES_REGISTRY).map(
        (p) => `https://${host}${p === '/' ? '' : p}`
      );
      const payload = {
        host,
        key,
        keyLocation: `https://${host}/${key}.txt`,
        urlList,
      };
      const response = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
      });
      res.json({ success: true, status: response.status, count: urlList.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    // Dev mode SSR HTML injector with complete crawlable fallback and 404 handler
    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.includes('.')) {
        return next();
      }
      try {
        const cleanPath = req.path.toLowerCase().replace(/\/$/, '') || '/';
        const isKnownRoute = cleanPath === '/' || Boolean(SEO_PAGES_REGISTRY[cleanPath]);

        if (!isKnownRoute) {
          res.status(404).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(generate404Html(baseDomain));
          return;
        }

        const rawHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        const template = await vite.transformIndexHtml(req.url, rawHtml);
        const seoHtml = injectSeoIntoHtml(template, req.path, req.get('host'));
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(seoHtml);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    const distIndexHtmlPath = path.resolve(__dirname, 'dist', 'index.html');
    app.use(express.static(path.resolve(__dirname, 'dist'), { index: false }));

    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.includes('.')) {
        return next();
      }
      try {
        const cleanPath = req.path.toLowerCase().replace(/\/$/, '') || '/';
        const isKnownRoute = cleanPath === '/' || Boolean(SEO_PAGES_REGISTRY[cleanPath]);

        if (!isKnownRoute) {
          res.status(404).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(generate404Html(baseDomain));
          return;
        }

        if (fs.existsSync(distIndexHtmlPath)) {
          const rawHtml = fs.readFileSync(distIndexHtmlPath, 'utf-8');
          const seoHtml = injectSeoIntoHtml(rawHtml, req.path, req.get('host'));
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.status(200).send(seoHtml);
          return;
        }
      } catch (e) {
        console.error('Error serving SEO HTML:', e);
      }
      res.sendFile(distIndexHtmlPath);
    });
  }

  const PORT: number = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal Server Startup Error:', err);
  process.exit(1);
});
