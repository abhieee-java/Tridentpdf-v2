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
    const { text, targetLanguage } = body;

    if (!text || !targetLanguage) {
      return res.status(400).json({ error: 'Missing text or target language.' });
    }

    const prompt = `Translate the following text into ${targetLanguage}. Maintain tone, line breaks, and formatting. Return ONLY the translated text without commentary or preamble.

Text:
${text.slice(0, 20000)}`;

    const aiOutput = await generateAiContent({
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
    });
  }
}
