import { searchTools, stemWord, TOOL_REGISTRY, ToolDefinition, SEARCH_SYNONYMS } from '../../src/config/toolRegistry';

console.log('=== EXACT SCORE REPRODUCTION ===');

function debugScore(query: string) {
  const cleanQuery = query.trim().toLowerCase().replace(/['".,\/#!$%\^&\*;:{}=\-_`~()]/g, '');
  const rawWords = cleanQuery.split(/\s+/).filter(Boolean);
  const STOP_WORDS = new Set([
    'how', 'to', 'for', 'a', 'an', 'the', 'in', 'of', 'with', 'i', 'want', 'can', 'do', 'make', 'tool', 'tools', 'best'
  ]);
  const nonStopWords = rawWords.filter((w) => !STOP_WORDS.has(w));
  const searchWords = nonStopWords.length > 0 ? nonStopWords : rawWords;

  const results = searchTools(query);
  console.log(`\nQuery: "${query}" -> Top 3:`, results.slice(0, 3).map(t => t.id));

  // Compute exact scores as in searchTools
  const scores = results.map(tool => {
    let score = 0;
    const toolName = tool.name.toLowerCase();
    const shortName = tool.shortName.toLowerCase();
    const desc = tool.description.toLowerCase();
    const catName = tool.categoryName.toLowerCase();
    const tags = tool.tags.map((t) => t.toLowerCase());

    if (tool.id === cleanQuery) score += 600;
    else if (tool.id === stemWord(cleanQuery)) score += 550;

    if (toolName === cleanQuery || shortName === cleanQuery) score += 500;
    else if (toolName.startsWith(cleanQuery) || shortName.startsWith(cleanQuery)) score += 250;
    else if (toolName.includes(cleanQuery)) score += 180;
    else if (shortName.includes(cleanQuery)) score += 150;

    for (const word of searchWords) {
      const stem = stemWord(word);
      const synonyms = SEARCH_SYNONYMS[word] || SEARCH_SYNONYMS[stem] || [];

      if (tool.id === word) score += 220;
      else if (tool.id === stem) score += 200;

      if (toolName === word || toolName.split(/\s+/).includes(word)) score += 100;
      else if (toolName === stem || toolName.split(/\s+/).includes(stem)) score += 95;
      else if (toolName.includes(word) || toolName.includes(stem)) score += 60;

      if (shortName === word || shortName.split(/\s+/).includes(word)) score += 80;
      else if (shortName === stem || shortName.split(/\s+/).includes(stem)) score += 75;
      else if (shortName.includes(word) || shortName.includes(stem)) score += 40;

      if (tags.includes(word) || tags.includes(stem)) score += 70;
      else if (tags.some((t) => t.includes(word) || t.includes(stem))) score += 45;

      for (const syn of synonyms) {
        if (tool.id === syn) score += 150;
        if (toolName.includes(syn) || shortName.includes(syn)) score += 50;
        else if (tags.some((t) => t.includes(syn))) score += 40;
      }

      if (catName.includes(word)) score += 20;
      if (desc.includes(word) || desc.includes(stem)) score += 15;
    }

    if (tool.badge === 'Most Popular' || tool.badge === 'Popular') score += 5;
    if (tool.isNew) score += 4;
    if (tool.isAiTool) score += 2;

    return { id: tool.id, score };
  });

  scores.sort((a, b) => b.score - a.score);
  console.log('Scores:', scores.slice(0, 5));
}

debugScore('ai redact');
debugScore('ai summarize');
debugScore('ai extract');
debugScore('compress?');
debugScore('how to compress?');
debugScore('can you redact pdf for me');
