import { Resend } from 'resend';

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawUrl = (req.url || '').split('?')[0];
  const segments = rawUrl.split('/').filter(Boolean);
  const lastSegment = segments.length > 0 ? segments[segments.length - 1] : '';
  const action = ((req.query?.action as string) || lastSegment || 'status').toLowerCase();

  // 1. STATUTORY STATUS
  if (action === 'status') {
    return res.status(200).json({
      statutoryRegime: 'Digital Personal Data Protection Act, 2023 (Act No. 22 of 2023, Republic of India)',
      complianceStatus: 'NOT_INDEPENDENTLY_VERIFIED',
      dataFiduciary: 'TridentPDF',
      dataProtectionOfficer: {
        name: 'Abhijit Kalita',
        designation: 'Privacy support contact',
        email: 'ad4064773@gmail.com',
      },
      architecture: {
        storageModel: 'Browser storage and optional remote processing',
        remoteFilePersistence: 'Not independently verified',
        behavioralCookiesOrTrackers: 'Analytics and advertising may be used',
        purposeLimitation: 'See processing and privacy notice',
      },
      appellateAuthority: {
        name: 'Data Protection Board of India (DPBI)',
        portal: 'https://meity.gov.in/data-protection',
      },
      timestamp: new Date().toISOString(),
    });
  }

  // 2. GRIEVANCE REDRESSAL (DPDP Section 13)
  if (action === 'grievance') {
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method Not Allowed' });
    }

    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const { category, description, contactEmail, dataPrincipalId } = body;

      if (!description || !contactEmail) {
        return res.status(400).json({ error: 'Description and contact email are required.' });
      }

      const ticketId = 'DPDP-IN-' + Math.floor(100000 + Math.random() * 900000);

      const resendKey = process.env.RESEND_API_KEY;
      if (!resendKey || !resendKey.startsWith('re_')) return res.status(503).json({ success: false, error: 'Privacy support delivery unavailable. Contact support by email.' });
      {
        const resend = new Resend(resendKey);
        const delivery = await resend.emails.send({
          from: 'TridentPDF DPDP Grievance <onboarding@resend.dev>',
          to: 'ad4064773@gmail.com',
          subject: `[DPDP Grievance Ticket #${ticketId}] [${category || 'General'}]`,
          text: `DPDP Ticket ID: ${ticketId}\nCategory: ${category || 'General'}\nContact: ${contactEmail}\nPrincipal ID: ${dataPrincipalId || 'ANONYMOUS'}\n\nDescription:\n${description}`,
        });
        if (delivery.error || !delivery.data?.id) return res.status(502).json({ success: false, error: 'Privacy request could not be submitted. Contact support by email.' });
      }

      return res.status(200).json({
        success: true,
        ticketId,
        category: category || 'general',
        status: 'logged',
        message: 'Privacy request accepted by the email provider for delivery. Receipt and resolution are not guaranteed.',
        dpoContact: 'ad4064773@gmail.com',
        dataPrincipalId: dataPrincipalId || 'ANONYMOUS_PRINCIPAL',
      });
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to record grievance', details: err?.message });
    }
  }

  return res.status(404).json({ error: `Unknown DPDP action: ${action}` });
}
