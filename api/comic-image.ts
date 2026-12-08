interface ImageRequestBody {
  prompt?: string;
  size?: '1024x1024' | '1024x1536' | '1536x1024';
}

interface VercelReq {
  method?: string;
  body?: ImageRequestBody | string;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body: ImageRequestBody = {};
  try {
    body = typeof req.body === 'string' ? (JSON.parse(req.body) as ImageRequestBody) : (req.body ?? {});
  } catch {
    res.status(400).json({ error: 'JSON inválido.' });
    return;
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ error: 'Prompt obrigatório.' });
    return;
  }

  const openaiKey = (process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY || '').trim();
  if (!openaiKey) {
    res.status(503).json({ error: 'OPENAI_API_KEY não configurada no servidor Vercel.' });
    return;
  }

  const size = body.size || '1024x1024';
  const models: Array<{ model: string; size: string; responseFormat?: string }> = [
    { model: 'gpt-image-1', size },
    { model: 'dall-e-3', size: size === '1024x1536' ? '1024x1792' : size === '1536x1024' ? '1792x1024' : '1024x1024', responseFormat: 'b64_json' },
  ];

  let lastError = '';
  for (const cfg of models) {
    const payload: Record<string, unknown> = {
      model: cfg.model,
      prompt,
      n: 1,
      size: cfg.size,
    };
    if (cfg.responseFormat) {
      payload.response_format = cfg.responseFormat;
    }

    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        data?: Array<{ b64_json?: string; url?: string }>;
      };
      const item = data.data?.[0];
      if (item?.b64_json) {
        res.status(200).json({ dataUrl: `data:image/png;base64,${item.b64_json}` });
        return;
      }
      if (item?.url) {
        res.status(200).json({ dataUrl: item.url });
        return;
      }
    }

    const errText = await response.text().catch(() => '');
    lastError = `OpenAI Image [${cfg.model}] (${response.status}): ${errText.slice(0, 140)}`;
  }

  res.status(502).json({ error: lastError || 'Falha ao gerar ilustração com IA.' });
}
