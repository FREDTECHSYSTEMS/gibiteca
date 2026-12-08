import {
  BubbleStyle,
  CharacterMood,
  CharacterType,
  PanelLayoutType,
  ScenePreset,
  ScriptScene,
  StudioPage,
  StudioPanel,
  StudioProject,
} from '../types';
import { createEmptyPage, resizePagePanels } from '../data/studioTemplates';

export interface AssistantMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  suggestions?: string[];
  timestamp: number;
}

export interface AssistantResponse {
  reply: string;
  project: StudioProject;
  focusView?: 'cover' | number; // 'cover' or 0-based page index
  suggestions: string[];
  shouldOpenReader?: boolean;
  shouldUndo?: boolean;
}

interface StoryBlueprint {
  protagonistName: string;
  protagonistType: CharacterType;
  companionName: string;
  companionType: CharacterType;
  villainName: string;
  villainType: CharacterType;
  goal: string;
  settingLabel: string;
  mainScene: ScenePreset;
  genre: string;
  tone: 'funny' | 'epic' | 'mystery' | 'emotional';
}

function normalize(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function detectScene(text: string): ScenePreset | null {
  const n = normalize(text);
  if (/(espaco|planeta|galaxia|lua|marte|saturno|foguete|nave|estrela|alien|cometa|universo|sorvete espacial)/.test(n)) return 'space';
  if (/(neon|cyber|meia-noite|chuva|sombrio|noite|detetive|misterio|crime|beco|roubo)/.test(n)) return 'neon';
  if (/(escola|aula|recreio|professor|sala|colegio|prova|caderno|diretor)/.test(n)) return 'school';
  if (/(floresta|selva|mata|arvore|magica|dragao|elfo|bosque|caverna|castelo|reino)/.test(n)) return 'forest';
  if (/(praia|mar|ilha|oceano|pirata|onda|surfe|verao|areia)/.test(n)) return 'beach';
  if (/(cidade|predio|rua|avenida|pizzaria|padaria|mercado|shopping|metro|banco|museu|bairro)/.test(n)) return 'city';
  if (/(quarto|casa|cozinha|sofa|videogame|computador|escritorio|laboratorio)/.test(n)) return 'room';
  if (/(parque|praca|campo|futebol|jardim|vila)/.test(n)) return 'park';
  if (/(acao|luta|batalha|explosao|torneio|poder|corrida|arena)/.test(n)) return 'action';
  return null;
}

function detectCharacters(text: string): CharacterType[] {
  const n = normalize(text);
  const found: CharacterType[] = [];
  const pushUnique = (c: CharacterType) => {
    if (!found.includes(c)) found.push(c);
  };

  if (/(gato|gatinho|gata|felino|miau|pet|masc)/.test(n)) pushUnique('cat');
  if (/(robo|androide|maquina|cyborg|bot|drone)/.test(n)) pushUnique('robot');
  if (/(ninja|samurai|shinobi|kunoichi|espada|dojo)/.test(n)) pushUnique('ninja');
  if (/(astronauta|cosmonauta|espacial|piloto)/.test(n)) pushUnique('astronaut');
  if (/(detetive|investigador|policial|espiao|sombra|sherlock)/.test(n)) pushUnique('detective');
  if (/(heroi|heroina|super|capitao|poderes|capa|vingador)/.test(n)) pushUnique('hero');
  if (/(menina|garota|princesa|amiga|irma|garotinha|ela\b)/.test(n)) pushUnique('girl');
  if (/(menino|garoto|amigo|irmao|rapaz|jovem|estudante)/.test(n)) pushUnique('boy');

  return found;
}

function detectMood(text: string): CharacterMood | null {
  const n = normalize(text);
  if (/(bravo|raiva|furioso|zangado|serio|luta)/.test(n)) return 'angry';
  if (/(surpreso|chocado|assustado|espantado|uau)/.test(n)) return 'surprised';
  if (/(rindo|gargalhada|engracad|comedia|piada|divertid|humor)/.test(n)) return 'laugh';
  if (/(pensativo|duvida|pensando|misterio|investig)/.test(n)) return 'thinking';
  if (/(feliz|alegre|sorrindo|contente)/.test(n)) return 'happy';
  return null;
}

function detectColor(text: string): string | null {
  const n = normalize(text);
  if (/(vermelh|rubi|carmesim)/.test(n)) return '#E63946';
  if (/(azul|celeste|marinho|ciano)/.test(n)) return '#2563EB';
  if (/(verd|esmeralda)/.test(n)) return '#16A34A';
  if (/(roxo|roxa|violeta|lilas)/.test(n)) return '#7C3AED';
  if (/(rosa|pink|magenta)/.test(n)) return '#EC4899';
  if (/(amarel|dourad|ouro)/.test(n)) return '#F59E0B';
  if (/(laranja)/.test(n)) return '#EA580C';
  if (/(pret|escur|noir)/.test(n)) return '#18181B';
  return null;
}

function detectGenre(text: string, scene: ScenePreset): string {
  const n = normalize(text);
  if (/(manga|anime|ninja|samurai|torneio)/.test(n)) return 'Mangá';
  if (/(humor|engracad|comedia|piada|rindo|pipoca|pizza|sorvete)/.test(n)) return 'Humor';
  if (/(misterio|detetive|sumico|enigma|roubo|pista|crime|segredo)/.test(n)) return 'Mistério';
  if (/(super|heroi|poder|vilao|salvar o mundo)/.test(n)) return 'Super-Heróis';
  if (scene === 'space' || /(espaco|robo|futuro|alien|planeta)/.test(n)) return 'Ficção Científica';
  if (scene === 'forest' || /(magia|dragao|feitico|fantasia|castelo|reino)/.test(n)) return 'Fantasia';
  return 'Aventura';
}

function detectLayout(text: string): PanelLayoutType | null {
  const n = normalize(text);
  if (/(1 quadro|quadro gigante|pagina inteira|splash)/.test(n)) return 'splash-1';
  if (/(2 quadros|duas faixas|dois quadros)/.test(n)) return 'rows-2';
  if (/(3 tiras|tres faixas)/.test(n)) return 'strips-3';
  if (/(3 quadros|tres quadros)/.test(n)) return 'classic-3';
  if (/(grade 2x2|4 quadros iguais|grade)/.test(n)) return 'grid-4';
  if (/(4 quadros|quatro quadros)/.test(n)) return 'story-4';
  return null;
}

function extractBlueprint(prompt: string): StoryBlueprint {
  const n = normalize(prompt);
  const mainScene = detectScene(prompt) ?? 'park';
  const chars = detectCharacters(prompt);
  const genre = detectGenre(prompt, mainScene);

  const protagonistType: CharacterType =
    chars[0] ?? (mainScene === 'space' ? 'astronaut' : mainScene === 'neon' ? 'detective' : 'hero');
  const companionType: CharacterType =
    chars[1] ?? (protagonistType === 'cat' ? 'boy' : protagonistType === 'astronaut' ? 'robot' : protagonistType === 'boy' ? 'girl' : 'cat');

  // Extract explicit character name ("chamado Kuro", "chamada Luna", "de nome Max")
  const explicitNameMatch = prompt.match(/(?:chamado|chamada|de\s+nome)\s+([A-ZÀ-Úa-zà-ú]{2,16})/i);
  const capitalizedAfterRole = prompt.match(/(?:her[oó]i|menino|menina|gato|rob[oô]|detetive|ninja|astronauta)\s+([A-ZÀ-Ú][a-zà-ú]{2,16})/);
  const rawName = explicitNameMatch?.[1] ?? capitalizedAfterRole?.[1];
  const defaultNames: Record<CharacterType, string> = {
    none: 'Léo',
    boy: 'Léo',
    girl: 'Bia',
    hero: 'Capitão Raio',
    robot: 'Bip-9',
    detective: 'Inspetor Sombra',
    ninja: 'Kaze',
    astronaut: 'Luna',
    cat: 'Miau-X',
  };
  const protagonistName = rawName
    ? rawName.charAt(0).toUpperCase() + rawName.slice(1)
    : defaultNames[protagonistType];

  const companionNames: Record<CharacterType, string> = {
    none: 'Amigo',
    boy: 'Dudu',
    girl: 'Mel',
    hero: 'Estrela',
    robot: 'Bip-07',
    detective: 'Silva',
    ninja: 'Ren',
    astronaut: 'Astro',
    cat: 'Mingau',
  };
  const companionName = companionNames[companionType];

  // Extract villain / antagonist if mentioned
  const villainMatch = prompt.match(/(?:contra|enfrentando|ladr[aã]o|vil[aã]o|monstro|drag[aã]o|chefe|pirata)\s*(?:um|uma|o|a)?\s*([^.,!?\n]{3,34})/i);
  const villainType: CharacterType = /(robo|maquina|bot)/.test(n) && protagonistType !== 'robot'
    ? 'robot'
    : /(ninja|sombra)/.test(n) && protagonistType !== 'ninja'
      ? 'ninja'
      : /(detetive|ladrao|espi)/.test(n)
        ? 'detective'
        : 'robot';
  const villainName = villainMatch
    ? villainMatch[1].trim().replace(/^(de|do|da)\s+/i, '')
    : genre === 'Mistério'
      ? 'o Misterioso Mascarado'
      : genre === 'Ficção Científica'
        ? 'o Comandante Meteoro'
        : 'o Dr. Bagunça';

  // Extract central goal / object / mission (stop cleanly before "contra" / "enfrentando")
  const goalMatch = prompt.match(/(?:protegendo|salvando|salvar|procurando|buscando|encontrar|investigando|recuperar|vencer|proteger)\s+(.+?)(?=\s+(?:contra|enfrentando|de\s+um|do\s+vil[aã]o)|[.,!?\n]|$)/i);
  const cleanPrompt = prompt
    .replace(/^(crie|cria|faca|faça|quero|escreva|invente|faz)\s+(uma?\s+)?(historia|história|gibi|hq|quadrinho)\s+(sobre|de|com|do|da)?\s*/i, '')
    .trim();
  const goal = goalMatch
    ? goalMatch[1].trim().slice(0, 36)
    : cleanPrompt.length > 6
      ? cleanPrompt.slice(0, 34).trim()
      : 'o grande tesouro secreto';

  const settingLabels: Record<ScenePreset, string> = {
    park: 'no Parque da Vila',
    city: 'no coração da Cidade',
    space: 'na órbita das Estrelas',
    school: 'nos corredores da Escola',
    forest: 'na Floresta Misteriosa',
    neon: 'na Avenida Neon sob chuva',
    beach: 'na Praia Ensolarada',
    action: 'na Arena Principal',
    room: 'no Quartel Secreto',
    blank: 'num lugar misterioso',
  };

  const tone: StoryBlueprint['tone'] =
    /(engracad|comedia|piada|humor|divertid|pizza|sorvete|coxinha)/.test(n)
      ? 'funny'
      : /(misterio|enigma|sumico|detetive|segredo|pista)/.test(n)
        ? 'mystery'
        : /(emocion|amizade|coragem|familia|sonho)/.test(n)
          ? 'emotional'
          : 'epic';

  return {
    protagonistName,
    protagonistType,
    companionName,
    companionType,
    villainName,
    villainType,
    goal,
    settingLabel: settingLabels[mainScene],
    mainScene,
    genre,
    tone,
  };
}

function pickPalette(scene: ScenePreset, genre: string): {
  primary: string;
  secondary: string;
  char1: string;
  char2: string;
} {
  if (scene === 'space') return { primary: '#1D4ED8', secondary: '#38BDF8', char1: '#E63946', char2: '#F59E0B' };
  if (scene === 'neon' || genre === 'Mistério') return { primary: '#18181B', secondary: '#F43F5E', char1: '#334155', char2: '#38BDF8' };
  if (scene === 'forest') return { primary: '#15803D', secondary: '#FACC15', char1: '#7C3AED', char2: '#EA580C' };
  if (scene === 'beach') return { primary: '#0284C7', secondary: '#FDE047', char1: '#E63946', char2: '#16A34A' };
  if (genre === 'Mangá') return { primary: '#E11D48', secondary: '#F8FAFC', char1: '#E11D48', char2: '#18181B' };
  if (genre === 'Humor') return { primary: '#16A34A', secondary: '#FACC15', char1: '#EA580C', char2: '#2563EB' };
  return { primary: '#E63946', secondary: '#FACC15', char1: '#2563EB', char2: '#16A34A' };
}

function buildPanel(partial: Partial<StudioPanel> & { scene: ScenePreset }): StudioPanel {
  return {
    id: `pnl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    scene: partial.scene,
    customBgColor: '#FFFFFF',
    narration: partial.narration ?? '',
    char1: partial.char1 ?? { type: 'boy', mood: 'happy', color: '#E63946', position: 'left' },
    char2: partial.char2 ?? { type: 'none', mood: 'happy', color: '#2563EB', position: 'right' },
    bubble1: partial.bubble1 ?? { text: '', style: 'speech', position: 'left' },
    bubble2: partial.bubble2 ?? { text: '', style: 'speech', position: 'right' },
    sfx: partial.sfx ?? { text: '', color: '#F59E0B', position: 'center' },
    strokes: [],
  };
}

/**
 * Generates a genuinely tailored, 2-page (6-panel) comic book weaving the user's
 * exact characters, names, setting, goal, villain, and tone into every dialogue!
 */
export function generateStoryFromIdea(prompt: string, previousAuthor?: string): StudioProject {
  const bp = extractBlueprint(prompt);
  const palette = pickPalette(bp.mainScene, bp.genre);
  const isManga = bp.genre === 'Mangá';
  const shortGoal = bp.goal.length > 32 ? bp.goal.slice(0, 32).trim() : bp.goal;

  const series = `${bp.protagonistName}`;
  const subtitle =
    bp.tone === 'mystery'
      ? `O Caso de ${shortGoal}`
      : bp.tone === 'funny'
        ? `Confusão com ${shortGoal}`
        : `Missão: ${shortGoal}`;

  const page1Panels: StudioPanel[] = [
    buildPanel({
      scene: bp.mainScene,
      narration: `${bp.settingLabel.toUpperCase()}, TUDO PARECIA TRANQUILO...`,
      char1: { type: bp.protagonistType, mood: bp.tone === 'funny' ? 'laugh' : 'happy', color: palette.char1, position: 'left' },
      char2: { type: bp.companionType, mood: 'surprised', color: palette.char2, position: 'right' },
      bubble1: {
        text:
          bp.tone === 'funny'
            ? `Enquanto eu, ${bp.protagonistName}, estiver aqui, ${shortGoal} está seguro!`
            : `Atenção, ${bp.companionName}! Nossa missão hoje envolve ${shortGoal}!`,
        style: 'speech',
        position: 'left',
      },
      bubble2: {
        text: `Olha ali! ${bp.villainName} acabou de aparecer!`,
        style: 'shout',
        position: 'right',
      },
      sfx: { text: 'OPA!!', color: '#F59E0B', position: 'center' },
    }),
    buildPanel({
      scene: bp.mainScene === 'park' ? 'city' : bp.mainScene,
      narration: `${bp.villainName.toUpperCase()} REVELA SEU PLANO!`,
      char1: { type: bp.villainType, mood: 'angry', color: '#18181B', position: 'center' },
      char2: { type: 'none', mood: 'happy', color: '#18181B', position: 'right' },
      bubble1: {
        text: `Mwahaha! ${shortGoal} agora vai ser só meu! Ninguém me detém!`,
        style: 'shout',
        position: 'center',
      },
      sfx: { text: 'ZAAAP!', color: '#E63946', position: 'right' },
    }),
    buildPanel({
      scene: 'action',
      narration: `${bp.protagonistName.toUpperCase()} NÃO PENSA DUAS VEZES!`,
      char1: { type: bp.protagonistType, mood: 'angry', color: palette.char1, position: 'left' },
      char2: { type: bp.companionType, mood: 'happy', color: palette.char2, position: 'right' },
      bubble1: {
        text: `Não tão rápido, ${bp.villainName}! Eu tenho uma carta na manga!`,
        style: 'shout',
        position: 'left',
      },
      bubble2: {
        text: `Vai lá, ${bp.protagonistName}! Eu dou cobertura!`,
        style: 'speech',
        position: 'right',
      },
      sfx: { text: 'VRRUM!', color: '#2563EB', position: 'center' },
    }),
  ];

  const page2Panels: StudioPanel[] = [
    buildPanel({
      scene: 'action',
      narration: 'O CONFRONTO DECISIVO COMEÇA!',
      char1: { type: bp.protagonistType, mood: 'surprised', color: palette.char1, position: 'left' },
      char2: { type: bp.villainType, mood: 'angry', color: '#18181B', position: 'right' },
      bubble1: {
        text:
          bp.tone === 'mystery'
            ? `Descobri o seu truque! A pista estava bem debaixo do seu nariz!`
            : `Toma essa manobra especial pra proteger ${shortGoal}!`,
        style: 'shout',
        position: 'left',
      },
      bubble2: {
        text: `O quê?! Como você previu o meu movimento?!`,
        style: 'shout',
        position: 'right',
      },
      sfx: { text: bp.tone === 'mystery' ? 'AHA!!' : 'POW!!', color: '#E63946', position: 'center' },
    }),
    buildPanel({
      scene: bp.mainScene,
      narration: `COM INTELIGÊNCIA E CORAGEM, ${bp.protagonistName.toUpperCase()} VIRA O JOGO!`,
      char1: { type: bp.protagonistType, mood: 'laugh', color: palette.char1, position: 'center' },
      bubble1: {
        text:
          bp.tone === 'funny'
            ? `Hahaha! Essa foi por um fio... e nem derrubei o lanche!`
            : `Conseguimos! ${shortGoal} está salvo novamente!`,
        style: 'speech',
        position: 'center',
      },
      sfx: { text: 'PLIM!', color: '#16A34A', position: 'left' },
    }),
    buildPanel({
      scene: bp.mainScene,
      narration: `FIM DA EDIÇÃO #01 — ${bp.protagonistName.toUpperCase()} VOLTARÁ!`,
      char1: { type: bp.protagonistType, mood: 'happy', color: palette.char1, position: 'left' },
      char2: { type: bp.companionType, mood: 'laugh', color: palette.char2, position: 'right' },
      bubble1: {
        text: `Valeu pela ajuda, ${bp.companionName}! Que dupla invencível!`,
        style: 'speech',
        position: 'left',
      },
      bubble2: {
        text: `Agora sim merecemos comemorar! Até a edição #02!`,
        style: 'speech',
        position: 'right',
      },
      sfx: { text: 'YEAH!!', color: '#F59E0B', position: 'center' },
    }),
  ];

  const pages: StudioPage[] = [
    { id: `pg-${Date.now()}-1`, layout: 'classic-3', paperColor: '#FFFDF7', panels: page1Panels },
    { id: `pg-${Date.now()}-2`, layout: 'classic-3', paperColor: '#FFFDF7', panels: page2Panels },
  ];

  const scriptScenes: ScriptScene[] = [...page1Panels, ...page2Panels].map((p, idx) => ({
    id: `sc-${Date.now()}-${idx}`,
    heading: `Cena ${idx + 1}`,
    narration: p.narration,
    dialogue1: p.bubble1.text,
    dialogue2: p.bubble2.text,
    scene: p.scene,
    sfx: p.sfx.text,
  }));

  return {
    id: `proj-${Date.now()}`,
    series,
    subtitle,
    issueNumber: '01',
    author: previousAuthor && previousAuthor !== 'Meu Nome' ? previousAuthor : 'Você',
    publisher: 'Estúdio Gibiteca',
    genre: bp.genre,
    synopsis: `${bp.protagonistName} e ${bp.companionName} enfrentam ${bp.villainName} ${bp.settingLabel} em uma aventura de ${bp.genre.toLowerCase()} envolvendo ${bp.goal}.`,
    direction: isManga ? 'rtl' : 'ltr',
    cover: {
      primaryColor: palette.primary,
      secondaryColor: palette.secondary,
      scene: bp.mainScene,
      character: bp.protagonistType,
      characterColor: palette.char1,
      priceTag: isManga ? 'MANGÁ #01' : 'R$ 9,90',
    },
    storyPitch: prompt,
    scriptScenes,
    pages,
    updatedAt: Date.now(),
  };
}

/**
 * Smart Local Portuguese Assistant Engine (works 100% offline with zero API key!)
 * Supports brainstorming, compound multi-edits, undo, page/layout edits, and bespoke story writing.
 */
export function processAssistantMessage(
  userInput: string,
  currentProject: StudioProject,
  activePageIdx: number,
  selectedPanelIdx: number,
  hasGeneratedOnce: boolean
): AssistantResponse {
  const text = userInput.trim();
  const n = normalize(text);

  // 0. Undo command
  if (/^(desfaz|desfazer|volta|voltar atras|cancela isso|ctrl z)/.test(n)) {
    return {
      reply: 'Pronto! Voltei para a versão anterior do seu gibi.',
      project: currentProject,
      suggestions: ['Adicionar mais 1 página', 'Ver capa', 'Publicar e ler'],
      shouldUndo: true,
    };
  }

  // 1. Open / read comic command
  if (/^(ler|abrir no leitor|publicar e ler|ver pronto)/.test(n)) {
    return {
      reply: `Perfeito! Vou publicar **"${currentProject.series}"** na sua estante e abrir o leitor agora mesmo!`,
      project: currentProject,
      suggestions: ['Adicionar mais 1 página', 'Criar outra história do zero'],
      shouldOpenReader: true,
    };
  }

  // 2. Brainstorming / Ideas / Questions (don't overwrite the comic!)
  if (
    /(me da ideias|sugere|sugira|nao sei o que|sem ideia|ideias de historia|ideias de vilao|ideias de titulo|ideias para continuar|o que voce acha|como posso)/.test(n) ||
    (text.endsWith('?') && text.length < 70 && !/^(muda|troca|coloca|adiciona|cria|faz)/.test(n))
  ) {
    if (/(vilao|viloes|inimigo)/.test(n)) {
      return {
        reply:
          `Aqui vão **3 ideias de vilões criativos** para **"${currentProject.series}"**:\n` +
          `1. **Dr. Wi-Fi** — um robô que desliga a internet do bairro inteiro para obrigar todos a jogarem xadrez com ele.\n` +
          `2. **Barão Sorvete** — um alien congelante que transforma prédios em casquinhas gigantes.\n` +
          `3. **Sombra da Meia-Noite** — um ninja misterioso que rouba apenas objetos que fazem barulho.`,
        project: currentProject,
        suggestions: [
          'Adicionar mais 1 página com reviravolta contra o Dr. Wi-Fi',
          'Adicionar uma cena de batalha épica',
          'Deixar os diálogos mais engraçados',
        ],
      };
    }

    if (/(titulo|nome)/.test(n)) {
      return {
        reply:
          `Que tal um destes títulos marcantes?\n` +
          `1. **${currentProject.series}: O Segredo Supremo**\n` +
          `2. **Crônicas de ${currentProject.series}**\n` +
          `3. **Super ${currentProject.series} em Ação!**`,
        project: currentProject,
        suggestions: [
          `Muda o título para: Crônicas de ${currentProject.series}`,
          'Mudar a cor da capa para roxo',
          'Ver capa',
        ],
      };
    }

    return {
      reply:
        `Bora soltar a imaginação! Aqui vão **3 ideias de histórias prontas** — clique em qualquer uma que eu monto o gibi completo na hora:\n` +
        `• Um **gato ninja** chamado Kuro protegendo a pizzaria do bairro contra um robô ladrão\n` +
        `• Uma **astronauta** chamada Luna salvando um planeta de sorvete de um meteoro gigante\n` +
        `• Um **detetive** investigando o sumiço do troféu mágico na escola durante a noite neon`,
      project: currentProject,
      suggestions: [
        'Um gato ninja chamado Kuro protegendo a pizzaria do bairro contra um robô ladrão',
        'Uma astronauta chamada Luna salvando um planeta de sorvete de um meteoro gigante',
        'Um detetive investigando o sumiço do troféu mágico na escola durante a noite neon',
      ],
    };
  }

  // 3. Delete last/current page
  if (/(apaga|remove|exclui|deleta).*(pagina|p[aá]g)/.test(n) && hasGeneratedOnce) {
    if (currentProject.pages.length <= 1) {
      return {
        reply: 'Seu gibi precisa ter pelo menos 1 página! Se quiser, posso limpar ou recriar esta página para você.',
        project: currentProject,
        suggestions: ['Deixar esta página com 4 quadros', 'Adicionar mais 1 página'],
      };
    }
    const targetIdx = /(ultima|última)/.test(n) ? currentProject.pages.length - 1 : activePageIdx;
    const nextPages = currentProject.pages.filter((_, i) => i !== targetIdx);
    return {
      reply: `Pronto! Removi a **Página ${targetIdx + 1}**. Agora seu gibi tem ${nextPages.length} página(s).`,
      project: { ...currentProject, pages: nextPages, updatedAt: Date.now() },
      focusView: Math.max(0, Math.min(nextPages.length - 1, activePageIdx)),
      suggestions: ['Desfazer', 'Adicionar mais 1 página', 'Publicar e ler'],
    };
  }

  // 4. Layout change for current page
  const layoutChoice = detectLayout(text);
  if (layoutChoice && hasGeneratedOnce && /(layout|quadro|quadros|pagina|splash|grade|faixa|tira)/.test(n)) {
    const nextPages = currentProject.pages.map((pg, idx) =>
      idx === activePageIdx ? resizePagePanels(pg, layoutChoice) : pg
    );
    return {
      reply: `Alterei o layout da **Página ${activePageIdx + 1}**! Clique em qualquer quadrinho na prévia para editar os detalhes.`,
      project: { ...currentProject, pages: nextPages, updatedAt: Date.now() },
      focusView: activePageIdx,
      suggestions: ['Desfazer', 'Adicionar mais 1 página', 'Publicar e ler'],
    };
  }

  // 5. Add a new page / plot twist / funny ending / battle
  if (/(adicion|mais uma|mais 1|nova pagina|continua|reviravolta|plot twist|final engracado|cena de luta|batalha|festa surpresa)/.test(n)) {
    const bp = extractBlueprint(currentProject.storyPitch || `${currentProject.series} ${currentProject.subtitle}`);
    const isFunnyEnd = /(festa|engracad|comedia|final)/.test(n);
    const isTwist = /(reviravolta|plot twist|surpresa|vilao|contra)/.test(n);
    const isBattle = /(luta|batalha|acao|chefao)/.test(n);

    const baseScene = detectScene(text) ?? currentProject.cover.scene;
    const heroChar = currentProject.cover.character !== 'none' ? currentProject.cover.character : bp.protagonistType;
    const extraChars = detectCharacters(text);
    const secondChar: CharacterType = extraChars[0] && extraChars[0] !== heroChar ? extraChars[0] : bp.villainType;
    const customVillain = text.match(/contra\s+(?:o|a|um|uma)?\s*([^.,!?\n]{2,26})/i)?.[1]?.trim() || bp.villainName;

    const newPage = createEmptyPage('classic-3');
    if (isBattle) {
      newPage.panels[0] = buildPanel({
        scene: 'action',
        narration: `BATALHA ÉPICA: ${currentProject.series.toUpperCase()} VS ${customVillain.toUpperCase()}!`,
        char1: { type: heroChar, mood: 'angry', color: currentProject.cover.characterColor, position: 'left' },
        char2: { type: secondChar, mood: 'angry', color: '#18181B', position: 'right' },
        bubble1: { text: `Prepare-se, ${customVillain}! Hora do ataque especial!`, style: 'shout', position: 'left' },
        bubble2: { text: `Quero ver você superar o meu escudo turbo!`, style: 'shout', position: 'right' },
        sfx: { text: 'CRASH!!', color: '#E63946', position: 'center' },
      });
      newPage.panels[1] = buildPanel({
        scene: baseScene,
        narration: 'UM GOLPE VELOZ VIRA O JOGO!',
        char1: { type: heroChar, mood: 'surprised', color: currentProject.cover.characterColor, position: 'center' },
        bubble1: { text: 'SUPER GOLPE RELÂMPAGO!!', style: 'shout', position: 'center' },
        sfx: { text: 'POW!!', color: '#F59E0B', position: 'right' },
      });
      newPage.panels[2] = buildPanel({
        scene: baseScene,
        narration: 'VITÓRIA ESPLÊNDIDA!',
        char1: { type: heroChar, mood: 'laugh', color: currentProject.cover.characterColor, position: 'center' },
        bubble1: { text: `Ufa! ${customVillain} não vai esquecer essa tão cedo!`, style: 'speech', position: 'center' },
        sfx: { text: 'YEAH!', color: '#16A34A', position: 'left' },
      });
    } else if (isTwist) {
      newPage.panels[0] = buildPanel({
        scene: 'neon',
        narration: 'ESPERA AÍ... UMA REVIRAVOLTA INESPERADA!',
        char1: { type: heroChar, mood: 'surprised', color: currentProject.cover.characterColor, position: 'left' },
        char2: { type: secondChar, mood: 'thinking', color: '#7C3AED', position: 'right' },
        bubble1: { text: `Não pode ser! ${customVillain} estava nos ajudando o tempo todo?!`, style: 'shout', position: 'left' },
        bubble2: { text: 'Hehehe... era um teste para ver se você estava pronto!', style: 'speech', position: 'right' },
        sfx: { text: 'TÃ-DÃ!!', color: '#EC4899', position: 'center' },
      });
      newPage.panels[1] = buildPanel({
        scene: baseScene,
        narration: 'ISSO MUDA COMPLETAMENTE O DESTINO DA HISTÓRIA...',
        char1: { type: heroChar, mood: 'thinking', color: currentProject.cover.characterColor, position: 'center' },
        bubble1: { text: 'Então existe um mistério ainda maior esperando por nós...', style: 'thought', position: 'center' },
        sfx: { text: 'PLIM!', color: '#2563EB', position: 'right' },
      });
      newPage.panels[2] = buildPanel({
        scene: 'action',
        narration: 'CONTINUA NA PRÓXIMA EDIÇÃO!',
        char1: { type: heroChar, mood: 'happy', color: currentProject.cover.characterColor, position: 'left' },
        char2: { type: secondChar, mood: 'laugh', color: '#7C3AED', position: 'right' },
        bubble1: { text: 'Fechado! Vamos unir forças na próxima missão!', style: 'speech', position: 'left' },
        sfx: { text: 'WOOW!', color: '#F59E0B', position: 'center' },
      });
    } else if (isFunnyEnd) {
      newPage.panels[0] = buildPanel({
        scene: baseScene,
        narration: 'NO FINAL DE TUDO, UMA GRANDE SURPRESA!',
        char1: { type: heroChar, mood: 'surprised', color: currentProject.cover.characterColor, position: 'left' },
        char2: { type: 'cat', mood: 'laugh', color: '#F59E0B', position: 'right' },
        bubble1: { text: 'O quê?! Tudo isso era uma festa surpresa com pizza?!', style: 'shout', position: 'left' },
        bubble2: { text: 'Miau! E tem bolo de chocolate na cozinha também!', style: 'speech', position: 'right' },
        sfx: { text: 'SURPRESA!', color: '#E63946', position: 'center' },
      });
      newPage.panels[1] = buildPanel({
        scene: 'action',
        narration: 'NINGUÉM CONSEGUIU SEGURAR O RISO!',
        char1: { type: heroChar, mood: 'laugh', color: currentProject.cover.characterColor, position: 'center' },
        bubble1: { text: 'Hahaha! Melhor final de gibi da história!', style: 'speech', position: 'center' },
        sfx: { text: 'HAHAHA!', color: '#16A34A', position: 'right' },
      });
      newPage.panels[2] = buildPanel({
        scene: baseScene,
        narration: 'FIM — OBRIGADO POR LER!',
        char1: { type: heroChar, mood: 'happy', color: currentProject.cover.characterColor, position: 'left' },
        char2: { type: 'cat', mood: 'happy', color: '#F59E0B', position: 'right' },
        bubble1: { text: 'Até a edição #02, pessoal!', style: 'speech', position: 'center' },
        sfx: { text: 'FIM!', color: '#2563EB', position: 'center' },
      });
    } else {
      newPage.panels[0] = buildPanel({
        scene: baseScene,
        narration: `CAPÍTULO EXTRA — ${currentProject.series.toUpperCase()} CONTINUA!`,
        char1: { type: heroChar, mood: 'happy', color: currentProject.cover.characterColor, position: 'left' },
        char2: { type: secondChar, mood: 'surprised', color: '#2563EB', position: 'right' },
        bubble1: { text: `Olha o que apareceu bem na nossa frente!`, style: 'speech', position: 'left' },
        bubble2: { text: 'Incrível! Vamos investigar agora mesmo!', style: 'speech', position: 'right' },
        sfx: { text: 'WHOOSH!', color: '#F59E0B', position: 'center' },
      });
      newPage.panels[1] = buildPanel({
        scene: 'action',
        narration: 'UMA NOVA PISTA BRILHA NO AR...',
        char1: { type: heroChar, mood: 'surprised', color: currentProject.cover.characterColor, position: 'center' },
        bubble1: { text: 'Isso só pode levar ao grande segredo!', style: 'shout', position: 'center' },
        sfx: { text: 'ZAP!', color: '#E63946', position: 'right' },
      });
      newPage.panels[2] = buildPanel({
        scene: baseScene,
        narration: 'PRONTOS PARA O PRÓXIMO DESAFIO!',
        char1: { type: heroChar, mood: 'laugh', color: currentProject.cover.characterColor, position: 'center' },
        bubble1: { text: 'Nenhuma aventura é grande demais pra nós!', style: 'speech', position: 'center' },
        sfx: { text: 'POW!', color: '#2563EB', position: 'left' },
      });
    }

    const nextPages = [...currentProject.pages, newPage];
    return {
      reply: `Adicionei a **Página ${nextPages.length}** continuando a história de **"${currentProject.series}"**! Clique em qualquer quadrinho para fazer ajustes finos ou peça outro capítulo.`,
      project: { ...currentProject, pages: nextPages, updatedAt: Date.now() },
      focusView: nextPages.length - 1,
      suggestions: ['Deixar esta página com 4 quadros', 'Deixar os diálogos mais engraçados', 'Publicar e ler'],
    };
  }

  // 6. Edit dialogue (bubble 1 or bubble 2) or narration directly
  const speech2Match = text.match(/(?:fala\s*(?:2|do\s*personagem\s*2)|bal[aã]o\s*2)\s*(?:para|pra)?\s*:?\s*["“]?([^"”\n]+)["”]?/i);
  if (speech2Match && speech2Match[1] && /(?:para|pra|:)/i.test(text)) {
    const newSpeech = speech2Match[1].replace(/^[:\s]+/, '').trim();
    const nextPages = currentProject.pages.map((pg, pi) =>
      pi !== activePageIdx
        ? pg
        : {
            ...pg,
            panels: pg.panels.map((pnl, idx) =>
              idx === selectedPanelIdx
                ? { ...pnl, bubble2: { ...pnl.bubble2, text: newSpeech } }
                : pnl
            ),
          }
    );
    return {
      reply: `Atualizei a **fala do Personagem 2** no Quadro ${selectedPanelIdx + 1} para: *"${newSpeech}"*!`,
      project: { ...currentProject, pages: nextPages, updatedAt: Date.now() },
      focusView: activePageIdx,
      suggestions: ['Desfazer', 'Adicionar mais 1 página', 'Publicar e ler'],
    };
  }

  const speechMatch = text.match(/(?:fala|diz|bal[aã]o|texto)\s*(?:desse quadro|do quadro \d+)?\s*(?:para|pra)?\s*:?\s*["“]?([^"”\n]+)["”]?/i);
  if (speechMatch && speechMatch[1] && /(?:para|pra|:)/i.test(text)) {
    const newSpeech = speechMatch[1].replace(/^[:\s]+/, '').trim();
    const panelNumMatch = text.match(/quadro\s*(\d+)/i);
    const targetPanelIdx = panelNumMatch
      ? Math.max(0, Math.min((currentProject.pages[activePageIdx]?.panels.length ?? 1) - 1, Number(panelNumMatch[1]) - 1))
      : selectedPanelIdx;
    const style: BubbleStyle | undefined = /grit/.test(n) ? 'shout' : /pens/.test(n) ? 'thought' : undefined;

    const nextPages = currentProject.pages.map((pg, pi) =>
      pi !== activePageIdx
        ? pg
        : {
            ...pg,
            panels: pg.panels.map((pnl, idx) =>
              idx === targetPanelIdx
                ? { ...pnl, bubble1: { ...pnl.bubble1, text: newSpeech, style: style ?? pnl.bubble1.style } }
                : pnl
            ),
          }
    );
    return {
      reply: `Atualizei a fala do **Quadro ${targetPanelIdx + 1}** (Página ${activePageIdx + 1}) para: *"${newSpeech}"*!`,
      project: { ...currentProject, pages: nextPages, updatedAt: Date.now() },
      focusView: activePageIdx,
      suggestions: ['Colocar onomatopeia BOOM!', 'Deixar expressão rindo', 'Publicar e ler'],
    };
  }

  const narMatch = text.match(/(?:narra[cç][aã]o|legenda)\s*(?:desse quadro)?\s*(?:para|pra)?\s*:?\s*["“]?([^"”\n]+)["”]?/i);
  if (narMatch && narMatch[1] && /(?:para|pra|:)/i.test(text)) {
    const newNar = narMatch[1].replace(/^[:\s]+/, '').trim();
    const nextPages = currentProject.pages.map((pg, pi) =>
      pi !== activePageIdx
        ? pg
        : {
            ...pg,
            panels: pg.panels.map((pnl, idx) =>
              idx === selectedPanelIdx ? { ...pnl, narration: newNar } : pnl
            ),
          }
    );
    return {
      reply: `Legenda do **Quadro ${selectedPanelIdx + 1}** atualizada para *"${newNar}"*!`,
      project: { ...currentProject, pages: nextPages, updatedAt: Date.now() },
      focusView: activePageIdx,
      suggestions: ['Desfazer', 'Adicionar mais 1 página', 'Publicar e ler'],
    };
  }

  // 7. Compound Edit Engine — handles multiple edits in ONE sentence!
  // Example: "muda a capa para azul, coloca um astronauta e muda o título para Viagem à Lua"
  if (hasGeneratedOnce) {
    let working = { ...currentProject, cover: { ...currentProject.cover } };
    const changes: string[] = [];
    let focus: 'cover' | number | undefined;

    // Title
    const titleMatch = text.match(/(?:t[ií]tulo|nome do gibi|s[eé]rie)\s*(?:para|pra|de)?\s*:?\s*["“]?([^"”\n,]+)["”]?/i);
    if (titleMatch && titleMatch[1] && !/autor|meu nome/i.test(n) && /(muda|troca|altera|chama|coloca)/.test(n)) {
      const newTitle = titleMatch[1].replace(/^[:\s]+/, '').trim();
      working.series = newTitle;
      changes.push(`título alterado para **"${newTitle}"**`);
      focus = 'cover';
    }

    // Author
    const authorMatch = text.match(/(?:meu nome [eé]|autor[:\s]+|criador[:\s]+)\s*([A-ZÀ-Úa-zà-ú0-9\s]{2,28})/i);
    if (authorMatch && authorMatch[1]) {
      const author = authorMatch[1].trim();
      working.author = author;
      changes.push(`autor definido como **"${author}"**`);
      focus = 'cover';
    }

    // Manga style
    if (/(manga|direita para esquerda|estilo japones)/.test(n) && /(transforma|muda|deixa|estilo|modo)/.test(n)) {
      working.genre = 'Mangá';
      working.direction = 'rtl';
      working.cover.primaryColor = '#E11D48';
      working.cover.secondaryColor = '#F8FAFC';
      working.cover.priceTag = 'MANGÁ #01';
      changes.push('convertido para **estilo Mangá (D→E)**');
      focus = 'cover';
    }

    // Funnier dialogues
    if (/(mais engracad|mais divertid|piada|comedia|mais humor)/.test(n)) {
      const funnyLines = [
        'Espera... eu esqueci minha capa no varal!',
        'Calma! Primeiro vamos comer uma coxinha!',
        'Se isso der errado, a culpa é do gato!',
        'Meu superpoder hoje é dormir depois do almoço!',
        'Hahaha! Isso virou uma bagunça épica!',
        'Alguém anotou a placa daquele meteoro?!',
      ];
      let counter = 0;
      working.genre = 'Humor';
      working.pages = working.pages.map((pg) => ({
        ...pg,
        panels: pg.panels.map((pnl) => ({
          ...pnl,
          char1: { ...pnl.char1, mood: 'laugh' as CharacterMood },
          bubble1: { ...pnl.bubble1, text: funnyLines[counter++ % funnyLines.length] },
          sfx: { ...pnl.sfx, text: counter % 2 === 0 ? 'HAHAHA!' : 'OPA!' },
        })),
      }));
      changes.push('diálogos reescritos em tom **mais engraçado**');
      focus = activePageIdx;
    }

    // Cover color
    const col = detectColor(text);
    if (col && /(capa|cor|pinta|muda|troca|deixa)/.test(n)) {
      working.cover.primaryColor = col;
      changes.push('cor da capa atualizada');
      focus = focus ?? 'cover';
    }

    // SFX
    const sfxMatch = text.match(/(?:onomatopeia|efeito|som)\s*(?:de|:)?\s*([A-ZÀ-Úa-zà-ú0-9!?-]{2,14})/i);
    if (sfxMatch && sfxMatch[1]) {
      const word = sfxMatch[1].toUpperCase();
      working.pages = working.pages.map((pg, pi) =>
        pi !== activePageIdx
          ? pg
          : {
              ...pg,
              panels: pg.panels.map((pnl, idx) =>
                idx === selectedPanelIdx ? { ...pnl, sfx: { ...pnl.sfx, text: word } } : pnl
              ),
            }
      );
      changes.push(`onomatopeia **${word}** adicionada no Quadro ${selectedPanelIdx + 1}`);
      focus = activePageIdx;
    }

    // Character / Scene / Mood swap (targeted or global)
    const isEditIntent = /(muda|troca|coloca|bota|altera|deixa|poe|põe|substitui|adiciona)/.test(n);
    if (isEditIntent) {
      const newChars = detectCharacters(text);
      const newScene = detectScene(text);
      const newMood = detectMood(text);
      const applyAll = /(todos|todas|gibi inteiro|capa|heroi principal|protagonista)/.test(n);

      if (newChars.length > 0 || newScene || newMood) {
        working.pages = working.pages.map((pg, pi) => {
          if (!applyAll && pi !== activePageIdx) return pg;
          return {
            ...pg,
            panels: pg.panels.map((pnl, idx) => {
              if (!applyAll && idx !== selectedPanelIdx) return pnl;
              return {
                ...pnl,
                scene: newScene ?? pnl.scene,
                char1: {
                  ...pnl.char1,
                  type: newChars[0] ?? pnl.char1.type,
                  mood: newMood ?? pnl.char1.mood,
                },
                char2: newChars[1] ? { ...pnl.char2, type: newChars[1] } : pnl.char2,
              };
            }),
          };
        });

        if (applyAll || /(capa|heroi|protagonista)/.test(n)) {
          working.cover.scene = newScene ?? working.cover.scene;
          working.cover.character = newChars[0] ?? working.cover.character;
        }
        changes.push(
          applyAll
            ? 'personagem/cenário atualizado no gibi inteiro'
            : `Quadro ${selectedPanelIdx + 1} atualizado`
        );
        focus = focus ?? activePageIdx;
      }
    }

    if (changes.length > 0) {
      working.updatedAt = Date.now();
      return {
        reply: `Feito! Apliquei: ${changes.join('; ')}. Quer ajustar mais alguma coisa?`,
        project: working,
        focusView: focus,
        suggestions: [
          'Desfazer',
          'Adicionar mais 1 página com reviravolta',
          'Me dá ideias de vilão',
          'Publicar e ler',
        ],
      };
    }
  }

  // 8. Navigation shortcuts
  if (/^(ver capa|mostra a capa)/.test(n)) {
    return {
      reply: `Mostrando a capa de **"${currentProject.series}"**! Quer mudar a cor, o título ou o personagem?`,
      project: currentProject,
      focusView: 'cover',
      suggestions: ['Mudar a cor da capa para azul', 'Me dá ideias de título', 'Ver página 1'],
    };
  }
  const pageNav = n.match(/^(?:ver|ir para|mostra)\s*p[aá]gina\s*(\d+)/);
  if (pageNav) {
    const idx = Math.max(0, Math.min(currentProject.pages.length - 1, Number(pageNav[1]) - 1));
    return {
      reply: `Mostrando a **Página ${idx + 1}**! Clique em qualquer quadro para editar ou me diga o que mudar.`,
      project: currentProject,
      focusView: idx,
      suggestions: ['Deixar esta página com 4 quadros', 'Adicionar mais 1 página', 'Publicar e ler'],
    };
  }

  // 9. Default: Build a brand-new bespoke story tailored to the user's prompt!
  const generated = generateStoryFromIdea(text, currentProject.author);
  return {
    reply:
      `História criada! Montei **"${generated.series} — ${generated.subtitle}"** (${generated.genre}) com **capa personalizada + 2 páginas (6 quadrinhos)** usando os personagens e o tema da sua ideia!\n\n` +
      `Você pode pedir várias mudanças de uma vez (ex: *"muda a capa para roxo, troca o título e adiciona uma batalha"*), clicar em um quadro específico, ou pedir **"Me dá ideias de vilão"** para expandirmos juntos.`,
    project: generated,
    focusView: 0,
    suggestions: [
      'Adicionar mais 1 página com reviravolta',
      'Adicionar uma cena de batalha épica',
      'Me dá ideias de vilão',
      'Deixar os diálogos mais engraçados',
      'Publicar e ler',
    ],
  };
}
