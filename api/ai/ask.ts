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

      const aiOutput = await generateAiContent({ prompt, systemPrompt });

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
    });
  }
}
