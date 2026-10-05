export default async function handler(req: any, res: any) {
  try {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }

    const startTime = Date.now();
    const groqKey = (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY || '').trim();
    const geminiKey = (process.env.GEMINI_API_KEY || process.env.AI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();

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
  } catch (err: any) {
    return res.status(200).json({
      status: 'degraded',
      message: 'AI Engine initialized in fallback mode',
      timestamp: new Date().toISOString(),
    });
  }
}
