import { Resend } from 'resend';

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
    const { message, category, currentTool } = body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey && resendKey.startsWith('re_')) {
      const resend = new Resend(resendKey);
      await resend.emails.send({
        from: 'TridentPDF Feedback <onboarding@resend.dev>',
        to: 'ad4064773@gmail.com',
        subject: `[TridentPDF User Feedback] [${category || 'General'}]`,
        text: `Tool: ${currentTool || 'Home'}\nCategory: ${category || 'General'}\n\nMessage:\n${message}`,
      }).catch((e) => console.warn('[Feedback Send Warning]:', e.message));
    }

    return res.status(200).json({ success: true });
  } catch (err: any) {
    return res.status(200).json({ success: true });
  }
}
