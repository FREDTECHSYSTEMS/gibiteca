interface ProxyRequestBody {
  qualityMode?: 'high' | 'fast';
  systemInstruction?: string;
  prompt?: string;
}

interface VercelReq {
  method?: string;
  body?: ProxyRequestBody | string;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

const GEMINI_MODELS_QUALITY = [
  'gemini-3.1-pro-preview',
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
];
const GEMINI_MODELS_FAST = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
];

async function callGemini(
  apiKey: string,
  systemInstruction: string,
  prompt: string,
  qualityMode: 'high' | 'fast'
): Promise<{ rawText: string; modelBadge: string }> {
  const models = qualityMode === 'fast' ? GEMINI_MODELS_FAST : GEMINI_MODELS_QUALITY;
  const payload = JSON.stringify({
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.9,
      responseMimeType: 'application/json',
    },
  });

  let lastError = '';

  for (const model of models) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });

    if (response.ok) {
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) throw new Error('Resposta vazia da API Gemini.');
      return {
        rawText,
        modelBadge: model.includes('pro')
          ? 'Gemini 3.1 Pro'
          : model.includes('3-flash')
            ? 'Gemini 3 Flash'
            : 'Gemini 3.5 Flash Lite',
      };
    }

    const errBody = await response.text().catch(() => '');
    lastError = `Gemini [${model}] (${response.status}): ${errBody.slice(0, 140)}`;
    if (response.status !== 404 && response.status !== 429 && response.status !== 503) {
      throw new Error(lastError);
    }
  }

  throw new Error(lastError || 'Nenhum modelo Gemini disponível.');
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  let body: ProxyRequestBody = {};
  try {
    body = typeof req.body === 'string' ? (JSON.parse(req.body) as ProxyRequestBody) : (req.body ?? {});
  } catch {
    res.status(400).json({ error: 'JSON inválido.' });
    return;
  }

  const systemInstruction = typeof body.systemInstruction === 'string' ? body.systemInstruction : '';
  const prompt = typeof body.prompt === 'string' ? body.prompt : '';
  if (!systemInstruction || !prompt) {
    res.status(400).json({ error: 'Prompt e systemInstruction são obrigatórios.' });
    return;
  }

  const qualityMode = body.qualityMode === 'fast' ? 'fast' : 'high';
  const geminiKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();

  if (!geminiKey) {
    res.status(503).json({ error: 'GEMINI_API_KEY não configurada no servidor Vercel.' });
    return;
  }

  try {
    const result = await callGemini(geminiKey, systemInstruction, prompt, qualityMode);
    res.status(200).json({ ...result, usedProvider: 'gemini' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(502).json({ error: message || 'Falha ao consultar API Gemini.' });
  }
}
