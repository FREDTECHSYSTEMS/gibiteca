import {
  BubbleStyle,
  CharacterMood,
  CharacterType,
  HorizontalPos,
  PanelLayoutType,
  ScenePreset,
  StudioPage,
  StudioPanel,
  StudioProject,
} from '../types';
import { AssistantMessage, AssistantResponse } from './studioAssistant';

const GEMINI_KEY_STORAGE = 'gibiteca-gemini-api-key';
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-flash-latest'];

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
    const expectedCount = layout === 'splash-1' ? 1 : layout === 'rows-2' ? 2 : layout === 'classic-3' || layout === 'strips-3' ? 3 : 4;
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

export async function askGeminiComicAssistant(
  apiKey: string,
  userMessage: string,
  history: AssistantMessage[],
  currentProject: StudioProject,
  activePageIdx: number,
  selectedPanelIdx: number
): Promise<AssistantResponse> {
  // Compact project snapshot (strip large base64 images/strokes so prompt stays fast and cheap)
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

  const systemInstruction = `Você é o GibiBot, um roteirista e diretor de arte brasileiro super criativo, divertido e inteligente de histórias em quadrinhos (gibis).
Você ajuda o usuário a criar histórias originais em português (PT-BR) e edita o gibi ao vivo retornando JSON válido.

REGRAS IMPORTANTES:
1. Responda SEMPRE em JSON puro (sem markdown \`\`\`), no formato exato:
{
  "reply": "Sua resposta amigável e criativa em português (pode usar **negrito**).",
  "shouldUpdateComic": true ou false,
  "focusView": "cover" ou número da página (0 = Página 1, 1 = Página 2, etc.),
  "shouldOpenReader": false (true apenas se o usuário pedir para abrir/ler o gibi pronto),
  "suggestions": ["3 ou 4 sugestões curtas e criativas de próximos passos"],
  "comicPatch": { ...opcional, enviar quando shouldUpdateComic for true... }
}
2. Se o usuário só estiver pedindo ideias, conselhos ou fazendo uma pergunta (brainstorming), coloque "shouldUpdateComic": false e dê ótimas sugestões criativas em "reply" e "suggestions".
3. Quando criar uma história nova, crie diálogos expressivos, engraçados ou emocionantes (NUNCA genéricos!), com 2 páginas (6 quadrinhos) bem estruturados (início, conflito, clímax e desfecho ou gancho).
4. Quando editar, preserve tudo que o usuário não pediu para mudar (especialmente páginas anteriores).
5. Valores permitidos estritamente:
   - scene: "park" | "city" | "space" | "school" | "forest" | "neon" | "beach" | "action" | "room" | "blank"
   - character type: "none" | "boy" | "girl" | "hero" | "robot" | "detective" | "ninja" | "astronaut" | "cat"
   - mood: "happy" | "surprised" | "angry" | "thinking" | "laugh"
   - bubble style: "speech" | "thought" | "shout"
   - position: "left" | "center" | "right"
   - layout: "splash-1" (1 panel) | "rows-2" (2 panels) | "classic-3" (3 panels) | "strips-3" (3 panels) | "grid-4" (4 panels) | "story-4" (4 panels)
6. Mantenha falas concisas (máx ~75 caracteres por balão) para ficarem perfeitas dentro dos quadrinhos!`;

  const prompt = `CONTEXTO ATUAL DO GIBI:
${JSON.stringify(compactProject)}

FOCO ATUAL NA TELA: Página ${activePageIdx + 1} (índice ${activePageIdx}), Quadro ${selectedPanelIdx + 1} (índice ${selectedPanelIdx}).

HISTÓRICO RECENTE:
${recentHistory}

NOVA MENSAGEM DO USUÁRIO:
${userMessage}`;

  const payload = JSON.stringify({
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.85,
      responseMimeType: 'application/json',
    },
  });

  let data: Record<string, unknown> | null = null;
  let lastError = '';

  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });

    if (res.ok) {
      data = (await res.json()) as Record<string, unknown>;
      break;
    }

    const errBody = await res.text().catch(() => '');
    lastError = `Erro Gemini [${model}] (${res.status}): ${errBody.slice(0, 140)}`;
    if (res.status !== 404 && res.status !== 429) {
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
    : ['Adicionar mais 1 página com reviravolta', 'Deixar os diálogos mais engraçados', 'Publicar e ler'];

  return {
    reply: typeof parsed.reply === 'string' ? parsed.reply : 'Atualizei seu gibi!',
    project: nextProject,
    focusView,
    suggestions,
    shouldOpenReader: Boolean(parsed.shouldOpenReader),
  };
}
