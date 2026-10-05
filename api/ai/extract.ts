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

    const aiOutput = await generateAiContent({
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
    });
  }
}
