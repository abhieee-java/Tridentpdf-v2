import { getGroqApiKey, getGeminiApiKey } from '../_lib/ai';

export default async function handler(req: any, res: any) {
  try {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    const startTime = Date.now();
    const hasGroq = Boolean(getGroqApiKey());
    const hasGemini = Boolean(getGeminiApiKey());

    const activeProviders: string[] = [];
    if (hasGroq) activeProviders.push('Groq Llama 3.3 (Active)');
    if (hasGemini) activeProviders.push('Gemini 2.5 Flash (Active)');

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
  } catch (err: any) {
    return res.status(200).json({
      status: 'degraded',
      message: 'AI Engine initialized in fallback mode',
      error: err.message,
      timestamp: new Date().toISOString(),
    });
  }
}
