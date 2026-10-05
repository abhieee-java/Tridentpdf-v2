import { generateAiContent } from '../_lib/ai';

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
    const { text } = body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'No document text provided.' });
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

      const aiOutput = await generateAiContent({
        prompt,
        jsonMode: true,
        systemPrompt: 'You are a cybersecurity PII detection model. Return a JSON array of strings only.',
      });

      if (aiOutput) {
        try {
          const parsed = JSON.parse(aiOutput);
          if (Array.isArray(parsed)) {
            parsed.forEach((term: string) => {
              if (typeof term === 'string' && term.trim().length > 2) {
                terms.add(term.trim());
              }
            });
          }
        } catch (e) {}
      }
    }

    return res.status(200).json({
      success: true,
      detectedTerms: Array.from(terms),
    });
  } catch (error: any) {
    console.error('Vercel AI Error (Redact Detect):', error);
    return res.status(500).json({
      error: 'Unable to scan document for sensitive terms right now.',
    });
  }
}
