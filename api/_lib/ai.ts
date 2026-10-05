import Groq from 'groq-sdk';
import { GoogleGenAI } from '@google/genai';

// Initialize Groq AI Client (Supports both GROQ_API_KEY and VITE_GROQ_API_KEY)
export function getGroqClient(): Groq | null {
  const apiKey = (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();
  if (!apiKey) return null;
  return new Groq({ apiKey });
}

// Initialize Gemini AI Client (Supports GEMINI_API_KEY, AI_API_KEY, and VITE_GEMINI_API_KEY)
export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

// Preferred Groq Candidate Models
const GROQ_CANDIDATE_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'llama-3.2-3b-preview',
  'llama-3.2-1b-preview',
  'mixtral-8x7b-32768',
];

/**
 * Unified AI Generator with multi-provider failover.
 * If GROQ_API_KEY is present, runs via Groq Llama 3.3.
 * If GEMINI_API_KEY is present, provides seamless failover / dual-engine support.
 */
export async function generateAiContent({
  prompt,
  jsonMode = false,
  systemPrompt,
}: {
  prompt: string;
  jsonMode?: boolean;
  systemPrompt?: string;
}): Promise<string | null> {
  const groq = getGroqClient();
  const gemini = getGeminiClient();

  // 1. Try Groq AI First if available
  if (groq) {
    for (const modelId of GROQ_CANDIDATE_MODELS) {
      try {
        const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
        if (systemPrompt) {
          messages.push({ role: 'system', content: systemPrompt });
        }
        messages.push({
          role: 'user',
          content: jsonMode
            ? `${prompt}\n\nIMPORTANT: Return strictly valid JSON with no markdown prose or backticks.`
            : prompt,
        });

        const completion = await groq.chat.completions.create({
          messages,
          model: modelId,
          response_format: jsonMode ? { type: 'json_object' } : undefined,
          temperature: 0.2,
        });

        const output = completion.choices[0]?.message?.content;
        if (output && output.trim()) {
          return output.trim();
        }
      } catch (err: any) {
        const msg = String(err?.message || err);
        // Continue to next candidate model if current is unavailable or decommissioned
        console.warn(`[Groq ${modelId} notice]:`, msg.slice(0, 100));
      }
    }
  }

  // 2. Try Gemini AI if available or if Groq failed
  if (gemini) {
    const geminiModels = ['gemini-2.5-flash', 'gemini-1.5-flash'];
    for (const modelId of geminiModels) {
      try {
        const response: any = await gemini.models.generateContent({
          model: modelId,
          contents: systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt,
          config: jsonMode ? { responseMimeType: 'application/json' } : undefined,
        });

        if (response && response.text) {
          return response.text.trim();
        }
      } catch (geminiErr: any) {
        console.warn(`[Gemini ${modelId} notice]:`, String(geminiErr?.message || geminiErr).slice(0, 100));
      }
    }
  }

  return null;
}
