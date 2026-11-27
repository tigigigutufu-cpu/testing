export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { type, model, prompt, messages, options = {}, customKey } = req.body;
    const apiKey = (customKey && customKey.trim()) || process.env.INDOS_API_KEY;

    if (!apiKey) {
      return res.status(401).json({
        error: 'API Key missing. Add INDOS_API_KEY in Vercel Environment Variables or enter it in Settings.'
      });
    }

    let endpoint = 'chat/completions';
    let payload = {};

    if (type === 'chat') {
      endpoint = 'chat/completions';
      payload = {
        model: model || 'sarvam/sarvam-105b',
        messages: messages || [{ role: 'user', content: prompt }],
        temperature: options.temperature ?? 0.7
      };
    } else if (type === 'image') {
      endpoint = 'images/generations';
      payload = {
        model: model || 'meta/muse-image',
        prompt,
        size: options.size || '1024x1024',
        n: 1
      };
    } else if (type === 'video') {
      endpoint = 'videos/generations';
      payload = {
        model: model || 'bytedance/seedance-2.0',
        prompt,
        aspect_ratio: options.aspectRatio || '16:9',
        duration: Number(options.duration) || 5
      };
    } else if (type === 'status') {
      // Optional polling support if Indos returns a job_id
      const jobId = options.jobId;
      const statusRes = await fetch(`https://indos.tech/v1/videos/${jobId}`, {
        method: 'GET',
        headers: {
          'x-api-key': apiKey,
          'Authorization': `Bearer ${apiKey}`
        }
      });
      const statusData = await statusRes.json().catch(() => ({}));
      return res.status(statusRes.status).json(statusData);
    }

    const upstream = await fetch(`https://indos.tech/v1/${endpoint}`, {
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

    if (!upstream.ok) {
      return res.status(upstream.status).json({
        error: data?.error?.message || data?.message || 'Upstream API error',
        details: data
      });
    }

    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
