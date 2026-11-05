import { Resend } from 'resend';

const TARGET_OWNER_EMAIL = 'ad4064773@gmail.com';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { tool, action, errorMessage, errorStack, componentStack, pageUrl, viewport } = body;

    if (!errorMessage || typeof errorMessage !== 'string') {
      return res.status(400).json({ error: 'errorMessage required' });
    }

    const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || 'unknown';
    const userAgent = (req.headers['user-agent'] as string) || 'unknown';
    const userAgentLower = userAgent.toLowerCase();

    const isBot =
      userAgentLower.includes('bingbot') ||
      userAgentLower.includes('googlebot') ||
      userAgentLower.includes('baiduspider') ||
      userAgentLower.includes('yandex') ||
      userAgentLower.includes('duckduckbot') ||
      userAgentLower.includes('slurp') ||
      userAgentLower.includes('crawler') ||
      userAgentLower.includes('spider') ||
      userAgentLower.includes('headlesschrome');

    // Ignore benign noise: WebSocket reconnects, adblockers, resize observers, browser extensions
    if (
      /websocket/i.test(errorMessage) ||
      /ws:\/\/|wss:\/\//i.test(errorMessage) ||
      /adsbygoogle/i.test(errorMessage) ||
      /fundingchoices/i.test(errorMessage) ||
      /fc-recovery/i.test(errorMessage) ||
      /monetization/i.test(errorMessage) ||
      /chrome-extension/i.test(errorMessage) ||
      /moz-extension/i.test(errorMessage) ||
      /resizeobserver/i.test(errorMessage)
    ) {
      return res.status(200).json({ success: true, ignored: true });
    }

    // Ignore search crawler in-flight network aborts or chunk cancellations
    if (
      isBot &&
      (/failed to fetch dynamically imported module/i.test(errorMessage) ||
        /loading chunk/i.test(errorMessage) ||
        /aborterror/i.test(errorMessage))
    ) {
      return res.status(200).json({ success: true, ignored: true, reason: 'bot_chunk_abort' });
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey && resendKey.startsWith('re_')) {
      const resend = new Resend(resendKey);
      const toolDisplay = tool || 'Global Application Shell';

      await resend.emails.send({
        from: 'TridentPDF Telemetry <onboarding@resend.dev>',
        to: TARGET_OWNER_EMAIL,
        subject: `⚠️ [TridentPDF Telemetry Alert] Internal Error in ${toolDisplay}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 650px; margin: 0 auto; padding: 24px; color: #1e293b;">
            <div style="border-bottom: 2px solid #ef4444; padding-bottom: 12px; margin-bottom: 20px;">
              <h2 style="margin: 0; color: #ef4444; font-size: 20px;">TridentPDF Internal Error Incident</h2>
              <p style="margin: 4px 0 0 0; color: #64748b; font-size: 13px;">Automated Crash Telemetry & Error Boundary Dispatcher</p>
            </div>

            <div style="background-color: #fef2f2; border: 1px solid #fee2e2; border-left: 4px solid #ef4444; border-radius: 4px; padding: 16px; margin: 16px 0;">
              <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #991b1b; margin-bottom: 4px;">Error Message</div>
              <div style="font-size: 15px; font-weight: 700; color: #b91c1c; font-family: monospace;">${errorMessage.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
            </div>

            ${errorStack ? `
            <div style="margin: 16px 0;">
              <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: #475569; margin-bottom: 6px;">Stack Trace</div>
              <pre style="margin: 0; padding: 14px; background-color: #0f172a; color: #f87171; font-size: 11px; line-height: 1.5; border-radius: 8px; overflow-x: auto; white-space: pre-wrap;">${errorStack.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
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

            <p style="margin: 20px 0 0 0; font-size: 11px; color: #94a3b8; text-align: center;">TridentPDF DPDP Act 2023 Compliant Incident Telemetry &bull; Confidential</p>
          </div>
        `,
      });
    }

    return res.status(200).json({ success: true });
  } catch (err: any) {
    console.error('Failed to dispatch error report email:', err);
    return res.status(500).json({ error: 'Failed to process error report' });
  }
}
