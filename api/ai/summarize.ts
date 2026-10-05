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

    const aiOutput = await generateAiContent({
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
    const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 20);
    const summary = sentences.slice(0, 4).join(' ') || 'Document text extracted and processed.';
    const keyPoints = sentences.slice(4, 9).map((s) => s.trim());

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
    });
  }
}
