function getGroqApiKey(): string {
  return (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();
}

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
}

async function callAi({ prompt, systemPrompt }: { prompt: string; systemPrompt?: string }): Promise<string | null> {
  const groqKey = getGroqApiKey();
  if (groqKey) {
    const models = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
    for (const model of models) {
      try {
        const messages: Array<{ role: string; content: string }> = [];
        if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
        messages.push({ role: 'user', content: prompt });

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${groqKey}`,
          },
          body: JSON.stringify({ model, messages, temperature: 0.2 }),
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
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt }] }],
          }),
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
