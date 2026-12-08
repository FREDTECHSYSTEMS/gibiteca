export type ReadingStatus = 'unread' | 'reading' | 'completed';

export type ReadingMode = 'single' | 'double' | 'vertical';

export type ReadingDirection = 'ltr' | 'rtl';

export type ZoomMode = 'fit-height' | 'fit-width' | 'custom';

export type SortOption = 'recent' | 'title' | 'year' | 'rating' | 'progress';

export type ViewMode = 'grid' | 'list';

export type ThemeMode = 'light' | 'dark';

export interface Bookmark {
  page: number; // 0-based page index
  note: string;
  createdAt: number;
}

export interface Comic {
  id: string;
  title: string;
  subtitle?: string;
  series: string;
  issueNumber: string;
  author: string;
  publisher: string;
  year: number;
  genre: string;
  language?: string;
  tags: string[];
  synopsis: string;
  coverUrl: string;
  pages: string[]; // full-resolution page URLs or data URLs (populated on-demand for archive comics)
  thumbPages?: string[]; // fast thumbnail URLs for filmstrip scrubber
  pageCount: number;
  currentPage: number; // 0-based
  status: ReadingStatus;
  favorite: boolean;
  rating: number; // 0 to 5
  direction: ReadingDirection;
  bookmarks: Bookmark[];
  notes: string;
  collectionIds: string[];
  addedAt: number;
  lastReadAt: number | null;
  sourceType: 'archive' | 'cbz' | 'images' | 'created';
  archiveId?: string; // Internet Archive identifier for IIIF real comic streaming
  studioProject?: StudioProject; // Editable comic studio source project
  accentColor?: string;
}

export interface Collection {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface FilterState {
  search: string;
  section: 'all' | 'continue' | 'favorites' | 'completed' | 'unread' | 'collection' | 'explore' | 'studio';
  collectionId: string | null;
  genre: string;
  sortBy: SortOption;
}

// ==========================================
// COMIC STUDIO (CRIADOR DE HISTÓRIAS E GIBIS)
// ==========================================

export type PanelLayoutType =
  | 'splash-1'
  | 'rows-2'
  | 'classic-3'
  | 'strips-3'
  | 'grid-4'
  | 'story-4';

export type ScenePreset =
  | 'park'
  | 'city'
  | 'space'
  | 'school'
  | 'forest'
  | 'neon'
  | 'beach'
  | 'action'
  | 'room'
  | 'blank';

export type CharacterType =
  | 'none'
  | 'boy'
  | 'girl'
  | 'hero'
  | 'robot'
  | 'detective'
  | 'ninja'
  | 'astronaut'
  | 'cat';

export type CharacterMood = 'happy' | 'surprised' | 'angry' | 'thinking' | 'laugh';

export type BubbleStyle = 'speech' | 'thought' | 'shout';

export type HorizontalPos = 'left' | 'center' | 'right';

export type StudioProp =
  | 'none'
  | 'pizza'
  | 'cake'
  | 'trophy'
  | 'treasure'
  | 'book'
  | 'crystal'
  | 'magnifier'
  | 'rocket'
  | 'icecream'
  | 'lightning'
  | 'heart';

export interface StudioCharacter {
  type: CharacterType;
  mood: CharacterMood;
  color: string;
  position: HorizontalPos;
}

export interface StudioBubble {
  text: string;
  style: BubbleStyle;
  position: HorizontalPos;
}

export interface StudioSfx {
  text: string;
  color: string;
  position: HorizontalPos;
}

export interface DrawStroke {
  color: string;
  size: number;
  points: { x: number; y: number }[]; // normalized 0..1 inside the panel
}

export type PanelShotType = 'wide' | 'medium' | 'closeup' | 'dramatic';

export type PanelEffectType = 'none' | 'speedlines' | 'sparkle' | 'impact' | 'rain' | 'night';

export interface StudioPanel {
  id: string;
  scene: ScenePreset;
  customBgColor: string;
  customImageUrl?: string;
  prop?: StudioProp;
  shot?: PanelShotType;
  effect?: PanelEffectType;
  narration: string;
  char1: StudioCharacter;
  char2: StudioCharacter;
  bubble1: StudioBubble;
  bubble2: StudioBubble;
  sfx: StudioSfx;
  strokes: DrawStroke[];
}

export interface StudioPage {
  id: string;
  layout: PanelLayoutType;
  paperColor: string;
  panels: StudioPanel[];
}

export interface ScriptScene {
  id: string;
  heading: string;
  narration: string;
  dialogue1: string;
  dialogue2: string;
  scene: ScenePreset;
  sfx: string;
}

export interface StudioProject {
  id: string;
  comicId?: string; // if editing an already published comic
  series: string;
  subtitle: string;
  issueNumber: string;
  author: string;
  publisher: string;
  genre: string;
  synopsis: string;
  direction: ReadingDirection;
  cover: {
    primaryColor: string;
    secondaryColor: string;
    scene: ScenePreset;
    character: CharacterType;
    characterColor: string;
    priceTag: string;
    customImageUrl?: string;
  };
  storyPitch: string;
  scriptScenes: ScriptScene[];
  pages: StudioPage[];
  updatedAt: number;
}

export interface ArchiveSearchResult {
  identifier: string;
  title: string;
  creator: string;
  year: number;
  imagecount: number;
  language: string;
  coverUrl: string;
}
