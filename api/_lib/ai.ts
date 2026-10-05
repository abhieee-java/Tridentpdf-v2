/**
 * Ultra-resilient, zero-dependency Groq & Gemini AI Engine for Vercel Serverless.
 * Uses native fetch to eliminate any protobuf, native binary, or C++ dependencies on Vercel.
 */

export function getGroqApiKey(): string {
  return (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();
}

export function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
}

export async function callGroqApi({
  prompt,
  systemPrompt,
  jsonMode = false,
}: {
  prompt: string;
  systemPrompt?: string;
  jsonMode?: boolean;
}): Promise<string | null> {
  const apiKey = getGroqApiKey();
  if (!apiKey) return null;

  const models = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];

  for (const model of models) {
    try {
      const messages: Array<{ role: string; content: string }> = [];
      if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
      }
      messages.push({
        role: 'user',
        content: jsonMode
          ? `${prompt}\n\nIMPORTANT: Return valid JSON ONLY. No markdown prose, no backticks.`
          : prompt,
      });

      const payload: any = {
        model,
        messages,
        temperature: 0.2,
      };

      if (jsonMode) {
        payload.response_format = { type: 'json_object' };
      }

      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data: any = await res.json();
        const content = data?.choices?.[0]?.message?.content;
        if (content && content.trim()) {
          return content.trim();
        }
      } else {
        const errText = await res.text();
        console.warn(`[Groq ${model} HTTP ${res.status}]:`, errText.slice(0, 150));
      }
    } catch (e: any) {
      console.warn(`[Groq ${model} error]:`, e.message);
    }
  }

  return null;
}

export async function callGeminiApi({
  prompt,
  systemPrompt,
  jsonMode = false,
}: {
  prompt: string;
  systemPrompt?: string;
  jsonMode?: boolean;
}): Promise<string | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const models = ['gemini-2.5-flash', 'gemini-1.5-flash'];
  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const payload: any = {
        contents: [
          {
            parts: [
              { text: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt },
            ],
          },
        ],
      };
      if (jsonMode) {
        payload.generationConfig = { responseMimeType: 'application/json' };
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data: any = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && text.trim()) {
          return text.trim();
        }
      }
    } catch (e: any) {
      console.warn(`[Gemini ${model} error]:`, e.message);
    }
  }

  return null;
}

/**
 * Unified AI Content Generator.
 * Executes Groq Llama 3.3 first using GROQ_API_KEY.
 * Falls back seamlessly to Gemini if configured.
 */
export async function generateAiContent(options: {
  prompt: string;
  systemPrompt?: string;
  jsonMode?: boolean;
}): Promise<string | null> {
  // 1. Try Groq AI (Llama 3.3 / 3.1)
  const groqOutput = await callGroqApi(options);
  if (groqOutput) {
    return groqOutput;
  }

  // 2. Try Gemini AI (Flash 2.5 / 1.5)
  const geminiOutput = await callGeminiApi(options);
  if (geminiOutput) {
    return geminiOutput;
  }

  return null;
}
