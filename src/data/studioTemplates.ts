import {
  PanelLayoutType,
  ScenePreset,
  ScriptScene,
  StudioPage,
  StudioPanel,
  StudioProject,
} from '../types';
import { getLayoutRects } from '../utils/studioRenderer';

export function createEmptyPanel(scene: ScenePreset = 'park'): StudioPanel {
  return {
    id: `pnl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    scene,
    customBgColor: '#FFFFFF',
    narration: '',
    char1: { type: 'none', mood: 'happy', color: '#E63946', position: 'left' },
    char2: { type: 'none', mood: 'happy', color: '#2563EB', position: 'right' },
    bubble1: { text: '', style: 'speech', position: 'left' },
    bubble2: { text: '', style: 'speech', position: 'right' },
    sfx: { text: '', color: '#F59E0B', position: 'center' },
    strokes: [],
  };
}

export function createEmptyPage(layout: PanelLayoutType = 'classic-3'): StudioPage {
  const count = getLayoutRects(layout).length;
  return {
    id: `pg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    layout,
    paperColor: '#FFFDF7',
    panels: Array.from({ length: count }, () => createEmptyPanel('park')),
  };
}

export function resizePagePanels(page: StudioPage, newLayout: PanelLayoutType): StudioPage {
  const needed = getLayoutRects(newLayout).length;
  const nextPanels = [...page.panels];
  while (nextPanels.length < needed) {
    nextPanels.push(createEmptyPanel('park'));
  }
  return {
    ...page,
    layout: newLayout,
    panels: nextPanels.slice(0, needed),
  };
}

export function generatePagesFromScript(project: StudioProject): StudioPage[] {
  const scenes = project.scriptScenes.filter(
    (s) => s.narration.trim() || s.dialogue1.trim() || s.dialogue2.trim() || s.heading.trim()
  );
  if (scenes.length === 0) {
    return [createEmptyPage('classic-3')];
  }

  const pages: StudioPage[] = [];
  for (let i = 0; i < scenes.length; i += 3) {
    const chunk = scenes.slice(i, i + 3);
    const layout: PanelLayoutType =
      chunk.length === 1 ? 'splash-1' : chunk.length === 2 ? 'rows-2' : 'classic-3';

    const panels: StudioPanel[] = chunk.map((sc) => ({
      id: `pnl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scene: sc.scene || 'park',
      customBgColor: '#FFFFFF',
      narration: sc.narration || sc.heading,
      char1: {
        type: project.cover.character !== 'none' ? project.cover.character : 'boy',
        mood: 'happy',
        color: project.cover.characterColor || '#E63946',
        position: sc.dialogue2.trim() ? 'left' : 'center',
      },
      char2: {
        type: sc.dialogue2.trim() ? 'girl' : 'none',
        mood: 'surprised',
        color: '#2563EB',
        position: 'right',
      },
      bubble1: {
        text: sc.dialogue1,
        style: sc.dialogue1.includes('!') ? 'shout' : 'speech',
        position: sc.dialogue2.trim() ? 'left' : 'center',
      },
      bubble2: {
        text: sc.dialogue2,
        style: 'speech',
        position: 'right',
      },
      sfx: {
        text: sc.sfx,
        color: '#F59E0B',
        position: 'center',
      },
      strokes: [],
    }));

    pages.push({
      id: `pg-${Date.now()}-${i}`,
      layout,
      paperColor: '#FFFDF7',
      panels,
    });
  }

  return pages;
}

export function createStarterProject(): StudioProject {
  const scriptScenes: ScriptScene[] = [
    {
      id: 'sc-1',
      heading: 'Cena 1 — O Começo da Aventura',
      narration: 'NUMA MANHÃ ENSOLARADA NO BAIRRO...',
      dialogue1: 'Ei! Olha o mapa secreto que eu achei no parque!',
      dialogue2: 'Uau! Será que leva a um tesouro de verdade?',
      scene: 'park',
      sfx: 'OPA!',
    },
    {
      id: 'sc-2',
      heading: 'Cena 2 — A Pista Misteriosa',
      narration: 'ELES SEGUEM AS SETAS ATÉ A FLORESTA...',
      dialogue1: 'Escutou esse barulho atrás da árvore?!',
      dialogue2: '',
      scene: 'forest',
      sfx: 'CRAC!',
    },
    {
      id: 'sc-3',
      heading: 'Cena 3 — A Grande Descoberta',
      narration: 'UM NOVO AMIGO APARECE DE SURPRESA!',
      dialogue1: 'Era um gatinho guardando uma caixa de gibis raros!',
      dialogue2: 'O melhor tesouro de todos!!',
      scene: 'action',
      sfx: 'MIAU!!',
    },
  ];

  const base: StudioProject = {
    id: `proj-${Date.now()}`,
    series: 'Minha Primeira HQ',
    subtitle: 'O Mapa Secreto do Parque',
    issueNumber: '01',
    author: 'Meu Nome',
    publisher: 'Estúdio Gibiteca',
    genre: 'Aventura',
    synopsis: 'Dois amigos encontram um mapa misterioso no parque e partem em uma aventura inesquecível.',
    direction: 'ltr',
    cover: {
      primaryColor: '#E63946',
      secondaryColor: '#FACC15',
      scene: 'park',
      character: 'hero',
      characterColor: '#2563EB',
      priceTag: 'R$ 9,90',
    },
    storyPitch: 'Uma história divertida sobre amizade, curiosidade e um tesouro inesperado.',
    scriptScenes,
    pages: [],
    updatedAt: Date.now(),
  };

  base.pages = generatePagesFromScript(base);
  return base;
}

export const STORY_TEMPLATES: {
  id: string;
  name: string;
  description: string;
  build: () => StudioProject;
}[] = [
  {
    id: 'tpl-aventura',
    name: 'Aventura no Parque',
    description: 'Clássico infantil cheio de pistas e bom humor',
    build: createStarterProject,
  },
  {
    id: 'tpl-espaco',
    name: 'Missão Espacial',
    description: 'Astronauta e robô enfrentando um cometa',
    build: () => {
      const proj: StudioProject = {
        id: `proj-${Date.now()}`,
        series: 'Patrulha Estelar',
        subtitle: 'Resgate em Saturno',
        issueNumber: '01',
        author: 'Meu Nome',
        publisher: 'Cosmo Estúdio',
        genre: 'Ficção Científica',
        synopsis: 'Um astronauta e seu robô de bordo precisam desviar de uma chuva de meteoros.',
        direction: 'ltr',
        cover: {
          primaryColor: '#1D4ED8',
          secondaryColor: '#38BDF8',
          scene: 'space',
          character: 'astronaut',
          characterColor: '#E63946',
          priceTag: 'ED. #01',
        },
        storyPitch: 'Ação espacial com humor e trabalho em equipe.',
        scriptScenes: [
          {
            id: 'sp-1',
            heading: 'Alerta na Nave',
            narration: 'ANO 2099 — ÓRBITA DE SATURNO.',
            dialogue1: 'Bip-07! Os sensores detectaram um cometa!',
            dialogue2: 'Calculando rota de fuga... 99% de chance de emoção!',
            scene: 'space',
            sfx: 'VRRUM!',
          },
          {
            id: 'sp-2',
            heading: 'A Manobra',
            narration: 'COM TURBINAS NO MÁXIMO...',
            dialogue1: 'Segura firme! Vamos dar a volta nos anéis!',
            dialogue2: '',
            scene: 'action',
            sfx: 'ZAP!!',
          },
          {
            id: 'sp-3',
            heading: 'Missão Cumprida',
            narration: 'DE VOLTA À BASE COM SEGURANÇA!',
            dialogue1: 'Conseguimos! Qual é o próximo planeta?',
            dialogue2: 'Antes de tudo: pausa pro lanche espacial!',
            scene: 'space',
            sfx: 'YEAH!',
          },
        ],
        pages: [],
        updatedAt: Date.now(),
      };
      proj.pages = generatePagesFromScript(proj);
      proj.pages[0].panels[0].char2.type = 'robot';
      proj.pages[0].panels[2].char2.type = 'robot';
      return proj;
    },
  },
  {
    id: 'tpl-noir',
    name: 'Mistério Neon',
    description: 'Detetive investigando um enigma na cidade à noite',
    build: () => {
      const proj: StudioProject = {
        id: `proj-${Date.now()}`,
        series: 'Detetive Sombra',
        subtitle: 'O Enigma da Meia-Noite',
        issueNumber: '01',
        author: 'Meu Nome',
        publisher: 'Noir Press',
        genre: 'Mistério',
        synopsis: 'Na chuva neon da cidade, um detetive descobre quem trocou o relógio da praça.',
        direction: 'ltr',
        cover: {
          primaryColor: '#18181B',
          secondaryColor: '#F43F5E',
          scene: 'neon',
          character: 'detective',
          characterColor: '#334155',
          priceTag: 'ESPECIAL',
        },
        storyPitch: 'Suspense divertido estilo HQ policial.',
        scriptScenes: [
          {
            id: 'nr-1',
            heading: 'A Pista na Chuva',
            narration: '23H50 — AVENIDA CENTRAL.',
            dialogue1: 'Alguém deixou este bilhete misterioso sob a placa...',
            dialogue2: '',
            scene: 'neon',
            sfx: 'PLIM!',
          },
          {
            id: 'nr-2',
            heading: 'Encontro no Telhado',
            narration: 'NO TOPO DO PRÉDIO MAIS ALTO...',
            dialogue1: 'Parado aí! Quem é você?!',
            dialogue2: 'Apenas um ninja entregando um convite!',
            scene: 'city',
            sfx: 'WHOOSH!',
          },
          {
            id: 'nr-3',
            heading: 'Caso Encerrado',
            narration: 'E O MISTÉRIO ERA UMA FESTA SURPRESA!',
            dialogue1: 'Hahaha! Essa eu não esperava!',
            dialogue2: '',
            scene: 'action',
            sfx: 'HAHA!',
          },
        ],
        pages: [],
        updatedAt: Date.now(),
      };
      proj.pages = generatePagesFromScript(proj);
      proj.pages[0].panels[1].char2.type = 'ninja';
      return proj;
    },
  },
];
