export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { endpoint = 'chat/completions', payload, customKey } = req.body;
    const apiKey = customKey?.trim() || process.env.INDOS_API_KEY;

    if (!apiKey) {
      return res.status(400).json({ error: 'Missing API key. Set INDOS_API_KEY in Vercel or enter it in UI.' });
    }

    const cleanEndpoint = endpoint.replace(/^\/+/, '');
    const targetUrl = `https://indos.tech/v1/${cleanEndpoint}`;

    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    const rawText = await upstream.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      data = { raw: rawText };
    }

    return res.status(upstream.status).json({
      ok: upstream.ok,
      status: upstream.status,
      data
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Proxy request failed' });
    
  }
}
