import { StudioProject } from '../types';
import {
  buildComicPrompts,
  GeminiStoryOptions,
  parseAndApplyComicResponse,
} from './geminiAssistant';
import { AssistantMessage, AssistantResponse } from './studioAssistant';

const OPENAI_KEY_STORAGE = 'gibiteca-openai-api-key';

const OPENAI_MODELS_QUALITY = ['gpt-4o', 'gpt-4o-mini'];
const OPENAI_MODELS_FAST = ['gpt-4o-mini', 'gpt-4o'];

export function getSavedOpenAiKey(): string {
  try {
    return localStorage.getItem(OPENAI_KEY_STORAGE) || (import.meta.env.VITE_OPENAI_API_KEY as string) || '';
  } catch {
    return '';
  }
}

export function saveOpenAiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) {
      localStorage.setItem(OPENAI_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(OPENAI_KEY_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}

export async function askOpenAiComicAssistant(
  apiKey: string,
  userMessage: string,
  history: AssistantMessage[],
  currentProject: StudioProject,
  activePageIdx: number,
  selectedPanelIdx: number,
  options: GeminiStoryOptions = { style: 'livre', targetPages: 3, qualityMode: 'high' }
): Promise<AssistantResponse> {
  const { systemInstruction, prompt } = buildComicPrompts(
    userMessage,
    history,
    currentProject,
    activePageIdx,
    selectedPanelIdx,
    options
  );

  const modelQueue = options.qualityMode === 'fast' ? OPENAI_MODELS_FAST : OPENAI_MODELS_QUALITY;
  let rawText = '';
  let usedModel = modelQueue[0];
  let lastError = '';

  for (const model of modelQueue) {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.9,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawText = data.choices?.[0]?.message?.content ?? '';
      usedModel = model;
      break;
    }

    const errBody = await res.text().catch(() => '');
    lastError = `Erro OpenAI [${model}] (${res.status}): ${errBody.slice(0, 140)}`;
    if (res.status !== 404 && res.status !== 429 && res.status !== 503) {
      throw new Error(lastError);
    }
  }

  if (!rawText) {
    throw new Error(lastError || 'Resposta vazia da API OpenAI.');
  }

  const modelBadge = usedModel === 'gpt-4o' ? 'ChatGPT (GPT-4o)' : 'ChatGPT (GPT-4o Mini)';
  return parseAndApplyComicResponse(rawText, currentProject, modelBadge);
}

export async function askProxyComicAssistant(
  provider: 'openai' | 'gemini',
  userMessage: string,
  history: AssistantMessage[],
  currentProject: StudioProject,
  activePageIdx: number,
  selectedPanelIdx: number,
  options: GeminiStoryOptions = { style: 'livre', targetPages: 3, qualityMode: 'high' }
): Promise<AssistantResponse> {
  const { systemInstruction, prompt } = buildComicPrompts(
    userMessage,
    history,
    currentProject,
    activePageIdx,
    selectedPanelIdx,
    options
  );

  const res = await fetch('/api/comic-assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider,
      qualityMode: options.qualityMode,
      systemInstruction,
      prompt,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Proxy IA (${res.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await res.json()) as { rawText?: string; modelBadge?: string; warning?: string };
  if (!data.rawText) {
    throw new Error('Resposta vazia do proxy de IA.');
  }

  const parsed = parseAndApplyComicResponse(
    data.rawText,
    currentProject,
    data.modelBadge || (provider === 'openai' ? 'ChatGPT' : 'Gemini')
  );
  if (data.warning) {
    parsed.reply = `${parsed.reply}\n\n*(Nota: ${data.warning})*`;
  }
  return parsed;
}

export async function generateComicImageWithAi(
  apiKey: string,
  prompt: string,
  size: '1024x1024' | '1024x1536' | '1536x1024' = '1024x1024'
): Promise<string> {
  const cleanKey = apiKey.trim();
  if (cleanKey) {
    const models: Array<{ model: string; size: string; responseFormat?: string }> = [
      { model: 'gpt-image-1', size },
      {
        model: 'dall-e-3',
        size: size === '1024x1536' ? '1024x1792' : size === '1536x1024' ? '1792x1024' : '1024x1024',
        responseFormat: 'b64_json',
      },
    ];

    let lastErr = '';
    for (const cfg of models) {
      const payload: Record<string, unknown> = {
        model: cfg.model,
        prompt,
        n: 1,
        size: cfg.size,
      };
      if (cfg.responseFormat) payload.response_format = cfg.responseFormat;

      const res = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          data?: Array<{ b64_json?: string; url?: string }>;
        };
        const item = data.data?.[0];
        if (item?.b64_json) return `data:image/png;base64,${item.b64_json}`;
        if (item?.url) return item.url;
      }

      const errText = await res.text().catch(() => '');
      lastErr = `OpenAI Image [${cfg.model}] (${res.status}): ${errText.slice(0, 140)}`;
    }
    throw new Error(lastErr || 'Falha ao gerar ilustração.');
  }

  const proxyRes = await fetch('/api/comic-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, size }),
  });

  if (!proxyRes.ok) {
    const errText = await proxyRes.text().catch(() => '');
    throw new Error(`Proxy Imagem (${proxyRes.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await proxyRes.json()) as { dataUrl?: string };
  if (!data.dataUrl) throw new Error('Resposta vazia ao gerar imagem.');
  return data.dataUrl;
}
