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

  const data = (await res.json()) as { rawText?: string; modelBadge?: string };
  if (!data.rawText) {
    throw new Error('Resposta vazia do proxy de IA.');
  }

  return parseAndApplyComicResponse(
    data.rawText,
    currentProject,
    data.modelBadge || (provider === 'openai' ? 'ChatGPT' : 'Gemini')
  );
}
