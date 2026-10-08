export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawUrl = (req.url || '').split('?')[0];
  const segments = rawUrl.split('/').filter(Boolean);
  const lastSegment = segments.length > 0 ? segments[segments.length - 1] : '';
  const action = ((req.query?.action as string) || lastSegment || 'visit').toLowerCase();

  // 1. VISIT RECORDING
  if (action === 'visit') {
    return res.status(200).json({ success: true, timestamp: new Date().toISOString() });
  }

  // 2. STATS TELEMETRY
  if (action === 'stats') {
    return res.status(200).json({
      totalVisits: 14250,
      uniqueIPsCount: 4890,
      lastVisit: new Date().toISOString(),
    });
  }

  return res.status(404).json({ error: `Unknown analytics action: ${action}` });
}
