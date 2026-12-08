import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Brush,
  Copy,
  Download,
  Eraser,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Loader2,
  MessageSquare,
  Palette,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  User,
  Wand2,
} from 'lucide-react';
import {
  BubbleStyle,
  CharacterMood,
  CharacterType,
  Comic,
  DrawStroke,
  HorizontalPos,
  PanelLayoutType,
  ScenePreset,
  ScriptScene,
  StudioPage,
  StudioPanel,
  StudioProject,
} from '../types';
import {
  createEmptyPage,
  createStarterProject,
  generatePagesFromScript,
  resizePagePanels,
  STORY_TEMPLATES,
} from '../data/studioTemplates';
import {
  exportStudioProjectAsCbz,
  getLayoutRects,
  PAGE_H,
  PAGE_W,
  renderFullStudioComic,
  renderStudioCoverSvg,
  renderStudioPageSvg,
} from '../utils/studioRenderer';
import { fileToDataUrl } from '../utils/importer';
import { AssistantMessage, processAssistantMessage } from '../utils/studioAssistant';
import {
  askGeminiComicAssistant,
  GeminiStoryOptions,
  getSavedGeminiKey,
  saveGeminiKey,
  StoryStylePreset,
} from '../utils/geminiAssistant';
import {
  askOpenAiComicAssistant,
  askProxyComicAssistant,
  generateComicImageWithAi,
  getSavedOpenAiKey,
  saveOpenAiKey,
} from '../utils/openaiAssistant';

const WELCOME_MESSAGE: AssistantMessage = {
  id: 'welcome-1',
  role: 'assistant',
  text:
    'Olá! Eu sou o **GibiBot**, seu Assistente Criativo de Gibis! Posso inventar histórias completas com seus personagens e diálogos sob medida, sugerir ideias de vilões/títulos ou aplicar várias edições de uma vez.\n\nMe conte sua ideia (ou clique em uma sugestão abaixo)!',
  suggestions: [
    'Um gato ninja chamado Kuro protegendo a pizzaria do bairro contra um robô ladrão',
    'Uma astronauta chamada Luna salvando um planeta de sorvete',
    'Um detetive investigando o sumiço do troféu na escola neon',
    'Me dá ideias de história',
  ],
  timestamp: Date.now(),
};

const DRAFT_KEY = 'gibiteca-studio-draft-v1';

const SCENE_OPTIONS: { value: ScenePreset; label: string }[] = [
  { value: 'park', label: 'Parque Ensolarado' },
  { value: 'city', label: 'Cidade' },
  { value: 'space', label: 'Espaço Sideral' },
  { value: 'school', label: 'Sala de Aula' },
  { value: 'forest', label: 'Floresta' },
  { value: 'neon', label: 'Noite Neon' },
  { value: 'beach', label: 'Praia' },
  { value: 'action', label: 'Fundo Ação (Sunburst)' },
  { value: 'room', label: 'Quarto / Casa' },
  { value: 'blank', label: 'Cor Sólida / Folha Branca' },
];

const CHARACTER_OPTIONS: { value: CharacterType; label: string }[] = [
  { value: 'none', label: 'Nenhum' },
  { value: 'boy', label: 'Garoto' },
  { value: 'girl', label: 'Garota' },
  { value: 'hero', label: 'Super-Herói' },
  { value: 'robot', label: 'Robô' },
  { value: 'detective', label: 'Detetive' },
  { value: 'ninja', label: 'Ninja' },
  { value: 'astronaut', label: 'Astronauta' },
  { value: 'cat', label: 'Gato Mascote' },
];

const MOOD_OPTIONS: { value: CharacterMood; label: string }[] = [
  { value: 'happy', label: 'Feliz' },
  { value: 'laugh', label: 'Rindo' },
  { value: 'surprised', label: 'Surpreso' },
  { value: 'angry', label: 'Bravo' },
  { value: 'thinking', label: 'Pensativo' },
];

const LAYOUT_OPTIONS: { value: PanelLayoutType; label: string; desc: string }[] = [
  { value: 'splash-1', label: '1 Quadro', desc: 'Página inteira' },
  { value: 'rows-2', label: '2 Quadros', desc: '2 faixas grandes' },
  { value: 'classic-3', label: '3 Clássico', desc: '1 topo + 2 base' },
  { value: 'strips-3', label: '3 Tiras', desc: '3 faixas horizontais' },
  { value: 'grid-4', label: '4 Grade', desc: 'Grade 2×2' },
  { value: 'story-4', label: '4 Gibi', desc: '1 topo + 2 meio + 1 base' },
];

const QUICK_SFX = ['POW!', 'BOOM!', 'ZAP!', 'HAHA!', 'VRRUM!', 'CRASH!', 'PLIM!', 'WHOOSH!'];

const BRUSH_COLORS = ['#18181B', '#E63946', '#2563EB', '#16A34A', '#F59E0B', '#7C3AED', '#FFFFFF'];

interface ComicStudioProps {
  initialProject?: StudioProject | null;
  onPublish: (comic: Comic, openReader: boolean) => void;
  onNotify: (msg: string) => void;
}

export const ComicStudio: React.FC<ComicStudioProps> = ({
  initialProject,
  onPublish,
  onNotify,
}) => {
  const [project, setProject] = useState<StudioProject>(() => {
    if (initialProject) return initialProject;
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StudioProject;
        if (parsed && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore corrupted draft
    }
    return createStarterProject();
  });

  // Sync if user opens a published comic for editing
  useEffect(() => {
    if (initialProject) {
      setProject(initialProject);
      setActivePageIdx(0);
      setSelectedPanelIdx(0);
      setTab('pages');
    }
  }, [initialProject]);

  // Auto-save draft
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(project));
      } catch {
        // ignore quota limits if huge custom images
      }
    }, 500);
    return () => clearTimeout(t);
  }, [project]);

  const [tab, setTab] = useState<'assistant' | 'story' | 'pages'>('assistant');
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [selectedPanelIdx, setSelectedPanelIdx] = useState(0);
  const [assistantPreviewView, setAssistantPreviewView] = useState<'cover' | number>('cover');
  const [messages, setMessages] = useState<AssistantMessage[]>([WELCOME_MESSAGE]);
  const [chatInput, setChatInput] = useState('');
  const [assistantThinking, setAssistantThinking] = useState(false);
  const [illustratingAi, setIllustratingAi] = useState(false);
  const [illustrateProgress, setIllustrateProgress] = useState<string | null>(null);
  const [auto3dImages, setAuto3dImages] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('gibiteca-auto-3d');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [hasGeneratedOnce, setHasGeneratedOnce] = useState<boolean>(Boolean(initialProject));
  const [undoStack, setUndoStack] = useState<StudioProject[]>([]);
  const [geminiKey, setGeminiKey] = useState<string>(() => getSavedGeminiKey());
  const [openaiKey, setOpenaiKey] = useState<string>(() => getSavedOpenAiKey());
  const [aiProvider, setAiProvider] = useState<'openai' | 'gemini'>(() => {
    try {
      const saved = localStorage.getItem('gibiteca-ai-provider');
      if (saved === 'openai' || saved === 'gemini') return saved;
    } catch {
      // ignore
    }
    return getSavedOpenAiKey() ? 'openai' : 'gemini';
  });
  const [showAiConfig, setShowAiConfig] = useState<boolean>(false);
  const [keyDraft, setKeyDraft] = useState<string>(() => getSavedGeminiKey());
  const [openaiKeyDraft, setOpenaiKeyDraft] = useState<string>(() => getSavedOpenAiKey());
  const [storyOptions, setStoryOptions] = useState<GeminiStoryOptions>({
    style: 'livre',
    targetPages: 3,
    qualityMode: 'high',
  });
  const [drawMode, setDrawMode] = useState(false);
  const [brushColor, setBrushColor] = useState('#18181B');
  const [brushSize, setBrushSize] = useState(6);
  const [exportingCbz, setExportingCbz] = useState(false);

  const isDrawingRef = useRef(false);
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const assistantPreviewBoxRef = useRef<HTMLDivElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const panelPhotoRef = useRef<HTMLInputElement | null>(null);
  const coverPhotoRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, assistantThinking]);

  const activePage: StudioPage = project.pages[activePageIdx] ?? project.pages[0];
  const activePanel: StudioPanel = activePage.panels[selectedPanelIdx] ?? activePage.panels[0];

  const coverPreviewUrl = useMemo(() => renderStudioCoverSvg(project), [project]);

  const pagePreviewUrl = useMemo(() => {
    const header = `${project.series || 'Meu Gibi'} #${project.issueNumber || '01'}`;
    return renderStudioPageSvg(activePage, activePageIdx + 2, header, selectedPanelIdx);
  }, [activePage, activePageIdx, project.series, project.issueNumber, selectedPanelIdx]);

  const updateProject = (patch: Partial<StudioProject>) => {
    setProject((prev) => ({ ...prev, ...patch, updatedAt: Date.now() }));
  };

  const updateActivePage = (updater: (page: StudioPage) => StudioPage) => {
    setProject((prev) => {
      const nextPages = prev.pages.map((p, idx) => (idx === activePageIdx ? updater(p) : p));
      return { ...prev, pages: nextPages, updatedAt: Date.now() };
    });
  };

  const updateActivePanel = (updater: (panel: StudioPanel) => StudioPanel) => {
    updateActivePage((page) => ({
      ...page,
      panels: page.panels.map((pnl, idx) => (idx === selectedPanelIdx ? updater(pnl) : pnl)),
    }));
  };

  // Convert pointer coordinates on preview box into SVG coordinates (0..PAGE_W, 0..PAGE_H)
  const getSvgCoords = (clientX: number, clientY: number) => {
    const box = previewBoxRef.current;
    if (!box) return null;
    const rect = box.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * PAGE_W;
    const y = ((clientY - rect.top) / rect.height) * PAGE_H;
    return { x, y };
  };

  const handlePreviewPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    const rects = getLayoutRects(activePage.layout);

    if (!drawMode) {
      const hitIdx = rects.findIndex(
        (r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h
      );
      if (hitIdx >= 0) {
        setSelectedPanelIdx(hitIdx);
      }
      return;
    }

    // In draw mode: draw inside the selected panel
    const selRect = rects[selectedPanelIdx];
    if (!selRect) return;
    if (
      pt.x < selRect.x ||
      pt.x > selRect.x + selRect.w ||
      pt.y < selRect.y ||
      pt.y > selRect.y + selRect.h
    ) {
      // Clicking another panel switches selection cleanly
      const hitIdx = rects.findIndex(
        (r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h
      );
      if (hitIdx >= 0) setSelectedPanelIdx(hitIdx);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    const nx = Math.max(0, Math.min(1, (pt.x - selRect.x) / selRect.w));
    const ny = Math.max(0, Math.min(1, (pt.y - selRect.y) / selRect.h));

    const newStroke: DrawStroke = {
      color: brushColor,
      size: brushSize,
      points: [{ x: nx, y: ny }],
    };

    updateActivePanel((pnl) => ({
      ...pnl,
      strokes: [...pnl.strokes, newStroke],
    }));
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode || !isDrawingRef.current) return;
    const pt = getSvgCoords(e.clientX, e.clientY);
    if (!pt) return;
    const selRect = getLayoutRects(activePage.layout)[selectedPanelIdx];
    if (!selRect) return;

    const nx = Math.max(0, Math.min(1, (pt.x - selRect.x) / selRect.w));
    const ny = Math.max(0, Math.min(1, (pt.y - selRect.y) / selRect.h));

    updateActivePanel((pnl) => {
      if (pnl.strokes.length === 0) return pnl;
      const strokes = [...pnl.strokes];
      const last = strokes[strokes.length - 1];
      const prevPt = last.points[last.points.length - 1];
      if (prevPt && Math.hypot(prevPt.x - nx, prevPt.y - ny) < 0.004) {
        return pnl;
      }
      strokes[strokes.length - 1] = {
        ...last,
        points: [...last.points, { x: nx, y: ny }],
      };
      return { ...pnl, strokes };
    });
  };

  const handlePreviewPointerUp = () => {
    isDrawingRef.current = false;
  };

  const handleAddScriptScene = () => {
    const nextNum = project.scriptScenes.length + 1;
    const newScene: ScriptScene = {
      id: `sc-${Date.now()}`,
      heading: `Cena ${nextNum}`,
      narration: '',
      dialogue1: '',
      dialogue2: '',
      scene: 'park',
      sfx: '',
    };
    updateProject({ scriptScenes: [...project.scriptScenes, newScene] });
  };

  const handleUpdateScriptScene = (id: string, patch: Partial<ScriptScene>) => {
    updateProject({
      scriptScenes: project.scriptScenes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const handleDeleteScriptScene = (id: string) => {
    if (project.scriptScenes.length <= 1) return;
    updateProject({
      scriptScenes: project.scriptScenes.filter((s) => s.id !== id),
    });
  };

  const handleGenerateFromScript = () => {
    const generated = generatePagesFromScript(project);
    updateProject({ pages: generated });
    setActivePageIdx(0);
    setSelectedPanelIdx(0);
    setTab('pages');
    onNotify(`${generated.length} ${generated.length === 1 ? 'página gerada' : 'páginas geradas'} a partir do seu roteiro!`);
  };

  const handlePublish = (openReader: boolean) => {
    const { coverUrl, pages } = renderFullStudioComic(project);
    const cleanSeries = project.series.trim() || 'Meu Gibi';
    const cleanSubtitle = project.subtitle.trim() || cleanSeries;
    const comicId = project.comicId || `created-${Date.now()}`;

    const updatedProject: StudioProject = {
      ...project,
      comicId,
      updatedAt: Date.now(),
    };
    setProject(updatedProject);

    const publishedComic: Comic = {
      id: comicId,
      title: `${cleanSeries} — ${cleanSubtitle}`,
      subtitle: cleanSubtitle,
      series: cleanSeries,
      issueNumber: project.issueNumber.trim() || '01',
      author: project.author.trim() || 'Autor Independente',
      publisher: project.publisher.trim() || 'Estúdio Gibiteca',
      year: new Date().getFullYear(),
      genre: project.genre || 'Aventura',
      language: 'Português',
      tags: ['criado por mim', 'estúdio', (project.genre || 'aventura').toLowerCase()],
      synopsis:
        project.synopsis.trim() ||
        project.storyPitch.trim() ||
        'História em quadrinhos original criada no Estúdio da Gibiteca.',
      coverUrl,
      pages,
      pageCount: pages.length,
      currentPage: 0,
      status: 'unread',
      favorite: true,
      rating: 5,
      direction: project.direction,
      bookmarks: [],
      notes: project.storyPitch || '',
      collectionIds: [],
      addedAt: Date.now(),
      lastReadAt: openReader ? Date.now() : null,
      sourceType: 'created',
      studioProject: updatedProject,
    };

    onPublish(publishedComic, openReader);
  };

  const handleExportCbz = async () => {
    setExportingCbz(true);
    try {
      await exportStudioProjectAsCbz(project);
      onNotify('Arquivo .CBZ gerado e baixado com sucesso!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao exportar .CBZ.');
    } finally {
      setExportingCbz(false);
    }
  };

  const handleUploadPanelImage = async (file: File) => {
    const dataUrl = await fileToDataUrl(file);
    updateActivePanel((pnl) => ({ ...pnl, customImageUrl: dataUrl }));
    onNotify('Imagem adicionada ao quadrinho!');
  };

  const handleUploadCoverImage = async (file: File) => {
    const dataUrl = await fileToDataUrl(file);
    updateProject({ cover: { ...project.cover, customImageUrl: dataUrl } });
    onNotify('Imagem personalizada aplicada na capa!');
  };

  const handleUndoProject = () => {
    if (undoStack.length === 0) {
      onNotify('Não há alterações anteriores para desfazer.');
      return;
    }
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setProject(previous);
    setActivePageIdx((idx) => Math.min(idx, Math.max(0, previous.pages.length - 1)));
    onNotify('Última alteração desfeita!');
  };

  const sendAssistantPrompt = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || assistantThinking) return;

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatInput('');
    setAssistantThinking(true);

    try {
      let result;
      let usedCloudAi = false;
      let fallbackNotice = '';

      const attempts: Array<'openai' | 'gemini'> =
        aiProvider === 'openai' ? ['openai', 'gemini'] : ['gemini', 'openai'];

      const availableAttempts = attempts.filter((p) =>
        p === 'openai' ? Boolean(openaiKey.trim()) : Boolean(geminiKey.trim())
      );

      for (const provider of availableAttempts) {
        try {
          if (provider === 'openai') {
            result = await askOpenAiComicAssistant(
              openaiKey.trim(),
              trimmed,
              nextHistory,
              project,
              activePageIdx,
              selectedPanelIdx,
              storyOptions
            );
          } else {
            result = await askGeminiComicAssistant(
              geminiKey.trim(),
              trimmed,
              nextHistory,
              project,
              activePageIdx,
              selectedPanelIdx,
              storyOptions
            );
          }
          usedCloudAi = true;
          break;
        } catch (err) {
          console.warn(`${provider} fallback:`, err);
        }
      }

      if (!result) {
        try {
          result = await askProxyComicAssistant(
            aiProvider,
            trimmed,
            nextHistory,
            project,
            activePageIdx,
            selectedPanelIdx,
            storyOptions
          );
          usedCloudAi = true;
        } catch (proxyErr) {
          console.warn('Proxy fallback:', proxyErr);
        }
      }

      if (!result) {
        if (availableAttempts.length > 0) {
          fallbackNotice = `\n\n*(Aviso: não consegui acessar a IA na nuvem agora — usei o modo inteligente local. Verifique suas chaves se quiser IA na nuvem.)*`;
        }
        result = processAssistantMessage(
          trimmed,
          project,
          activePageIdx,
          selectedPanelIdx,
          hasGeneratedOnce
        );
      }

      if (result.shouldUndo) {
        if (undoStack.length > 0) {
          const previous = undoStack[undoStack.length - 1];
          setUndoStack((prev) => prev.slice(0, -1));
          setProject(previous);
          setActivePageIdx((idx) => Math.min(idx, Math.max(0, previous.pages.length - 1)));
        } else {
          result.reply = 'Ainda não há nenhuma alteração anterior para desfazer!';
        }
      } else if (result.project !== project) {
        setUndoStack((prev) => [...prev.slice(-14), project]);
        setProject(result.project);
        setHasGeneratedOnce(true);
        if (auto3dImages && !result.shouldOpenReader) {
          void illustrateProjectIn3D(result.project);
        }
      }

      if (result.focusView === 'cover') {
        setAssistantPreviewView('cover');
      } else if (typeof result.focusView === 'number') {
        const safeIdx = Math.max(0, Math.min(result.project.pages.length - 1, result.focusView));
        setActivePageIdx(safeIdx);
        setAssistantPreviewView(safeIdx);
      }

      const botMsg: AssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: result.reply + fallbackNotice + (usedCloudAi ? '' : ''),
        suggestions: result.suggestions,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, botMsg]);

      if (result.shouldOpenReader) {
        const { coverUrl, pages } = renderFullStudioComic(result.project);
        const cleanSeries = result.project.series.trim() || 'Meu Gibi';
        const cleanSubtitle = result.project.subtitle.trim() || cleanSeries;
        const comicId = result.project.comicId || `created-${Date.now()}`;
        const updatedProj: StudioProject = { ...result.project, comicId, updatedAt: Date.now() };
        setProject(updatedProj);

        onPublish(
          {
            id: comicId,
            title: `${cleanSeries} — ${cleanSubtitle}`,
            subtitle: cleanSubtitle,
            series: cleanSeries,
            issueNumber: result.project.issueNumber.trim() || '01',
            author: result.project.author.trim() || 'Autor Independente',
            publisher: result.project.publisher.trim() || 'Estúdio Gibiteca',
            year: new Date().getFullYear(),
            genre: result.project.genre || 'Aventura',
            language: 'Português',
            tags: ['criado por mim', 'assistente', (result.project.genre || 'aventura').toLowerCase()],
            synopsis: result.project.synopsis || result.project.storyPitch || 'Criado com o Assistente de Gibis.',
            coverUrl,
            pages,
            pageCount: pages.length,
            currentPage: 0,
            status: 'unread',
            favorite: true,
            rating: 5,
            direction: result.project.direction,
            bookmarks: [],
            notes: result.project.storyPitch || '',
            collectionIds: [],
            addedAt: Date.now(),
            lastReadAt: Date.now(),
            sourceType: 'created',
            studioProject: updatedProj,
          },
          true
        );
      }
    } finally {
      setAssistantThinking(false);
    }
  };

  const build3dCoverPrompt = (proj: StudioProject): string =>
    `Vibrant 3D animated movie style comic book cover (Pixar / DreamWorks / Spider-Verse 3D render quality), volumetric cinematic lighting, detailed 3D characters, rich 3D environment, no text, no letters, no speech bubbles. Series: "${proj.series} - ${proj.subtitle}", genre: ${proj.genre}. Setting: ${proj.cover.scene}, main character: ${proj.cover.character}. Story: ${proj.synopsis}`;

  const build3dPanelPrompt = (proj: StudioProject, pnl: StudioPanel): string => {
    const charDesc = [
      pnl.char1.type !== 'none' ? `${pnl.char1.type} (${pnl.char1.mood})` : '',
      pnl.char2.type !== 'none' ? `${pnl.char2.type} (${pnl.char2.mood})` : '',
    ]
      .filter(Boolean)
      .join(' and ');
    const contextText = [pnl.narration, pnl.bubble1.text, pnl.bubble2.text].filter(Boolean).join(' / ');
    return `Vibrant 3D animated movie style comic panel (Pixar / DreamWorks 3D CGI render), expressive 3D characters, volumetric lighting, rich depth of field, ${pnl.shot ?? 'medium'} camera shot, no text, no letters, no speech bubbles. Scene: ${pnl.scene}, prop: ${pnl.prop ?? 'none'}, atmosphere: ${pnl.effect ?? 'none'}. Characters: ${charDesc || 'expressive 3D comic characters'}. Action: ${contextText || proj.synopsis}`;
  };

  const illustrateProjectIn3D = async (targetProj: StudioProject, forceOverwrite = false) => {
    if (illustratingAi) return;

    type ImgTask =
      | { kind: 'cover'; prompt: string }
      | { kind: 'panel'; pageIdx: number; panelIdx: number; prompt: string };

    const tasks: ImgTask[] = [];
    if (forceOverwrite || !targetProj.cover.customImageUrl) {
      tasks.push({ kind: 'cover', prompt: build3dCoverPrompt(targetProj) });
    }
    targetProj.pages.forEach((pg, pi) => {
      pg.panels.forEach((pnl, qi) => {
        if (forceOverwrite || !pnl.customImageUrl) {
          tasks.push({ kind: 'panel', pageIdx: pi, panelIdx: qi, prompt: build3dPanelPrompt(targetProj, pnl) });
        }
      });
    });

    if (tasks.length === 0) return;

    setIllustratingAi(true);
    setIllustrateProgress(`0/${tasks.length}`);
    let done = 0;
    let failed = 0;
    let cursor = 0;

    const runWorker = async () => {
      while (cursor < tasks.length) {
        const task = tasks[cursor++];
        try {
          const dataUrl = await generateComicImageWithAi(
            openaiKey,
            task.prompt,
            task.kind === 'cover' ? '1024x1536' : '1024x1024'
          );
          setProject((prev) => {
            if (task.kind === 'cover') {
              return { ...prev, cover: { ...prev.cover, customImageUrl: dataUrl }, updatedAt: Date.now() };
            }
            return {
              ...prev,
              pages: prev.pages.map((pg, pi) =>
                pi === task.pageIdx
                  ? {
                      ...pg,
                      panels: pg.panels.map((p, qi) =>
                        qi === task.panelIdx ? { ...p, customImageUrl: dataUrl } : p
                      ),
                    }
                  : pg
              ),
              updatedAt: Date.now(),
            };
          });
        } catch (err) {
          failed++;
          console.warn('3D illustration error:', err);
        } finally {
          done++;
          setIllustrateProgress(`${done}/${tasks.length}`);
        }
      }
    };

    try {
      const concurrency = Math.min(3, tasks.length);
      await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
      if (failed === tasks.length) {
        onNotify('Não foi possível gerar imagens 3D (verifique sua chave OpenAI / Vercel).');
      } else if (failed > 0) {
        onNotify(`Imagens 3D geradas (${tasks.length - failed}/${tasks.length}).`);
      } else {
        onNotify('Gibi ilustrado em 3D com sucesso!');
      }
    } finally {
      setIllustratingAi(false);
      setIllustrateProgress(null);
    }
  };

  const handleIllustrateWithAi = async () => {
    if (illustratingAi || assistantThinking) return;
    setIllustratingAi(true);
    try {
      const isCover = assistantPreviewView === 'cover';
      if (isCover) {
        const dataUrl = await generateComicImageWithAi(openaiKey, build3dCoverPrompt(project), '1024x1536');
        setUndoStack((prev) => [...prev.slice(-14), project]);
        setProject((prev) => ({
          ...prev,
          cover: { ...prev.cover, customImageUrl: dataUrl },
          updatedAt: Date.now(),
        }));
        onNotify('Capa ilustrada em 3D com IA!');
      } else {
        const dataUrl = await generateComicImageWithAi(openaiKey, build3dPanelPrompt(project, activePanel), '1024x1024');
        setUndoStack((prev) => [...prev.slice(-14), project]);
        setProject((prev) => ({
          ...prev,
          pages: prev.pages.map((pg, pi) =>
            pi === activePageIdx
              ? {
                  ...pg,
                  panels: pg.panels.map((p, qi) =>
                    qi === selectedPanelIdx ? { ...p, customImageUrl: dataUrl } : p
                  ),
                }
              : pg
          ),
          updatedAt: Date.now(),
        }));
        onNotify(`Quadro ${selectedPanelIdx + 1} da Página ${activePageIdx + 1} ilustrado em 3D!`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar ilustração 3D com IA.';
      onNotify(msg);
    } finally {
      setIllustratingAi(false);
    }
  };

  const handleSurpriseStory = () => {
    const themes = [
      'uma aventura original envolvendo uma padaria mágica no Rio de Janeiro',
      'uma comédia espacial sobre entregadores de pizza intergalácticos',
      'um mistério escolar onde todos os relógios começaram a andar para trás',
      'uma batalha épica estilo mangá em um torneio de culinária secreta',
      'um gato detetive resolvendo o sumiço da lua na praia de Copacabana',
      'um robô tímido que sonha em ganhar o campeonato de futebol do bairro',
    ];
    const pick = themes[Math.floor(Math.random() * themes.length)];
    sendAssistantPrompt(
      `Invente uma história totalmente original, criativa e envolvente de ${storyOptions.targetPages} páginas com começo, reviravolta inteligente e final memorável inspirada em: ${pick}.`
    );
  };

  const handlePolishStory = () => {
    sendAssistantPrompt(
      'Faça uma revisão editorial completa neste gibi: melhore os diálogos para ficarem muito mais naturais, expressivos, criativos e divertidos em português brasileiro, adicione subtexto nas narrações e ajuste expressões e props visuais de cada quadro mantendo a mesma história.'
    );
  };

  const handleCreateSequel = () => {
    const currentNum = Number.parseInt(project.issueNumber, 10) || 1;
    const nextIssue = String(currentNum + 1).padStart(2, '0');
    // Reset comicId so publishing the sequel adds a new issue to the shelf without overwriting Issue #01!
    setProject((prev) => ({ ...prev, comicId: undefined, issueNumber: nextIssue }));
    sendAssistantPrompt(
      `Crie a continuação oficial — Edição #${nextIssue} da série "${project.series}", mantendo exatamente os mesmos personagens principais e cores, mas trazendo um novo conflito ainda mais criativo, emocionante e bem escrito em ${storyOptions.targetPages} páginas!`
    );
  };

  const handleAssistantPreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (assistantPreviewView === 'cover') return;
    const box = assistantPreviewBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * PAGE_W;
    const y = ((e.clientY - rect.top) / rect.height) * PAGE_H;
    const pageObj = project.pages[assistantPreviewView];
    if (!pageObj) return;
    const rects = getLayoutRects(pageObj.layout);
    const hitIdx = rects.findIndex(
      (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
    );
    if (hitIdx >= 0) {
      setActivePageIdx(assistantPreviewView);
      setSelectedPanelIdx(hitIdx);
    }
  };

  const renderMessageText = (text: string) => {
    // Simple bold (**...**) and italic (*...*) formatting
    return text.split('\n').map((line, li) => {
      const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
      return (
        <p key={li} style={{ margin: li === 0 ? 0 : '6px 0 0', lineHeight: 1.5 }}>
          {parts.map((part, pi) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={pi}>{part.slice(2, -2)}</strong>;
            }
            if (part.startsWith('*') && part.endsWith('*')) {
              return <em key={pi}>{part.slice(1, -1)}</em>;
            }
            return <React.Fragment key={pi}>{part}</React.Fragment>;
          })}
        </p>
      );
    });
  };

  return (
    <div className="studio-container">
      {/* Studio Top Bar */}
      <div className="studio-header">
        <div>
          <div className="hero-eyebrow" style={{ marginBottom: 6 }}>
            <Wand2 size={12} />
            Estúdio de Criação
          </div>
          <h2 className="section-title" style={{ fontSize: 22 }}>
            {project.comicId ? `Editando: ${project.series}` : 'Criar História & Gibi'}
          </h2>
        </div>

        <div className="studio-tabs" role="tablist">
          <button
            className={`studio-tab ${tab === 'assistant' ? 'active' : ''}`}
            onClick={() => setTab('assistant')}
          >
            <Bot size={15} />
            Assistente
          </button>
          <button
            className={`studio-tab ${tab === 'story' ? 'active' : ''}`}
            onClick={() => setTab('story')}
          >
            <FileText size={15} />
            Capa & Roteiro
          </button>
          <button
            className={`studio-tab ${tab === 'pages' ? 'active' : ''}`}
            onClick={() => setTab('pages')}
          >
            <Layers size={15} />
            Editor Manual ({project.pages.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn-secondary"
            onClick={() => {
              setProject(createStarterProject());
              setActivePageIdx(0);
              setSelectedPanelIdx(0);
              setAssistantPreviewView('cover');
              setHasGeneratedOnce(false);
              setMessages([WELCOME_MESSAGE]);
              onNotify('Nova conversa e projeto iniciados!');
            }}
            title="Começar novo gibi do zero"
          >
            <RotateCcw size={15} />
            Novo
          </button>

          <button
            className="btn-secondary"
            onClick={handleExportCbz}
            disabled={exportingCbz}
            title="Baixar gibi pronto no formato .CBZ"
          >
            {exportingCbz ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
            Baixar .CBZ
          </button>

          <button className="btn-primary" onClick={() => handlePublish(false)}>
            <Sparkles size={15} />
            Publicar na Estante
          </button>

          <button
            className="btn-primary"
            style={{ background: 'var(--blue)' }}
            onClick={() => handlePublish(true)}
          >
            <BookOpen size={15} />
            Publicar e Ler
          </button>
        </div>
      </div>

      {/* =================================================
          TAB 0: ASSISTENTE CONVERSACIONAL DE GIBIS
         ================================================= */}
      {tab === 'assistant' && (
        <div className="assistant-workspace">
          {/* Left: Conversational Chat Panel */}
          <div className="assistant-chat-card">
            <div className="assistant-chat-header">
              <div className="assistant-avatar">
                <Bot size={20} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: 15.5 }}>
                  GibiBot — Assistente Criativo
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  {openaiKey || geminiKey
                    ? (aiProvider === 'openai' && openaiKey) || !geminiKey
                      ? storyOptions.qualityMode === 'high'
                        ? 'ChatGPT (GPT-4o) • Qualidade Máxima ✨'
                        : 'ChatGPT (GPT-4o Mini) • Modo Rápido'
                      : storyOptions.qualityMode === 'high'
                        ? 'Gemini 3 Flash • Qualidade Máxima ✨'
                        : 'Gemini 3.5 Flash Lite • Modo Rápido'
                    : 'Modo Inteligente Local (ou conecte ChatGPT / Gemini)'}
                </div>
              </div>
              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                {undoStack.length > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '4px 8px', fontSize: 11.5 }}
                    onClick={handleUndoProject}
                    title="Desfazer última edição"
                  >
                    <Undo2 size={13} />
                    Desfazer
                  </button>
                )}
                <button
                  type="button"
                  className="btn-secondary"
                  style={{
                    padding: '4px 9px',
                    fontSize: 11.5,
                    background: openaiKey || geminiKey ? '#4ade80' : undefined,
                    color: openaiKey || geminiKey ? '#18181b' : undefined,
                  }}
                  onClick={() => setShowAiConfig((v) => !v)}
                  title="Configurar chaves do ChatGPT (OpenAI) e Google Gemini"
                >
                  <KeyRound size={12} />
                  {openaiKey || geminiKey
                    ? (aiProvider === 'openai' && openaiKey) || !geminiKey
                      ? 'ChatGPT Ativo'
                      : 'Gemini Ativo'
                    : 'Ativar IA'}
                </button>
                <span className="status-pill reading" style={{ fontSize: 10 }}>
                  {assistantPreviewView === 'cover'
                    ? 'Capa'
                    : `Pág.${assistantPreviewView + 1} Q${selectedPanelIdx + 1}`}
                </span>
              </div>
            </div>

            {showAiConfig && (
              <div
                style={{
                  padding: '12px 16px',
                  borderBottom: '2px solid var(--border)',
                  background: 'var(--surface-hover)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                    Conectar IA Generativa (ChatGPT ou Google Gemini)
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-muted)' }}>Provedor principal:</span>
                    <select
                      aria-label="Provedor de IA principal"
                      value={aiProvider}
                      onChange={(e) => {
                        const next = e.target.value as 'openai' | 'gemini';
                        setAiProvider(next);
                        try {
                          localStorage.setItem('gibiteca-ai-provider', next);
                        } catch {
                          // ignore
                        }
                      }}
                      style={{
                        background: 'var(--bg)',
                        border: '1.5px solid var(--border)',
                        borderRadius: 7,
                        padding: '3px 8px',
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      <option value="openai">ChatGPT (OpenAI)</option>
                      <option value="gemini">Google Gemini</option>
                    </select>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  As chaves ficam salvas apenas no seu navegador. Se um provedor falhar, o outro é usado automaticamente como backup.
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, minWidth: 72 }}>ChatGPT:</span>
                    <input
                      type="password"
                      className="assistant-input"
                      style={{ padding: '7px 10px', fontSize: 13 }}
                      placeholder="Cole sua OpenAI API Key (sk-...)..."
                      value={openaiKeyDraft}
                      onChange={(e) => setOpenaiKeyDraft(e.target.value)}
                    />
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, minWidth: 72 }}>Gemini:</span>
                    <input
                      type="password"
                      className="assistant-input"
                      style={{ padding: '7px 10px', fontSize: 13 }}
                      placeholder="Cole sua Gemini API Key..."
                      value={keyDraft}
                      onChange={(e) => setKeyDraft(e.target.value)}
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  {(geminiKey || openaiKey) && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: '7px 10px', fontSize: 12 }}
                      onClick={() => {
                        saveGeminiKey('');
                        saveOpenAiKey('');
                        setGeminiKey('');
                        setOpenaiKey('');
                        setKeyDraft('');
                        setOpenaiKeyDraft('');
                        setShowAiConfig(false);
                        onNotify('Chaves de IA removidas.');
                      }}
                    >
                      Limpar tudo
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '7px 14px', fontSize: 12.5 }}
                    onClick={() => {
                      saveGeminiKey(keyDraft);
                      saveOpenAiKey(openaiKeyDraft);
                      setGeminiKey(keyDraft.trim());
                      setOpenaiKey(openaiKeyDraft.trim());
                      setShowAiConfig(false);
                      onNotify(
                        openaiKeyDraft.trim() || keyDraft.trim()
                          ? 'Configurações de IA salvas no GibiBot!'
                          : 'Voltando ao modo inteligente local.'
                      );
                    }}
                  >
                    Salvar
                  </button>
                </div>
              </div>
            )}

            {/* Creative Direction & Quality Bar */}
            <div
              style={{
                padding: '9px 14px',
                borderBottom: '1.5px solid var(--border-soft)',
                background: 'var(--surface)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <select
                aria-label="Estilo da história"
                value={storyOptions.style}
                onChange={(e) =>
                  setStoryOptions((prev) => ({ ...prev, style: e.target.value as StoryStylePreset }))
                }
                style={{
                  background: 'var(--bg)',
                  border: '1.5px solid var(--border)',
                  borderRadius: 7,
                  padding: '4px 8px',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <option value="livre">Estilo: Livre</option>
                <option value="aventura">Aventura Clássica</option>
                <option value="comedia">Comédia Brasileira</option>
                <option value="misterio">Mistério / Noir</option>
                <option value="manga">Mangá Épico</option>
                <option value="scifi">Ficção Científica</option>
                <option value="infantil">Infantil</option>
              </select>

              <select
                aria-label="Quantidade de páginas"
                value={storyOptions.targetPages}
                onChange={(e) =>
                  setStoryOptions((prev) => ({
                    ...prev,
                    targetPages: Number(e.target.value) as 2 | 3 | 4 | 6,
                  }))
                }
                style={{
                  background: 'var(--bg)',
                  border: '1.5px solid var(--border)',
                  borderRadius: 7,
                  padding: '4px 8px',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <option value={2}>2 páginas</option>
                <option value={3}>3 páginas (Ideal)</option>
                <option value={4}>4 páginas (Especial)</option>
                <option value={6}>6 páginas (Edição Completa)</option>
              </select>

              <select
                aria-label="Modo de qualidade Gemini"
                value={storyOptions.qualityMode}
                onChange={(e) =>
                  setStoryOptions((prev) => ({
                    ...prev,
                    qualityMode: e.target.value as 'high' | 'fast',
                  }))
                }
                style={{
                  background: 'var(--bg)',
                  border: '1.5px solid var(--border)',
                  borderRadius: 7,
                  padding: '4px 8px',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <option value="high">Qualidade Máxima (GPT-4o / Gemini 3)</option>
                <option value="fast">Rápido (GPT-4o Mini / Flash Lite)</option>
              </select>

              <div style={{ display: 'flex', gap: 6, marginLeft: 'auto', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="chip"
                  style={{
                    padding: '4px 10px',
                    fontSize: 11.5,
                    background: auto3dImages ? '#38BDF8' : undefined,
                    color: auto3dImages ? '#0F172A' : undefined,
                    fontWeight: 700,
                  }}
                  onClick={() => {
                    const next = !auto3dImages;
                    setAuto3dImages(next);
                    try {
                      localStorage.setItem('gibiteca-auto-3d', String(next));
                    } catch {
                      // ignore
                    }
                    onNotify(next ? 'Auto 3D ativado: novas histórias terão imagens 3D!' : 'Auto 3D desativado.');
                  }}
                  title="Gerar automaticamente imagens em 3D com IA ao criar uma história"
                >
                  🧊 Auto 3D: {auto3dImages ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  className="chip"
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  disabled={assistantThinking || illustratingAi}
                  onClick={() => void illustrateProjectIn3D(project, true)}
                  title="Gerar imagens em 3D com IA para a capa e todos os quadros deste gibi"
                >
                  {illustrateProgress
                    ? `🧊 Gerando 3D (${illustrateProgress})...`
                    : '🧊 Ilustrar Tudo em 3D'}
                </button>
                <button
                  type="button"
                  className="chip"
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  disabled={assistantThinking || illustratingAi}
                  onClick={handleIllustrateWithAi}
                  title="Gerar imagem 3D com IA apenas para a capa ou quadro selecionado"
                >
                  {illustratingAi && !illustrateProgress
                    ? '🎨 Ilustrando 3D...'
                    : assistantPreviewView === 'cover'
                      ? '🎨 Capa 3D'
                      : '🎨 Quadro 3D'}
                </button>
                <button
                  type="button"
                  className="chip"
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  disabled={assistantThinking}
                  onClick={handleSurpriseStory}
                  title="Pedir à IA uma história inédita completa"
                >
                  ✨ História Surpresa
                </button>
                {hasGeneratedOnce && (
                  <>
                    <button
                      type="button"
                      className="chip"
                      style={{ padding: '4px 10px', fontSize: 11.5 }}
                      disabled={assistantThinking}
                      onClick={handlePolishStory}
                      title="Revisar e elevar a qualidade de todos os diálogos"
                    >
                      ✍️ Polir Roteiro
                    </button>
                    <button
                      type="button"
                      className="chip"
                      style={{ padding: '4px 10px', fontSize: 11.5 }}
                      disabled={assistantThinking}
                      onClick={handleCreateSequel}
                      title="Gerar a próxima edição desta série"
                    >
                      📚 Edição #{String((Number.parseInt(project.issueNumber, 10) || 1) + 1).padStart(2, '0')}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="assistant-messages">
              {messages.map((msg, idx) => {
                const isLast = idx === messages.length - 1;
                return (
                  <div key={msg.id} className={`chat-row ${msg.role}`}>
                    <div className={`chat-bubble ${msg.role}`}>
                      {renderMessageText(msg.text)}
                    </div>

                    {msg.role === 'assistant' && isLast && msg.suggestions && msg.suggestions.length > 0 && (
                      <div className="chat-suggestions">
                        {msg.suggestions.map((sug) => (
                          <button
                            key={sug}
                            type="button"
                            className="suggestion-chip"
                            onClick={() => sendAssistantPrompt(sug)}
                          >
                            <Sparkles size={12} />
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {assistantThinking && (
                <div className="chat-row assistant">
                  <div className="chat-bubble assistant" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <Loader2 size={15} className="spin" />
                    Desenhando e montando seus quadrinhos...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              className="assistant-input-bar"
              onSubmit={(e) => {
                e.preventDefault();
                sendAssistantPrompt(chatInput);
              }}
            >
              <input
                type="text"
                className="assistant-input"
                placeholder={
                  hasGeneratedOnce
                    ? 'Peça mudanças (ex: "muda a fala para...", "adiciona mais 1 página", "capa roxa")...'
                    : 'Conte a ideia da sua história (ex: "um gato astronauta salvando Marte")...'
                }
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button
                type="submit"
                className="btn-primary"
                disabled={!chatInput.trim() || assistantThinking}
                style={{ padding: '10px 16px' }}
              >
                <Send size={16} />
                Enviar
              </button>
            </form>
          </div>

          {/* Right: Live Comic Preview */}
          <div className="assistant-preview-card">
            <div className="assistant-preview-bar">
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`chip ${assistantPreviewView === 'cover' ? 'active' : ''}`}
                  onClick={() => setAssistantPreviewView('cover')}
                >
                  Capa
                </button>
                {project.pages.map((pg, idx) => (
                  <button
                    key={pg.id}
                    type="button"
                    className={`chip ${assistantPreviewView === idx ? 'active' : ''}`}
                    onClick={() => {
                      setActivePageIdx(idx);
                      setAssistantPreviewView(idx);
                    }}
                  >
                    Pág. {idx + 1}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '5px 11px', fontSize: 12 }}
                onClick={() => setTab(assistantPreviewView === 'cover' ? 'story' : 'pages')}
              >
                <Brush size={13} />
                Ajuste Manual
              </button>
            </div>

            <div
              ref={assistantPreviewBoxRef}
              className="assistant-live-stage"
              onClick={handleAssistantPreviewClick}
              title={
                assistantPreviewView === 'cover'
                  ? 'Prévia ao vivo da capa'
                  : 'Clique em um quadrinho para selecioná-lo e pedir alterações ao assistente'
              }
            >
              {assistantPreviewView === 'cover' ? (
                <img
                  src={coverPreviewUrl}
                  alt="Capa do gibi ao vivo"
                  className="assistant-preview-img"
                />
              ) : (
                <img
                  src={renderStudioPageSvg(
                    project.pages[assistantPreviewView] ?? activePage,
                    assistantPreviewView + 2,
                    `${project.series || 'Meu Gibi'} #${project.issueNumber || '01'}`,
                    selectedPanelIdx
                  )}
                  alt={`Página ${assistantPreviewView + 1}`}
                  className="assistant-preview-img"
                />
              )}
            </div>

            <div style={{ fontSize: 12, color: 'var(--ink-muted)', textAlign: 'center', fontWeight: 600 }}>
              {assistantPreviewView === 'cover'
                ? `${project.series} #${project.issueNumber} • ${project.pages.length + 1} páginas no total`
                : `Quadro ${selectedPanelIdx + 1} selecionado — clique em outro quadro ou peça ao GibiBot para editar!`}
            </div>
          </div>
        </div>
      )}

      {/* =================================================
          TAB 1: HISTÓRIA, ROTEIRO E CAPA
         ================================================= */}
      {tab === 'story' && (
        <div className="studio-story-grid">
          {/* Left Column: Templates + Metadata + Guided Story Script */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Quick Starter Templates */}
            <div className="studio-card">
              <div className="studio-card-title">
                <Sparkles size={16} color="var(--accent)" />
                Começar com um Modelo de História
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                {STORY_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="template-card"
                    onClick={() => {
                      setProject(tpl.build());
                      setActivePageIdx(0);
                      setSelectedPanelIdx(0);
                      onNotify(`Modelo "${tpl.name}" carregado!`);
                    }}
                  >
                    <strong>{tpl.name}</strong>
                    <span>{tpl.description}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Comic Info */}
            <div className="studio-card">
              <div className="studio-card-title">
                <FileText size={16} color="var(--accent)" />
                Dados da Revista & Ideia da História
              </div>
              <div className="form-grid">
                <div className="field">
                  <label>Nome do Gibi / Série</label>
                  <input
                    value={project.series}
                    onChange={(e) => updateProject({ series: e.target.value })}
                    placeholder="Ex: As Aventuras do Léo"
                  />
                </div>
                <div className="field">
                  <label>Nº da Edição</label>
                  <input
                    value={project.issueNumber}
                    onChange={(e) => updateProject({ issueNumber: e.target.value })}
                    placeholder="01"
                  />
                </div>
                <div className="field full">
                  <label>Título da História (Subtítulo da Capa)</label>
                  <input
                    value={project.subtitle}
                    onChange={(e) => updateProject({ subtitle: e.target.value })}
                    placeholder="Ex: O Mistério da Ilha Flutuante"
                  />
                </div>
                <div className="field">
                  <label>Autor / Criador</label>
                  <input
                    value={project.author}
                    onChange={(e) => updateProject({ author: e.target.value })}
                    placeholder="Seu nome"
                  />
                </div>
                <div className="field">
                  <label>Gênero</label>
                  <select
                    value={project.genre}
                    onChange={(e) => updateProject({ genre: e.target.value })}
                  >
                    <option value="Aventura">Aventura</option>
                    <option value="Humor">Humor</option>
                    <option value="Super-Heróis">Super-Heróis</option>
                    <option value="Ficção Científica">Ficção Científica</option>
                    <option value="Mistério">Mistério</option>
                    <option value="Fantasia">Fantasia</option>
                    <option value="Mangá">Mangá</option>
                    <option value="Infantil">Infantil</option>
                  </select>
                </div>
                <div className="field full">
                  <label>Sinopse / Resumo da História</label>
                  <textarea
                    rows={2}
                    value={project.synopsis}
                    onChange={(e) => updateProject({ synopsis: e.target.value })}
                    placeholder="Conte sobre o que é a sua história..."
                  />
                </div>
              </div>
            </div>

            {/* Guided Story / Script Builder */}
            <div className="studio-card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginBottom: 4,
                }}
              >
                <div className="studio-card-title" style={{ margin: 0 }}>
                  <MessageSquare size={16} color="var(--accent)" />
                  Roteiro da História (Cenas)
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn-secondary" onClick={handleAddScriptScene}>
                    <Plus size={14} />
                    Nova Cena
                  </button>
                  <button type="button" className="btn-primary" onClick={handleGenerateFromScript}>
                    <Wand2 size={14} />
                    Transformar Roteiro em Páginas
                  </button>
                </div>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-muted)' }}>
                Escreva o passo a passo da sua história cena por cena e clique em <strong>Transformar Roteiro em Páginas</strong> para montar o gibi automaticamente.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {project.scriptScenes.map((sc, idx) => (
                  <div key={sc.id} className="scene-script-box">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 13.5, color: 'var(--accent)' }}>
                        Quadro / Cena {idx + 1}
                      </strong>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <select
                          value={sc.scene}
                          onChange={(e) =>
                            handleUpdateScriptScene(sc.id, { scene: e.target.value as ScenePreset })
                          }
                          style={{
                            background: 'var(--surface)',
                            border: '1.5px solid var(--border)',
                            borderRadius: 6,
                            padding: '4px 8px',
                            fontSize: 12,
                            fontWeight: 700,
                          }}
                        >
                          {SCENE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {project.scriptScenes.length > 1 && (
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ padding: 4, color: 'var(--accent)' }}
                            onClick={() => handleDeleteScriptScene(sc.id)}
                            title="Remover cena"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="form-grid">
                      <div className="field full">
                        <label>Narração (Legenda no topo)</label>
                        <input
                          value={sc.narration}
                          onChange={(e) => handleUpdateScriptScene(sc.id, { narration: e.target.value })}
                          placeholder="Ex: ENQUANTO ISSO, NO TOPO DA MONTANHA..."
                        />
                      </div>
                      <div className="field">
                        <label>Fala do Personagem 1</label>
                        <input
                          value={sc.dialogue1}
                          onChange={(e) => handleUpdateScriptScene(sc.id, { dialogue1: e.target.value })}
                          placeholder="O que o personagem diz?"
                        />
                      </div>
                      <div className="field">
                        <label>Fala do Personagem 2 (opcional)</label>
                        <input
                          value={sc.dialogue2}
                          onChange={(e) => handleUpdateScriptScene(sc.id, { dialogue2: e.target.value })}
                          placeholder="Resposta do segundo personagem..."
                        />
                      </div>
                      <div className="field full">
                        <label>Efeito Sonoro / Onomatopeia (opcional)</label>
                        <input
                          value={sc.sfx}
                          onChange={(e) => handleUpdateScriptScene(sc.id, { sfx: e.target.value })}
                          placeholder="Ex: BOOM!, ZAP!, HAHA!"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Live Cover Designer */}
          <div className="studio-card" style={{ position: 'sticky', top: 82, alignSelf: 'start' }}>
            <div className="studio-card-title">
              <Palette size={16} color="var(--accent)" />
              Designer de Capa (Ao Vivo)
            </div>

            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
              <img
                src={coverPreviewUrl}
                alt="Prévia da capa do gibi"
                style={{
                  width: '100%',
                  maxWidth: 270,
                  aspectRatio: '2 / 3',
                  borderRadius: 10,
                  border: '2.5px solid var(--border)',
                  boxShadow: 'var(--shadow-comic)',
                }}
              />
            </div>

            <div className="form-grid">
              <div className="field">
                <label>Cor da Faixa Topo</label>
                <input
                  type="color"
                  value={project.cover.primaryColor}
                  onChange={(e) =>
                    updateProject({ cover: { ...project.cover, primaryColor: e.target.value } })
                  }
                  style={{ height: 38, padding: 3 }}
                />
              </div>
              <div className="field">
                <label>Cor do Destaque</label>
                <input
                  type="color"
                  value={project.cover.secondaryColor}
                  onChange={(e) =>
                    updateProject({ cover: { ...project.cover, secondaryColor: e.target.value } })
                  }
                  style={{ height: 38, padding: 3 }}
                />
              </div>
              <div className="field">
                <label>Cenário da Capa</label>
                <select
                  value={project.cover.scene}
                  onChange={(e) =>
                    updateProject({
                      cover: {
                        ...project.cover,
                        scene: e.target.value as ScenePreset,
                        customImageUrl: undefined,
                      },
                    })
                  }
                >
                  {SCENE_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Personagem na Capa</label>
                <select
                  value={project.cover.character}
                  onChange={(e) =>
                    updateProject({
                      cover: { ...project.cover, character: e.target.value as CharacterType },
                    })
                  }
                >
                  {CHARACTER_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Cor do Personagem</label>
                <input
                  type="color"
                  value={project.cover.characterColor}
                  onChange={(e) =>
                    updateProject({ cover: { ...project.cover, characterColor: e.target.value } })
                  }
                  style={{ height: 38, padding: 3 }}
                />
              </div>
              <div className="field">
                <label>Selo / Preço</label>
                <input
                  value={project.cover.priceTag}
                  onChange={(e) =>
                    updateProject({ cover: { ...project.cover, priceTag: e.target.value } })
                  }
                  placeholder="R$ 9,90"
                />
              </div>
              <div className="field full">
                <input
                  ref={coverPhotoRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadCoverImage(f);
                  }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ flex: 1 }}
                    onClick={() => coverPhotoRef.current?.click()}
                  >
                    <ImageIcon size={14} />
                    Enviar Foto para Capa
                  </button>
                  {project.cover.customImageUrl && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() =>
                        updateProject({ cover: { ...project.cover, customImageUrl: undefined } })
                      }
                    >
                      Remover Foto
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================
          TAB 2: EDITOR VISUAL DE PÁGINAS & QUADRINHOS
         ================================================= */}
      {tab === 'pages' && (
        <div className="studio-pages-workspace">
          {/* Page Manager Strip */}
          <div className="studio-page-strip">
            <span style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>
              Páginas:
            </span>
            {project.pages.map((pg, idx) => (
              <button
                key={pg.id}
                type="button"
                className={`chip ${idx === activePageIdx ? 'active' : ''}`}
                onClick={() => {
                  setActivePageIdx(idx);
                  setSelectedPanelIdx(0);
                }}
              >
                Pág. {idx + 1}
              </button>
            ))}

            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '5px 10px', fontSize: 12 }}
              onClick={() => {
                const newPage = createEmptyPage('classic-3');
                updateProject({ pages: [...project.pages, newPage] });
                setActivePageIdx(project.pages.length);
                setSelectedPanelIdx(0);
              }}
            >
              <Plus size={13} />
              Nova Página
            </button>

            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '5px 8px', fontSize: 12 }}
              onClick={() => {
                const clone: StudioPage = JSON.parse(JSON.stringify(activePage));
                clone.id = `pg-${Date.now()}`;
                const next = [...project.pages];
                next.splice(activePageIdx + 1, 0, clone);
                updateProject({ pages: next });
                setActivePageIdx(activePageIdx + 1);
                onNotify('Página duplicada!');
              }}
              title="Duplicar página atual"
            >
              <Copy size={13} />
              Duplicar
            </button>

            {project.pages.length > 1 && (
              <button
                type="button"
                className="btn-ghost"
                style={{ padding: '5px 8px', fontSize: 12, color: 'var(--accent)', marginLeft: 'auto' }}
                onClick={() => {
                  const next = project.pages.filter((_, i) => i !== activePageIdx);
                  updateProject({ pages: next });
                  setActivePageIdx(Math.max(0, activePageIdx - 1));
                  setSelectedPanelIdx(0);
                  onNotify('Página removida.');
                }}
              >
                <Trash2 size={13} />
                Excluir Página
              </button>
            )}
          </div>

          <div className="studio-editor-grid">
            {/* Left: Interactive Live Comic Page Canvas */}
            <div className="studio-canvas-column">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginBottom: 10,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)' }}>
                  {drawMode
                    ? `Modo Desenho ativo no Quadro ${selectedPanelIdx + 1} — arraste para desenhar!`
                    : `Clique em qualquer quadrinho para editar (Selecionado: Quadro ${selectedPanelIdx + 1})`}
                </span>

                <button
                  type="button"
                  className={drawMode ? 'btn-primary' : 'btn-secondary'}
                  style={{ padding: '6px 12px', fontSize: 12.5 }}
                  onClick={() => setDrawMode((v) => !v)}
                >
                  <Brush size={14} />
                  {drawMode ? 'Sair do Modo Desenho' : 'Desenhar Livre no Quadro'}
                </button>
              </div>

              {drawMode && (
                <div className="brush-bar">
                  <span style={{ fontSize: 12, fontWeight: 800 }}>Pincel:</span>
                  {BRUSH_COLORS.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setBrushColor(col)}
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        background: col,
                        border: brushColor === col ? '3px solid var(--accent)' : '2px solid #18181b',
                      }}
                      aria-label={`Cor ${col}`}
                    />
                  ))}
                  <input
                    type="range"
                    min={2}
                    max={22}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    style={{ width: 85, accentColor: 'var(--accent)' }}
                    title="Espessura do pincel"
                  />
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '4px 8px', fontSize: 12 }}
                    disabled={activePanel.strokes.length === 0}
                    onClick={() =>
                      updateActivePanel((pnl) => ({
                        ...pnl,
                        strokes: pnl.strokes.slice(0, -1),
                      }))
                    }
                  >
                    <Undo2 size={13} />
                    Desfazer
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '4px 8px', fontSize: 12, color: 'var(--accent)' }}
                    disabled={activePanel.strokes.length === 0}
                    onClick={() => updateActivePanel((pnl) => ({ ...pnl, strokes: [] }))}
                  >
                    <Eraser size={13} />
                    Limpar
                  </button>
                </div>
              )}

              <div
                ref={previewBoxRef}
                className={`studio-page-preview ${drawMode ? 'drawing' : ''}`}
                onPointerDown={handlePreviewPointerDown}
                onPointerMove={handlePreviewPointerMove}
                onPointerUp={handlePreviewPointerUp}
                onPointerCancel={handlePreviewPointerUp}
              >
                <img
                  src={pagePreviewUrl}
                  alt={`Página ${activePageIdx + 1}`}
                  draggable={false}
                  style={{ width: '100%', height: 'auto', display: 'block', pointerEvents: 'none' }}
                />
              </div>
            </div>

            {/* Right: Layout + Selected Panel Inspector */}
            <div className="studio-inspector">
              {/* Page Layout Picker */}
              <div className="studio-card">
                <div className="studio-card-title">
                  <Layers size={15} color="var(--accent)" />
                  Layout da Página {activePageIdx + 1}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {LAYOUT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`layout-pill ${activePage.layout === opt.value ? 'active' : ''}`}
                      onClick={() => {
                        updateActivePage((pg) => resizePagePanels(pg, opt.value));
                        setSelectedPanelIdx(0);
                      }}
                    >
                      <strong>{opt.label}</strong>
                      <span>{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Panel Selector Pills */}
              <div className="studio-card">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  <div className="studio-card-title" style={{ margin: 0 }}>
                    Editando Quadro {selectedPanelIdx + 1}
                  </div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    {activePage.panels.map((pnl, i) => (
                      <button
                        key={pnl.id}
                        type="button"
                        className={`chip ${i === selectedPanelIdx ? 'active' : ''}`}
                        style={{ padding: '3px 10px' }}
                        onClick={() => setSelectedPanelIdx(i)}
                      >
                        Q{i + 1}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Scene & Custom Photo */}
                <div className="form-grid" style={{ marginBottom: 14 }}>
                  <div className="field">
                    <label>Cenário do Quadro</label>
                    <select
                      value={activePanel.scene}
                      onChange={(e) =>
                        updateActivePanel((pnl) => ({
                          ...pnl,
                          scene: e.target.value as ScenePreset,
                          customImageUrl: undefined,
                        }))
                      }
                    >
                      {SCENE_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field">
                    <label>Foto Própria no Quadro</label>
                    <input
                      ref={panelPhotoRef}
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadPanelImage(f);
                      }}
                    />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ flex: 1, padding: '8px 10px' }}
                        onClick={() => panelPhotoRef.current?.click()}
                      >
                        <ImageIcon size={14} />
                        {activePanel.customImageUrl ? 'Trocar' : 'Enviar'}
                      </button>
                      {activePanel.customImageUrl && (
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: '6px 8px' }}
                          onClick={() => updateActivePanel((p) => ({ ...p, customImageUrl: undefined }))}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {activePanel.scene === 'blank' && !activePanel.customImageUrl && (
                    <div className="field full">
                      <label>Cor do Fundo</label>
                      <input
                        type="color"
                        value={activePanel.customBgColor}
                        onChange={(e) =>
                          updateActivePanel((p) => ({ ...p, customBgColor: e.target.value }))
                        }
                        style={{ height: 36, padding: 3 }}
                      />
                    </div>
                  )}
                </div>

                {/* Characters */}
                <div className="inspector-subbox">
                  <div className="inspector-subtitle">
                    <User size={14} />
                    Personagens no Quadro
                  </div>

                  {/* Char 1 */}
                  <div className="char-row">
                    <select
                      value={activePanel.char1.type}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          char1: { ...p.char1, type: e.target.value as CharacterType },
                        }))
                      }
                    >
                      {CHARACTER_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          P1: {c.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activePanel.char1.mood}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          char1: { ...p.char1, mood: e.target.value as CharacterMood },
                        }))
                      }
                    >
                      {MOOD_OPTIONS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activePanel.char1.position}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          char1: { ...p.char1, position: e.target.value as HorizontalPos },
                        }))
                      }
                    >
                      <option value="left">Esq.</option>
                      <option value="center">Centro</option>
                      <option value="right">Dir.</option>
                    </select>
                    <input
                      type="color"
                      value={activePanel.char1.color}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          char1: { ...p.char1, color: e.target.value },
                        }))
                      }
                      style={{ width: 36, height: 34, padding: 2 }}
                    />
                  </div>

                  {/* Char 2 */}
                  <div className="char-row">
                    <select
                      value={activePanel.char2.type}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          char2: { ...p.char2, type: e.target.value as CharacterType },
                        }))
                      }
                    >
                      {CHARACTER_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          P2: {c.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activePanel.char2.mood}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          char2: { ...p.char2, mood: e.target.value as CharacterMood },
                        }))
                      }
                    >
                      {MOOD_OPTIONS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={activePanel.char2.position}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          char2: { ...p.char2, position: e.target.value as HorizontalPos },
                        }))
                      }
                    >
                      <option value="left">Esq.</option>
                      <option value="center">Centro</option>
                      <option value="right">Dir.</option>
                    </select>
                    <input
                      type="color"
                      value={activePanel.char2.color}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          char2: { ...p.char2, color: e.target.value },
                        }))
                      }
                      style={{ width: 36, height: 34, padding: 2 }}
                    />
                  </div>
                </div>

                {/* Narration & Speech Bubbles */}
                <div className="inspector-subbox">
                  <div className="inspector-subtitle">
                    <MessageSquare size={14} />
                    Narração & Balões de Fala
                  </div>

                  <div className="field" style={{ marginBottom: 10 }}>
                    <label>Legenda / Narração (Caixa amarela)</label>
                    <input
                      value={activePanel.narration}
                      onChange={(e) => updateActivePanel((p) => ({ ...p, narration: e.target.value }))}
                      placeholder="Ex: MAIS TARDE, NO MESMO DIA..."
                    />
                  </div>

                  {/* Bubble 1 */}
                  <div className="field" style={{ marginBottom: 10 }}>
                    <label>Balão 1</label>
                    <input
                      value={activePanel.bubble1.text}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          bubble1: { ...p.bubble1, text: e.target.value },
                        }))
                      }
                      placeholder="Fala ou pensamento do personagem 1..."
                    />
                    <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                      <select
                        value={activePanel.bubble1.style}
                        onChange={(e) =>
                          updateActivePanel((p) => ({
                            ...p,
                            bubble1: { ...p.bubble1, style: e.target.value as BubbleStyle },
                          }))
                        }
                        style={{ flex: 1, padding: '5px 8px', fontSize: 12 }}
                      >
                        <option value="speech">Fala Normal</option>
                        <option value="thought">Pensamento</option>
                        <option value="shout">Grito / Ação</option>
                      </select>
                      <select
                        value={activePanel.bubble1.position}
                        onChange={(e) =>
                          updateActivePanel((p) => ({
                            ...p,
                            bubble1: { ...p.bubble1, position: e.target.value as HorizontalPos },
                          }))
                        }
                        style={{ flex: 1, padding: '5px 8px', fontSize: 12 }}
                      >
                        <option value="left">Esquerda</option>
                        <option value="center">Centro</option>
                        <option value="right">Direita</option>
                      </select>
                    </div>
                  </div>

                  {/* Bubble 2 */}
                  <div className="field">
                    <label>Balão 2 (Opcional)</label>
                    <input
                      value={activePanel.bubble2.text}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          bubble2: { ...p.bubble2, text: e.target.value },
                        }))
                      }
                      placeholder="Resposta do personagem 2..."
                    />
                    <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                      <select
                        value={activePanel.bubble2.style}
                        onChange={(e) =>
                          updateActivePanel((p) => ({
                            ...p,
                            bubble2: { ...p.bubble2, style: e.target.value as BubbleStyle },
                          }))
                        }
                        style={{ flex: 1, padding: '5px 8px', fontSize: 12 }}
                      >
                        <option value="speech">Fala Normal</option>
                        <option value="thought">Pensamento</option>
                        <option value="shout">Grito / Ação</option>
                      </select>
                      <select
                        value={activePanel.bubble2.position}
                        onChange={(e) =>
                          updateActivePanel((p) => ({
                            ...p,
                            bubble2: { ...p.bubble2, position: e.target.value as HorizontalPos },
                          }))
                        }
                        style={{ flex: 1, padding: '5px 8px', fontSize: 12 }}
                      >
                        <option value="left">Esquerda</option>
                        <option value="center">Centro</option>
                        <option value="right">Direita</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* SFX / Onomatopoeia */}
                <div className="inspector-subbox" style={{ marginBottom: 0 }}>
                  <div className="inspector-subtitle">
                    <Sparkles size={14} />
                    Onomatopeia / Efeito Sonoro
                  </div>
                  <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                    <input
                      value={activePanel.sfx.text}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          sfx: { ...p.sfx, text: e.target.value },
                        }))
                      }
                      placeholder="Ex: POW!, BOOM!"
                      style={{
                        flex: 1,
                        background: 'var(--surface)',
                        border: '2px solid var(--border)',
                        borderRadius: 8,
                        padding: '6px 10px',
                        fontSize: 13,
                      }}
                    />
                    <select
                      value={activePanel.sfx.position}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          sfx: { ...p.sfx, position: e.target.value as HorizontalPos },
                        }))
                      }
                      style={{
                        background: 'var(--surface)',
                        border: '2px solid var(--border)',
                        borderRadius: 8,
                        padding: '6px 8px',
                        fontSize: 12,
                      }}
                    >
                      <option value="left">Esq.</option>
                      <option value="center">Centro</option>
                      <option value="right">Dir.</option>
                    </select>
                    <input
                      type="color"
                      value={activePanel.sfx.color}
                      onChange={(e) =>
                        updateActivePanel((p) => ({
                          ...p,
                          sfx: { ...p.sfx, color: e.target.value },
                        }))
                      }
                      style={{ width: 38, height: 34, padding: 2 }}
                    />
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {QUICK_SFX.map((word) => (
                      <button
                        key={word}
                        type="button"
                        className="chip"
                        style={{ padding: '2px 9px', fontSize: 11.5 }}
                        onClick={() =>
                          updateActivePanel((p) => ({ ...p, sfx: { ...p.sfx, text: word } }))
                        }
                      >
                        {word}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
