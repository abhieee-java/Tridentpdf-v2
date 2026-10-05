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

    // Heuristic fallback if provider is unavailable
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
