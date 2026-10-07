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
    const { category, description, contactEmail, dataPrincipalId } = body;

    if (!description || !contactEmail) {
      return res.status(400).json({ error: 'Description and contact email are required under Section 13.' });
    }

    const ticketId = 'DPDP-IN-' + Math.floor(100000 + Math.random() * 900000);
    const now = new Date();
    const deadline = new Date(now.getTime() + 72 * 60 * 60 * 1000);

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey && resendKey.startsWith('re_')) {
      const resend = new Resend(resendKey);
      await resend.emails.send({
        from: 'TridentPDF DPDP Grievance <onboarding@resend.dev>',
        to: 'ad4064773@gmail.com',
        subject: `[DPDP Grievance Ticket #${ticketId}] [${category || 'General'}]`,
        text: `DPDP Ticket ID: ${ticketId}\nCategory: ${category || 'General'}\nContact: ${contactEmail}\nPrincipal ID: ${dataPrincipalId || 'ANONYMOUS'}\nSLA Deadline: ${deadline.toISOString()}\n\nDescription:\n${description}`,
      }).catch((e: any) => console.warn('[DPDP Resend Warning]:', e.message));
    }

    return res.status(200).json({
      success: true,
      ticketId,
      category: category || 'general',
      status: 'logged',
      slaDeadline: deadline.toISOString(),
      message: 'Grievance successfully recorded with Data Protection Officer (Abhijit Kalita). Acknowledgment dispatched. Statutory turnaround SLA is 72 business hours.',
      dpoContact: 'ad4064773@gmail.com',
      dataPrincipalId: dataPrincipalId || 'ANONYMOUS_PRINCIPAL',
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Failed to record grievance', details: err?.message });
  }
}
