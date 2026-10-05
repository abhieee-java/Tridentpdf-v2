function getGroqApiKey(): string {
  return (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();
}

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
}

async function callAi({ prompt, systemPrompt, jsonMode = false }: { prompt: string; systemPrompt?: string; jsonMode?: boolean }): Promise<string | null> {
  const groqKey = getGroqApiKey();
  if (groqKey) {
    const models = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
    for (const model of models) {
      try {
        const messages: Array<{ role: string; content: string }> = [];
        if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
        messages.push({
          role: 'user',
          content: jsonMode ? `${prompt}\n\nIMPORTANT: Return valid JSON ONLY. No markdown prose, no backticks.` : prompt,
        });

        const payload: any = { model, messages, temperature: 0.2 };
        if (jsonMode) payload.response_format = { type: 'json_object' };

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${groqKey}`,
          },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const data: any = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (text && text.trim()) return text.trim();
        }
      } catch (e: any) {
        console.warn(`[Groq ${model} error]:`, e.message);
      }
    }
  }

  const geminiKey = getGeminiApiKey();
  if (geminiKey) {
    const models = ['gemini-2.5-flash', 'gemini-1.5-flash'];
    for (const model of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
        const payload: any = {
          contents: [{ parts: [{ text: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt }] }],
        };
        if (jsonMode) payload.generationConfig = { responseMimeType: 'application/json' };

        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const data: any = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text && text.trim()) return text.trim();
        }
      } catch (e: any) {
        console.warn(`[Gemini ${model} error]:`, e.message);
      }
    }
  }

  return null;
}

async function getRequestBody(req: any): Promise<any> {
  if (req.body) {
    if (typeof req.body === 'string') {
      try { return JSON.parse(req.body); } catch { return {}; }
    }
    if (Buffer.isBuffer(req.body)) {
      try { return JSON.parse(req.body.toString('utf-8')); } catch { return {}; }
    }
    return req.body;
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: any) => { raw += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(raw)); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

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
    const body = await getRequestBody(req);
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

      const aiOutput = await callAi({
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
      details: error?.message || String(error),
    });
  }
}
