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

async function generateWithOpenAi(
  apiKey: string,
  prompt: string,
  size: '1024x1024' | '1024x1536' | '1536x1024'
): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-image-1',
      prompt,
      n: 1,
      size,
    }),
  });

  if (response.ok) {
    const data = (await response.json()) as {
      data?: Array<{ b64_json?: string; url?: string }>;
    };
    const item = data.data?.[0];
    if (item?.b64_json) return `data:image/png;base64,${item.b64_json}`;
    if (item?.url) return item.url;
  }

  const errText = await response.text().catch(() => '');
  throw new Error(`OpenAI Image (${response.status}): ${errText.slice(0, 180)}`);
}

async function generateWithGemini(apiKey: string, prompt: string): Promise<string> {
  const models = ['gemini-3.1-flash-image', 'gemini-2.5-flash-image'];
  let lastErr = '';

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseModalities: ['IMAGE'] },
      }),
    });

    if (response.ok) {
      const data = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> };
        }>;
      };
      const imgPart = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (imgPart?.inlineData?.data) {
        const mime = imgPart.inlineData.mimeType || 'image/png';
        return `data:${mime};base64,${imgPart.inlineData.data}`;
      }
    }

    const errText = await response.text().catch(() => '');
    lastErr = `Gemini Image [${model}] (${response.status}): ${errText.slice(0, 140)}`;
  }

  throw new Error(lastErr || 'Gemini Image indisponível.');
}

async function generateWithPollinationsFlux(
  prompt: string,
  size: '1024x1024' | '1024x1536' | '1536x1024'
): Promise<string> {
  const [wStr, hStr] = size.split('x');
  const width = Number(wStr) || 1024;
  const height = Number(hStr) || 1024;
  const seed = Math.floor(Math.random() * 1_000_000);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&model=flux&nologo=true&seed=${seed}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`FLUX (${response.status})`);
  }

  const contentType = response.headers.get('content-type') || 'image/jpeg';
  const arrayBuffer = await response.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  if (!base64) {
    throw new Error('FLUX retornou imagem vazia.');
  }
  return `data:${contentType.split(';')[0]};base64,${base64}`;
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
  const geminiKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();

  const size = body.size || '1024x1024';
  const errors: string[] = [];

  if (openaiKey) {
    try {
      const dataUrl = await generateWithOpenAi(openaiKey, prompt, size);
      res.status(200).json({ dataUrl, provider: 'openai' });
      return;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (geminiKey) {
    try {
      const dataUrl = await generateWithGemini(geminiKey, prompt);
      res.status(200).json({ dataUrl, provider: 'gemini' });
      return;
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  try {
    const dataUrl = await generateWithPollinationsFlux(prompt, size);
    res.status(200).json({ dataUrl, provider: 'flux' });
    return;
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  res.status(502).json({ error: errors.join(' | ') || 'Falha ao gerar ilustração com IA.' });
}
