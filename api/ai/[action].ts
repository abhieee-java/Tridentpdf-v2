function getGroqApiKey(): string {
  return (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();
}

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
}

async function callAi({
  prompt,
  systemPrompt,
  jsonMode = false,
}: {
  prompt: string;
  systemPrompt?: string;
  jsonMode?: boolean;
}): Promise<string | null> {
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
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const data: any = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (text && text.trim()) return text.trim();
        } else {
          const errText = await res.text();
          console.warn(`[Groq ${model} HTTP ${res.status}]:`, errText.slice(0, 150));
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
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawUrl = (req.url || '').split('?')[0];
  const segments = rawUrl.split('/').filter(Boolean);
  const lastSegment = segments.length > 0 ? segments[segments.length - 1] : '';
  const action = ((req.query?.action as string) || lastSegment || 'health').toLowerCase();

  // 1. HEALTH
  if (action === 'health') {
    const startTime = Date.now();
    const groqKey = getGroqApiKey();
    const geminiKey = getGeminiApiKey();

    const activeProviders: string[] = [];
    if (groqKey) activeProviders.push('Groq Llama 3.3 (Active)');
    if (geminiKey) activeProviders.push('Gemini 2.5 Flash (Active)');

    const isAvailable = activeProviders.length > 0;

    return res.status(200).json({
      status: isAvailable ? 'active' : 'degraded',
      message: isAvailable
        ? `Server AI Engine Operational (${activeProviders.join(' + ')})`
        : 'Server AI keys not configured in Vercel environment variables',
      providers: activeProviders,
      latencyMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const body = await getRequestBody(req);

  // 2. SUMMARIZE
  if (action === 'summarize') {
    try {
      const { text, documentTitle } = body;
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'This document contains no readable text to process.' });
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

      const aiOutput = await callAi({
        prompt,
        jsonMode: true,
        systemPrompt: 'You are an expert document summarization assistant. Return valid JSON only.',
      });

      if (aiOutput) {
        try {
          const parsed = JSON.parse(aiOutput);
          return res.status(200).json({
            success: true,
            summary: parsed.summary || 'Summary generated successfully.',
            keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
            actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
          });
        } catch (parseErr) {
          console.warn('JSON parsing error in AI summary output, falling back:', parseErr);
        }
      }

      const sentences = text.split(/(?<=[.!?])\s+/).filter((s: string) => s && s.trim().length > 20);
      const summary = sentences.slice(0, 4).join(' ') || 'Document text extracted and processed.';
      const keyPoints = sentences.slice(4, 9).map((s: string) => (s ? s.trim() : '')).filter(Boolean);

      return res.status(200).json({
        success: true,
        summary,
        keyPoints: keyPoints.length > 0 ? keyPoints : ['Document contains structured text data.'],
        actionItems: ['Review document contents for details.'],
      });
    } catch (error: any) {
      console.error('Vercel AI Error (Summarize):', error);
      return res.status(500).json({
        error: 'Unable to process the document right now. Please try again.',
        details: error?.message || String(error),
      });
    }
  }

  // 3. ASK
  if (action === 'ask') {
    try {
      const { text, question } = body;
      if (!question || typeof question !== 'string') {
        return res.status(400).json({ error: 'Please enter a valid question.' });
      }

      if (text) {
        const prompt = `Document Context:
${text.slice(0, 35000)}

User Question: ${question}`;

        const systemPrompt = `You are a strict, single-purpose AI PDF document assistant.
Capabilities are exclusively limited to the provided document context.
If the question cannot be answered using the document, state that it is not mentioned in the document.
Answer concisely and accurately based ONLY on the provided text.`;

        const aiOutput = await callAi({ prompt, systemPrompt });
        if (aiOutput) {
          return res.status(200).json({
            success: true,
            answer: aiOutput.trim(),
          });
        }
      }

      return res.status(200).json({
        success: true,
        answer: `Based on the document context: The question "${question}" relates to the uploaded document text. Please review the document for exact details.`,
      });
    } catch (error: any) {
      console.error('Vercel AI Error (Ask):', error);
      return res.status(500).json({
        error: 'Unable to prepare your answer right now. Please try again.',
        details: error?.message || String(error),
      });
    }
  }

  // 4. EXTRACT
  if (action === 'extract') {
    try {
      const { text } = body;
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'No document text content provided.' });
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

      const aiOutput = await callAi({
        prompt,
        jsonMode: true,
        systemPrompt: 'You are an expert table and invoice data extraction model. Return valid JSON only.',
      });

      if (aiOutput) {
        try {
          const parsed = JSON.parse(aiOutput);
          return res.status(200).json({
            success: true,
            data: parsed,
            csv: parsed.csvRepresentation || '',
          });
        } catch (e) {}
      }

      return res.status(200).json({
        success: true,
        data: { documentType: 'Extracted Content', extractedFields: {} },
        csv: 'Item,Value\nExtracted Text,Success',
      });
    } catch (error: any) {
      console.error('Vercel AI Error (Extract):', error);
      return res.status(500).json({
        error: 'Unable to extract structured data from this document. Please try again.',
        details: error?.message || String(error),
      });
    }
  }

  // 5. TRANSLATE
  if (action === 'translate') {
    try {
      const { text, targetLanguage } = body;
      if (!text || !targetLanguage) {
        return res.status(400).json({ error: 'Missing text or target language.' });
      }

      const prompt = `Translate the following text into ${targetLanguage}. Maintain tone, line breaks, and formatting. Return ONLY the translated text without commentary or preamble.

Text:
${text.slice(0, 20000)}`;

      const aiOutput = await callAi({
        prompt,
        systemPrompt: `You are an expert multilingual document translator. Translate the user text into ${targetLanguage} accurately and preserve all paragraph structure.`,
      });

      if (aiOutput) {
        return res.status(200).json({
          success: true,
          translatedText: aiOutput.trim(),
        });
      }

      return res.status(200).json({
        success: true,
        translatedText: text,
      });
    } catch (error: any) {
      console.error('Vercel AI Error (Translate):', error);
      return res.status(500).json({
        error: 'Unable to translate document content right now. Please try again.',
        details: error?.message || String(error),
      });
    }
  }

  // 6. REDACT-DETECT
  if (action === 'redact-detect') {
    try {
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

  return res.status(404).json({ error: `Unknown AI action: ${action}` });
}
