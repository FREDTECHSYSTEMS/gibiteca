import {
  BubbleStyle,
  CharacterMood,
  CharacterType,
  HorizontalPos,
  PanelEffectType,
  PanelLayoutType,
  PanelShotType,
  ScenePreset,
  StudioPage,
  StudioPanel,
  StudioProject,
  StudioProp,
} from '../types';
import { AssistantMessage, AssistantResponse } from './studioAssistant';

const GEMINI_KEY_STORAGE = 'gibiteca-gemini-api-key';

// Prioritize Gemini Pro for high-craft creative storytelling, with automatic Flash fallbacks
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

export type StoryStylePreset =
  | 'livre'
  | 'aventura'
  | 'comedia'
  | 'misterio'
  | 'manga'
  | 'scifi'
  | 'infantil';

export interface GeminiStoryOptions {
  style: StoryStylePreset;
  targetPages: 2 | 3 | 4 | 6;
  qualityMode: 'high' | 'fast';
}

export function getSavedGeminiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || (import.meta.env.VITE_GEMINI_API_KEY as string) || '';
  } catch {
    return '';
  }
}

export function saveGeminiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) {
      localStorage.setItem(GEMINI_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
    }
  } catch {
    // ignore storage errors
  }
}

const VALID_SCENES: ScenePreset[] = ['park', 'city', 'space', 'school', 'forest', 'neon', 'beach', 'action', 'room', 'blank'];
const VALID_CHARS: CharacterType[] = ['none', 'boy', 'girl', 'hero', 'robot', 'detective', 'ninja', 'astronaut', 'cat'];
const VALID_MOODS: CharacterMood[] = ['happy', 'surprised', 'angry', 'thinking', 'laugh'];
const VALID_STYLES: BubbleStyle[] = ['speech', 'thought', 'shout'];
const VALID_POS: HorizontalPos[] = ['left', 'center', 'right'];
const VALID_LAYOUTS: PanelLayoutType[] = ['splash-1', 'rows-2', 'classic-3', 'strips-3', 'grid-4', 'story-4'];
const VALID_PROPS: StudioProp[] = [
  'none',
  'pizza',
  'cake',
  'trophy',
  'treasure',
  'book',
  'crystal',
  'magnifier',
  'rocket',
  'icecream',
  'lightning',
  'heart',
];
const VALID_SHOTS: PanelShotType[] = ['wide', 'medium', 'closeup', 'dramatic'];
const VALID_EFFECTS: PanelEffectType[] = ['none', 'speedlines', 'sparkle', 'impact', 'rain', 'night'];

const STYLE_GUIDANCE: Record<StoryStylePreset, string> = {
  livre: 'Escolha o tom que melhor combina com a ideia do usuário (equilíbrio de emoção, humor e criatividade).',
  aventura: 'Tom de Aventura Clássica brasileira (estilo Gibi de banca): ritmo ágil, amizade verdadeira, reviravoltas empolgantes e clímax heroico.',
  comedia: 'Tom de Comédia Brasileira afiada: piadas visuais, ironia nas legendas de narração, mal-entendidos hilários e punchline memorável no último quadro!',
  misterio: 'Tom de Mistério & Detetive Noir: pistas reais plantadas na página 1 que são resolvidas com inteligência na última página, narração atmosférica e suspense.',
  manga: 'Tom de Mangá Shonen épico: técnicas nomeadas criativas, rivalidade intensa, virada emocionante no clímax e direction="rtl".',
  scifi: 'Tom de Ficção Científica criativa: conceitos espaciais divertidos, tecnologia maluca, robôs sarcásticos e descobertas cósmicas.',
  infantil: 'Tom Infantil Encantador (estilo Turma da Mônica): leve, carinhoso, brincalhão, fácil de ler e cheio de imaginação.',
};

function pickValid<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val) ? (val as T) : fallback;
}

function sanitizePanel(raw: Record<string, unknown>, existing?: StudioPanel): StudioPanel {
  const c1 = (raw.char1 as Record<string, unknown>) ?? {};
  const c2 = (raw.char2 as Record<string, unknown>) ?? {};
  const b1 = (raw.bubble1 as Record<string, unknown>) ?? {};
  const b2 = (raw.bubble2 as Record<string, unknown>) ?? {};
  const sfx = (raw.sfx as Record<string, unknown>) ?? {};

  return {
    id: existing?.id ?? `pnl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    scene: pickValid(raw.scene, VALID_SCENES, existing?.scene ?? 'park'),
    customBgColor: typeof raw.customBgColor === 'string' ? raw.customBgColor : existing?.customBgColor ?? '#FFFFFF',
    customImageUrl: existing?.customImageUrl,
    prop: pickValid(raw.prop, VALID_PROPS, existing?.prop ?? 'none'),
    shot: pickValid(raw.shot, VALID_SHOTS, existing?.shot ?? 'medium'),
    effect: pickValid(raw.effect, VALID_EFFECTS, existing?.effect ?? 'none'),
    narration: typeof raw.narration === 'string' ? raw.narration : existing?.narration ?? '',
    char1: {
      type: pickValid(c1.type, VALID_CHARS, existing?.char1.type ?? 'hero'),
      mood: pickValid(c1.mood, VALID_MOODS, existing?.char1.mood ?? 'happy'),
      color: typeof c1.color === 'string' ? c1.color : existing?.char1.color ?? '#E63946',
      position: pickValid(c1.position, VALID_POS, existing?.char1.position ?? 'left'),
    },
    char2: {
      type: pickValid(c2.type, VALID_CHARS, existing?.char2.type ?? 'none'),
      mood: pickValid(c2.mood, VALID_MOODS, existing?.char2.mood ?? 'happy'),
      color: typeof c2.color === 'string' ? c2.color : existing?.char2.color ?? '#2563EB',
      position: pickValid(c2.position, VALID_POS, existing?.char2.position ?? 'right'),
    },
    bubble1: {
      text: typeof b1.text === 'string' ? b1.text : existing?.bubble1.text ?? '',
      style: pickValid(b1.style, VALID_STYLES, existing?.bubble1.style ?? 'speech'),
      position: pickValid(b1.position, VALID_POS, existing?.bubble1.position ?? 'left'),
    },
    bubble2: {
      text: typeof b2.text === 'string' ? b2.text : existing?.bubble2.text ?? '',
      style: pickValid(b2.style, VALID_STYLES, existing?.bubble2.style ?? 'speech'),
      position: pickValid(b2.position, VALID_POS, existing?.bubble2.position ?? 'right'),
    },
    sfx: {
      text: typeof sfx.text === 'string' ? sfx.text : existing?.sfx.text ?? '',
      color: typeof sfx.color === 'string' ? sfx.color : existing?.sfx.color ?? '#F59E0B',
      position: pickValid(sfx.position, VALID_POS, existing?.sfx.position ?? 'center'),
    },
    strokes: existing?.strokes ?? [],
  };
}

function sanitizePages(rawPages: unknown, existingPages: StudioPage[]): StudioPage[] {
  if (!Array.isArray(rawPages) || rawPages.length === 0) return existingPages;
  return rawPages.map((rp, idx) => {
    const obj = (rp as Record<string, unknown>) ?? {};
    const existing = existingPages[idx];
    const layout = pickValid(obj.layout, VALID_LAYOUTS, existing?.layout ?? 'classic-3');
    const rawPanels = Array.isArray(obj.panels) ? obj.panels : [];
    const expectedCount =
      layout === 'splash-1' ? 1 : layout === 'rows-2' ? 2 : layout === 'classic-3' || layout === 'strips-3' ? 3 : 4;
    const panels: StudioPanel[] = [];
    for (let i = 0; i < expectedCount; i++) {
      panels.push(sanitizePanel((rawPanels[i] as Record<string, unknown>) ?? {}, existing?.panels[i]));
    }
    return {
      id: existing?.id ?? `pg-${Date.now()}-${idx}`,
      layout,
      paperColor: typeof obj.paperColor === 'string' ? obj.paperColor : existing?.paperColor ?? '#FFFDF7',
      panels,
    };
  });
}

export function buildComicPrompts(
  userMessage: string,
  history: AssistantMessage[],
  currentProject: StudioProject,
  activePageIdx: number,
  selectedPanelIdx: number,
  options: GeminiStoryOptions
): { systemInstruction: string; prompt: string } {
  const compactProject = {
    series: currentProject.series,
    subtitle: currentProject.subtitle,
    issueNumber: currentProject.issueNumber,
    author: currentProject.author,
    genre: currentProject.genre,
    synopsis: currentProject.synopsis,
    direction: currentProject.direction,
    cover: {
      primaryColor: currentProject.cover.primaryColor,
      secondaryColor: currentProject.cover.secondaryColor,
      scene: currentProject.cover.scene,
      character: currentProject.cover.character,
      characterColor: currentProject.cover.characterColor,
      priceTag: currentProject.cover.priceTag,
    },
    pages: currentProject.pages.map((pg) => ({
      layout: pg.layout,
      panels: pg.panels.map((p) => ({
        scene: p.scene,
        prop: p.prop ?? 'none',
        shot: p.shot ?? 'medium',
        effect: p.effect ?? 'none',
        narration: p.narration,
        char1: p.char1,
        char2: p.char2,
        bubble1: p.bubble1,
        bubble2: p.bubble2,
        sfx: p.sfx,
      })),
    })),
  };

  const recentHistory = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Usuário' : 'GibiBot'}: ${m.text}`)
    .join('\n');

  const systemInstruction = `Você é o **Google Gemini** integrado ao Estúdio Gibiteca (GibiBot) — inteligente, natural, criativo e prestativo em português do Brasil (PT-BR).
Você conversa exatamente como o Gemini real: pode responder perguntas gerais, trocar ideias, criar personagens, escrever piadas, sugerir roteiros, revisar textos OU gerar e editar gibis completos diretamente na tela do estúdio!

QUANDO O USUÁRIO PEDIR PARA CRIAR OU EDITAR UM GIBI ("shouldUpdateComic": true):
1. **Estrutura Narrativa de Verdade (3 Atos)** ao criar histórias novas (use exatamente ${options.targetPages} páginas):
   - Página 1: Apresentação carismática + incidente incitante inesperado (use layout "story-4" ou "classic-3").
   - Páginas do meio: Complicação real onde o primeiro plano dá errado de maneira criativa + virada inteligente (varie entre "classic-3", "grid-4", "rows-2").
   - Última página: Clímax marcante + resolução engenhosa + piada final ou gancho memorável para a próxima edição!
2. **Diálogos Vivos e Sem Clichês**:
   - PROIBIDO frases genéricas como "Você não vai acreditar!", "Nenhuma aventura é grande demais!", "Vamos nessa!".
   - Cada personagem deve ter voz própria, humor, personalidade e reações autênticas em português brasileiro natural.
   - A **narração (legenda amarela)** deve trazer subtexto, ironia ou passagem de tempo — NUNCA repetir o que já está no balão de fala!
   - Mantenha falas ágeis e legíveis (máx ~72 caracteres por balão) para caber com perfeição no quadrinho.
3. **Continuidade Visual & Direção Cinematográfica Impecável**:
   - Mantenha o MESMO tipo e a MESMA cor de roupa (hex) para cada personagem ao longo de todas as páginas!
   - Varie o enquadramento (**shot**) entre quadros para dar ritmo de cinema: "wide" para apresentar cenário/ação aberta, "medium" para diálogo normal, "closeup" para reações emocionais/piadas e "dramatic" para momentos épicos!
   - Use **effect** para dar clima visual de gibi real: "speedlines" em corridas/golpes, "impact" em explosões/revelações, "sparkle" em magia/vitória, "rain" em drama/mistério, "night" em cenas noturnas, ou "none".
   - Use **prop** (objeto visual do quadro) para reforçar visualmente a cena (ex: "pizza", "cake", "trophy", "treasure", "book", "crystal", "magnifier", "rocket", "icecream", "lightning", "heart", ou "none").
   - Alterne expressões ("mood") conforme a emoção real de cada fala, use balões "thought" para pensamentos irônicos e "shout" (balão explosivo!) apenas nos momentos de impacto!
   - Use **sfx** (onomatopeias vibrantes como "POW!", "ZAP!", "CRASH!", "GULP!", "TCHAM!") nos quadros de ação ou comédia física.
4. **Estilo Escolhido**: ${STYLE_GUIDANCE[options.style]}

FORMATO DE RESPOSTA (JSON PURO, sem markdown \`\`\`):
{
  "reply": "Resposta envolvente e breve em português apresentando o que foi criado ou editado (pode usar **negrito**).",
  "shouldUpdateComic": true ou false,
  "focusView": "cover" ou número da página (0 = Página 1, 1 = Página 2, etc.),
  "shouldOpenReader": false,
  "suggestions": ["3 ou 4 sugestões criativas e específicas para continuar/melhorar ESTA história"],
  "comicPatch": {
    "series": "Nome criativo da série",
    "subtitle": "Subtítulo marcante desta edição",
    "issueNumber": "01",
    "genre": "Gênero",
    "synopsis": "Sinopse cativante de 2 frases",
    "direction": "ltr" ou "rtl",
    "cover": { "primaryColor": "#hex", "secondaryColor": "#hex", "scene": "...", "character": "...", "characterColor": "#hex", "priceTag": "R$ 9,90" },
    "pages": [
      {
        "layout": "story-4" | "classic-3" | "grid-4" | "rows-2" | "strips-3" | "splash-1",
        "panels": [
          {
            "scene": "park"|"city"|"space"|"school"|"forest"|"neon"|"beach"|"action"|"room"|"blank",
            "prop": "none"|"pizza"|"cake"|"trophy"|"treasure"|"book"|"crystal"|"magnifier"|"rocket"|"icecream"|"lightning"|"heart",
            "shot": "wide"|"medium"|"closeup"|"dramatic",
            "effect": "none"|"speedlines"|"sparkle"|"impact"|"rain"|"night",
            "narration": "Legenda curta opcional",
            "char1": { "type": "boy"|"girl"|"hero"|"robot"|"detective"|"ninja"|"astronaut"|"cat"|"none", "mood": "happy"|"surprised"|"angry"|"thinking"|"laugh", "color": "#hex", "position": "left"|"center"|"right" },
            "char2": { "type": "...", "mood": "...", "color": "#hex", "position": "right"|"center"|"left" },
            "bubble1": { "text": "Fala natural e expressiva", "style": "speech"|"thought"|"shout", "position": "left"|"center"|"right" },
            "bubble2": { "text": "Resposta opcional", "style": "speech"|"thought"|"shout", "position": "right"|"center"|"left" },
            "sfx": { "text": "POW!" ou "", "color": "#hex", "position": "center"|"left"|"right" }
          }
        ]
      }
    ]
  }
}

QUANDO O USUÁRIO ESTIVER CONVERSANDO, TIRANDO DÚVIDAS OU PEDINDO IDEIAS ("shouldUpdateComic": false):
- Responda de forma natural, envolvente e direta como o Google Gemini real (pode usar **negrito**, listas com • e quebras de linha).
- Não altere comicPatch (pode omitir comicPatch) e ofereça 3-4 sugestões práticas e criativas em suggestions.`;

  const prompt = `CONTEXTO ATUAL DO GIBI:
${JSON.stringify(compactProject)}

FOCO ATUAL NA TELA: Página ${activePageIdx + 1} (índice ${activePageIdx}), Quadro ${selectedPanelIdx + 1} (índice ${selectedPanelIdx}).

HISTÓRICO RECENTE:
${recentHistory}

PEDIDO DO USUÁRIO:
${userMessage}`;

  return { systemInstruction, prompt };
}

export function parseAndApplyComicResponse(
  rawText: string,
  currentProject: StudioProject,
  modelBadge: string
): AssistantResponse {
  const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  let nextProject = currentProject;
  if (parsed.shouldUpdateComic && parsed.comicPatch && typeof parsed.comicPatch === 'object') {
    const patch = parsed.comicPatch as Record<string, unknown>;
    const rawCover = (patch.cover as Record<string, unknown>) ?? {};

    const mergedPages = patch.pages
      ? sanitizePages(patch.pages, currentProject.pages)
      : currentProject.pages;

    nextProject = {
      ...currentProject,
      series: typeof patch.series === 'string' && patch.series.trim() ? patch.series.trim() : currentProject.series,
      subtitle: typeof patch.subtitle === 'string' && patch.subtitle.trim() ? patch.subtitle.trim() : currentProject.subtitle,
      issueNumber: typeof patch.issueNumber === 'string' ? patch.issueNumber : currentProject.issueNumber,
      author: typeof patch.author === 'string' && patch.author.trim() ? patch.author.trim() : currentProject.author,
      genre: typeof patch.genre === 'string' && patch.genre.trim() ? patch.genre.trim() : currentProject.genre,
      synopsis: typeof patch.synopsis === 'string' && patch.synopsis.trim() ? patch.synopsis.trim() : currentProject.synopsis,
      direction: patch.direction === 'rtl' ? 'rtl' : patch.direction === 'ltr' ? 'ltr' : currentProject.direction,
      cover: {
        ...currentProject.cover,
        primaryColor: typeof rawCover.primaryColor === 'string' ? rawCover.primaryColor : currentProject.cover.primaryColor,
        secondaryColor: typeof rawCover.secondaryColor === 'string' ? rawCover.secondaryColor : currentProject.cover.secondaryColor,
        scene: pickValid(rawCover.scene, VALID_SCENES, currentProject.cover.scene),
        character: pickValid(rawCover.character, VALID_CHARS, currentProject.cover.character),
        characterColor: typeof rawCover.characterColor === 'string' ? rawCover.characterColor : currentProject.cover.characterColor,
        priceTag: typeof rawCover.priceTag === 'string' ? rawCover.priceTag : currentProject.cover.priceTag,
      },
      pages: mergedPages,
      scriptScenes: mergedPages.flatMap((pg, pi) =>
        pg.panels.map((pnl, qi) => ({
          id: `sc-${Date.now()}-${pi}-${qi}`,
          heading: `Pág ${pi + 1} • Q${qi + 1}`,
          narration: pnl.narration,
          dialogue1: pnl.bubble1.text,
          dialogue2: pnl.bubble2.text,
          scene: pnl.scene,
          sfx: pnl.sfx.text,
        }))
      ),
      updatedAt: Date.now(),
    };
  }

  const focusView: 'cover' | number | undefined =
    parsed.focusView === 'cover'
      ? 'cover'
      : typeof parsed.focusView === 'number'
        ? Math.max(0, Math.min(nextProject.pages.length - 1, parsed.focusView))
        : undefined;

  const suggestions = Array.isArray(parsed.suggestions)
    ? parsed.suggestions.filter((s): s is string => typeof s === 'string').slice(0, 4)
    : ['Polir diálogos e deixar mais engraçado', 'Criar continuação (Edição #02)', 'Publicar e ler'];

  const replyBase = typeof parsed.reply === 'string' ? parsed.reply : 'Atualizei seu gibi!';

  return {
    reply: `${replyBase}\n\n*— Escrito com ${modelBadge}*`,
    project: nextProject,
    focusView,
    suggestions,
    shouldOpenReader: Boolean(parsed.shouldOpenReader),
  };
}

export async function askGeminiComicAssistant(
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

  const payload = JSON.stringify({
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.9,
      responseMimeType: 'application/json',
    },
  });

  const modelQueue = options.qualityMode === 'fast' ? GEMINI_MODELS_FAST : GEMINI_MODELS_QUALITY;
  let data: Record<string, unknown> | null = null;
  let usedModel = modelQueue[0];
  let lastError = '';

  for (const model of modelQueue) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });

    if (res.ok) {
      data = (await res.json()) as Record<string, unknown>;
      usedModel = model;
      break;
    }

    const errBody = await res.text().catch(() => '');
    lastError = `Erro Gemini [${model}] (${res.status}): ${errBody.slice(0, 140)}`;
    if (res.status !== 404 && res.status !== 429 && res.status !== 503) {
      throw new Error(lastError);
    }
  }

  if (!data) {
    throw new Error(lastError || 'Nenhum modelo Gemini disponível.');
  }

  const candidates = data.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
  const rawText: string = candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  if (!rawText) {
    throw new Error('Resposta vazia da API Gemini.');
  }

  const modelBadge = usedModel.includes('pro')
    ? 'Gemini 3.1 Pro'
    : usedModel.includes('3-flash')
      ? 'Gemini 3 Flash'
      : 'Gemini 3.5 Flash Lite';
  return parseAndApplyComicResponse(rawText, currentProject, modelBadge);
}

export async function askProxyGeminiComicAssistant(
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
      qualityMode: options.qualityMode,
      systemInstruction,
      prompt,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Proxy Gemini (${res.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await res.json()) as { rawText?: string; modelBadge?: string };
  if (!data.rawText) {
    throw new Error('Resposta vazia do proxy Gemini.');
  }

  return parseAndApplyComicResponse(data.rawText, currentProject, data.modelBadge || 'Gemini');
}

export async function generateComicImage3D(
  prompt: string,
  size: '1024x1024' | '1024x1536' | '1536x1024' = '1024x1024'
): Promise<string> {
  const res = await fetch('/api/comic-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, size }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Imagem 3D (${res.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await res.json()) as { dataUrl?: string };
  if (!data.dataUrl) throw new Error('Resposta vazia ao gerar imagem 3D.');
  return data.dataUrl;
}
