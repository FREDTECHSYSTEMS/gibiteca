import JSZip from 'jszip';
import {
  BubbleStyle,
  CharacterMood,
  CharacterType,
  DrawStroke,
  HorizontalPos,
  PanelEffectType,
  PanelLayoutType,
  PanelShotType,
  ScenePreset,
  StudioBubble,
  StudioCharacter,
  StudioPage,
  StudioPanel,
  StudioProject,
  StudioProp,
} from '../types';

export interface PanelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const PAGE_W = 800;
export const PAGE_H = 1120;

export function getLayoutRects(layout: PanelLayoutType): PanelRect[] {
  const m = 34; // outer margin
  const top = 58;
  const g = 18; // gutter
  const fullW = PAGE_W - m * 2; // 732
  const halfW = (fullW - g) / 2; // 357
  const usableH = PAGE_H - top - 64; // 998

  switch (layout) {
    case 'splash-1':
      return [{ x: m, y: top, w: fullW, h: usableH }];

    case 'rows-2': {
      const rowH = (usableH - g) / 2;
      return [
        { x: m, y: top, w: fullW, h: rowH },
        { x: m, y: top + rowH + g, w: fullW, h: rowH },
      ];
    }

    case 'classic-3': {
      const topH = Math.round(usableH * 0.44);
      const botH = usableH - topH - g;
      return [
        { x: m, y: top, w: fullW, h: topH },
        { x: m, y: top + topH + g, w: halfW, h: botH },
        { x: m + halfW + g, y: top + topH + g, w: halfW, h: botH },
      ];
    }

    case 'strips-3': {
      const rowH = (usableH - g * 2) / 3;
      return [
        { x: m, y: top, w: fullW, h: rowH },
        { x: m, y: top + rowH + g, w: fullW, h: rowH },
        { x: m, y: top + (rowH + g) * 2, w: fullW, h: rowH },
      ];
    }

    case 'grid-4': {
      const rowH = (usableH - g) / 2;
      return [
        { x: m, y: top, w: halfW, h: rowH },
        { x: m + halfW + g, y: top, w: halfW, h: rowH },
        { x: m, y: top + rowH + g, w: halfW, h: rowH },
        { x: m + halfW + g, y: top + rowH + g, w: halfW, h: rowH },
      ];
    }

    case 'story-4':
    default: {
      const h1 = 300;
      const h2 = 340;
      const h3 = usableH - h1 - h2 - g * 2;
      return [
        { x: m, y: top, w: fullW, h: h1 },
        { x: m, y: top + h1 + g, w: halfW, h: h2 },
        { x: m + halfW + g, y: top + h1 + g, w: halfW, h: h2 },
        { x: m, y: top + h1 + h2 + g * 2, w: fullW, h: h3 },
      ];
    }
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

function wrapText(text: string, maxChars: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      if ((current + ' ' + words[i]).length <= maxChars) {
        current += ' ' + words[i];
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines.slice(0, 5);
}

function renderSceneSvg(scene: ScenePreset, w: number, h: number, customBg: string): string {
  const uid = `${scene}-${w}-${h}`;
  switch (scene) {
    case 'park':
      return `
        <defs>
          <linearGradient id="sky-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38BDF8"/>
            <stop offset="65%" stop-color="#BAE6FD"/>
            <stop offset="100%" stop-color="#FEF9C3"/>
          </linearGradient>
          <linearGradient id="grass-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#4ADE80"/>
            <stop offset="100%" stop-color="#15803D"/>
          </linearGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#sky-${uid})"/>
        <circle cx="${Math.round(w * 0.84)}" cy="${Math.round(h * 0.2)}" r="${Math.round(Math.min(w, h) * 0.14)}" fill="#FDE047" fill-opacity="0.35"/>
        <circle cx="${Math.round(w * 0.84)}" cy="${Math.round(h * 0.2)}" r="${Math.round(Math.min(w, h) * 0.1)}" fill="#FDE047" stroke="#18181B" stroke-width="3.5"/>
        <g fill="#FFFFFF" fill-opacity="0.92" stroke="#18181B" stroke-width="2.5">
          <ellipse cx="${Math.round(w * 0.22)}" cy="${Math.round(h * 0.19)}" rx="48" ry="18"/>
          <ellipse cx="${Math.round(w * 0.26)}" cy="${Math.round(h * 0.16)}" rx="28" ry="14" stroke="none"/>
          <ellipse cx="${Math.round(w * 0.56)}" cy="${Math.round(h * 0.25)}" rx="38" ry="14"/>
        </g>
        <path d="M0,${Math.round(h * 0.64)} Q${Math.round(w * 0.35)},${Math.round(h * 0.54)} ${Math.round(w * 0.72)},${Math.round(h * 0.65)} T${w},${Math.round(h * 0.6)} L${w},${h} L0,${h} Z" fill="url(#grass-${uid})" stroke="#18181B" stroke-width="3.5"/>
      `;

    case 'city':
      return `
        <defs>
          <linearGradient id="citysky-${uid}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#60A5FA"/>
            <stop offset="100%" stop-color="#DBEAFE"/>
          </linearGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#citysky-${uid})"/>
        <g fill="#475569" stroke="#18181B" stroke-width="3">
          <rect x="${Math.round(w * 0.04)}" y="${Math.round(h * 0.34)}" width="${Math.round(w * 0.16)}" height="${h}"/>
          <rect x="${Math.round(w * 0.22)}" y="${Math.round(h * 0.2)}" width="${Math.round(w * 0.19)}" height="${h}" fill="#64748B"/>
          <rect x="${Math.round(w * 0.58)}" y="${Math.round(h * 0.24)}" width="${Math.round(w * 0.18)}" height="${h}" fill="#64748B"/>
          <rect x="${Math.round(w * 0.78)}" y="${Math.round(h * 0.36)}" width="${Math.round(w * 0.2)}" height="${h}"/>
        </g>
        <g fill="#FEF08A" fill-opacity="0.9">
          <rect x="${Math.round(w * 0.25)}" y="${Math.round(h * 0.28)}" width="14" height="18" rx="2"/>
          <rect x="${Math.round(w * 0.32)}" y="${Math.round(h * 0.28)}" width="14" height="18" rx="2"/>
          <rect x="${Math.round(w * 0.25)}" y="${Math.round(h * 0.4)}" width="14" height="18" rx="2"/>
          <rect x="${Math.round(w * 0.62)}" y="${Math.round(h * 0.32)}" width="14" height="18" rx="2"/>
          <rect x="${Math.round(w * 0.69)}" y="${Math.round(h * 0.32)}" width="14" height="18" rx="2"/>
        </g>
        <rect x="0" y="${Math.round(h * 0.76)}" width="${w}" height="${Math.round(h * 0.24)}" fill="#94A3B8" stroke="#18181B" stroke-width="4"/>
        <line x1="0" y1="${Math.round(h * 0.86)}" x2="${w}" y2="${Math.round(h * 0.86)}" stroke="#F8FAFC" stroke-width="3" stroke-dasharray="22 18"/>
      `;

    case 'space':
      return `
        <defs>
          <radialGradient id="sp-${uid}" cx="35%" cy="30%" r="80%">
            <stop offset="0%" stop-color="#312E81"/>
            <stop offset="60%" stop-color="#0F172A"/>
            <stop offset="100%" stop-color="#020617"/>
          </radialGradient>
        </defs>
        <rect width="${w}" height="${h}" fill="url(#sp-${uid})"/>
        <g fill="#FEF08A">
          <circle cx="${Math.round(w * 0.12)}" cy="${Math.round(h * 0.18)}" r="3"/>
          <circle cx="${Math.round(w * 0.28)}" cy="${Math.round(h * 0.12)}" r="4"/>
          <circle cx="${Math.round(w * 0.45)}" cy="${Math.round(h * 0.28)}" r="2.5"/>
          <circle cx="${Math.round(w * 0.72)}" cy="${Math.round(h * 0.15)}" r="3.5"/>
          <circle cx="${Math.round(w * 0.9)}" cy="${Math.round(h * 0.42)}" r="3"/>
          <circle cx="${Math.round(w * 0.18)}" cy="${Math.round(h * 0.78)}" r="3"/>
        </g>
        <g transform="translate(${Math.round(w * 0.78)},${Math.round(h * 0.34)})">
          <ellipse cx="0" cy="0" rx="88" ry="20" transform="rotate(-18)" fill="none" stroke="#FACC15" stroke-width="8"/>
          <circle cx="0" cy="0" r="46" fill="#EA580C" stroke="#18181B" stroke-width="4"/>
          <circle cx="-14" cy="-14" r="16" fill="#FDBA74" fill-opacity="0.35"/>
        </g>
        <circle cx="${Math.round(w * 0.16)}" cy="${Math.round(h * 0.56)}" r="24" fill="#38BDF8" stroke="#18181B" stroke-width="3"/>
      `;

    case 'school':
      return `
        <rect width="${w}" height="${h}" fill="#FEF3C7"/>
        <rect x="${Math.round(w * 0.14)}" y="${Math.round(h * 0.14)}" width="${Math.round(w * 0.72)}" height="${Math.round(h * 0.46)}" rx="6" fill="#14532D" stroke="#78350F" stroke-width="8"/>
        <line x1="${Math.round(w * 0.22)}" y1="${Math.round(h * 0.32)}" x2="${Math.round(w * 0.54)}" y2="${Math.round(h * 0.32)}" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="4" stroke-linecap="round"/>
        <line x1="${Math.round(w * 0.22)}" y1="${Math.round(h * 0.44)}" x2="${Math.round(w * 0.44)}" y2="${Math.round(h * 0.44)}" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="4" stroke-linecap="round"/>
        <rect x="0" y="${Math.round(h * 0.74)}" width="${w}" height="${Math.round(h * 0.26)}" fill="#D97706" stroke="#18181B" stroke-width="4"/>
      `;

    case 'forest':
      return `
        <rect width="${w}" height="${h}" fill="#A7F3D0"/>
        <g stroke="#18181B" stroke-width="4">
          <rect x="${Math.round(w * 0.1)}" y="${Math.round(h * 0.42)}" width="24" height="${Math.round(h * 0.4)}" fill="#78350F"/>
          <circle cx="${Math.round(w * 0.1) + 12}" cy="${Math.round(h * 0.35)}" r="54" fill="#15803D"/>
          <rect x="${Math.round(w * 0.82)}" y="${Math.round(h * 0.38)}" width="28" height="${Math.round(h * 0.45)}" fill="#78350F"/>
          <circle cx="${Math.round(w * 0.82) + 14}" cy="${Math.round(h * 0.3)}" r="62" fill="#166534"/>
        </g>
        <rect x="0" y="${Math.round(h * 0.74)}" width="${w}" height="${Math.round(h * 0.26)}" fill="#22C55E" stroke="#18181B" stroke-width="4"/>
      `;

    case 'neon':
      return `
        <rect width="${w}" height="${h}" fill="#09090B"/>
        <circle cx="${Math.round(w * 0.5)}" cy="${Math.round(h * 0.42)}" r="${Math.round(Math.min(w, h) * 0.26)}" fill="#F43F5E" opacity="0.8"/>
        <rect x="${Math.round(w * 0.05)}" y="${Math.round(h * 0.34)}" width="${Math.round(w * 0.18)}" height="${h}" fill="#18181B" stroke="#38BDF8" stroke-width="2.5"/>
        <rect x="${Math.round(w * 0.76)}" y="${Math.round(h * 0.28)}" width="${Math.round(w * 0.2)}" height="${h}" fill="#18181B" stroke="#EC4899" stroke-width="2.5"/>
        <g stroke="#38BDF8" stroke-width="2" opacity="0.45">
          <line x1="${Math.round(w * 0.2)}" y1="20" x2="${Math.round(w * 0.12)}" y2="120"/>
          <line x1="${Math.round(w * 0.6)}" y1="30" x2="${Math.round(w * 0.52)}" y2="130"/>
          <line x1="${Math.round(w * 0.88)}" y1="40" x2="${Math.round(w * 0.8)}" y2="140"/>
        </g>
      `;

    case 'beach':
      return `
        <rect width="${w}" height="${h}" fill="#38BDF8"/>
        <circle cx="${Math.round(w * 0.82)}" cy="${Math.round(h * 0.2)}" r="38" fill="#FDE047" stroke="#18181B" stroke-width="4"/>
        <rect x="0" y="${Math.round(h * 0.56)}" width="${w}" height="${Math.round(h * 0.2)}" fill="#0284C7" stroke="#18181B" stroke-width="3"/>
        <path d="M0,${Math.round(h * 0.72)} Q${Math.round(w * 0.5)},${Math.round(h * 0.65)} ${w},${Math.round(h * 0.74)} L${w},${h} L0,${h} Z" fill="#FDE68A" stroke="#18181B" stroke-width="4"/>
      `;

    case 'action': {
      const cx = Math.round(w / 2);
      const cy = Math.round(h / 2);
      return `
        <rect width="${w}" height="${h}" fill="#FEF08A"/>
        <g fill="#FACC15">
          <polygon points="${cx},${cy} 0,0 ${Math.round(w * 0.28)},0"/>
          <polygon points="${cx},${cy} ${Math.round(w * 0.55)},0 ${Math.round(w * 0.82)},0"/>
          <polygon points="${cx},${cy} ${w},${Math.round(h * 0.16)} ${w},${Math.round(h * 0.48)}"/>
          <polygon points="${cx},${cy} ${w},${Math.round(h * 0.72)} ${Math.round(w * 0.72)},${h}"/>
          <polygon points="${cx},${cy} ${Math.round(w * 0.42)},${h} ${Math.round(w * 0.14)},${h}"/>
          <polygon points="${cx},${cy} 0,${Math.round(h * 0.76)} 0,${Math.round(h * 0.44)}"/>
        </g>
      `;
    }

    case 'room':
      return `
        <rect width="${w}" height="${h}" fill="#EDE9FE"/>
        <rect x="${Math.round(w * 0.64)}" y="${Math.round(h * 0.14)}" width="${Math.round(w * 0.24)}" height="${Math.round(h * 0.34)}" fill="#BAE6FD" stroke="#18181B" stroke-width="4"/>
        <line x1="${Math.round(w * 0.76)}" y1="${Math.round(h * 0.14)}" x2="${Math.round(w * 0.76)}" y2="${Math.round(h * 0.48)}" stroke="#18181B" stroke-width="3"/>
        <line x1="${Math.round(w * 0.64)}" y1="${Math.round(h * 0.31)}" x2="${Math.round(w * 0.88)}" y2="${Math.round(h * 0.31)}" stroke="#18181B" stroke-width="3"/>
        <rect x="0" y="${Math.round(h * 0.74)}" width="${w}" height="${Math.round(h * 0.26)}" fill="#C4B5FD" stroke="#18181B" stroke-width="4"/>
      `;

    case 'blank':
    default:
      return `<rect width="${w}" height="${h}" fill="${escapeXml(customBg || '#FFFFFF')}"/>`;
  }
}

function renderFaceExpression(mood: CharacterMood, isDark = false): string {
  const stroke = isDark ? '#FFFFFF' : '#18181B';
  const eyePair = (pupilOffsetY = 0) => `
    <ellipse cx="-11" cy="-2" rx="6.5" ry="7.5" fill="#FFFFFF" stroke="#18181B" stroke-width="2.2"/>
    <ellipse cx="11" cy="-2" rx="6.5" ry="7.5" fill="#FFFFFF" stroke="#18181B" stroke-width="2.2"/>
    <circle cx="-10.5" cy="${-1 + pupilOffsetY}" r="3.6" fill="#18181B"/>
    <circle cx="11.5" cy="${-1 + pupilOffsetY}" r="3.6" fill="#18181B"/>
    <circle cx="-12" cy="${-3 + pupilOffsetY}" r="1.4" fill="#FFFFFF"/>
    <circle cx="10" cy="${-3 + pupilOffsetY}" r="1.4" fill="#FFFFFF"/>
  `;
  const cheeks = `<ellipse cx="-19" cy="8" rx="4.5" ry="2.5" fill="#FB7185" fill-opacity="0.45"/><ellipse cx="19" cy="8" rx="4.5" ry="2.5" fill="#FB7185" fill-opacity="0.45"/>`;

  switch (mood) {
    case 'surprised':
      return `
        ${eyePair(-1)}
        <path d="M-17,-13 Q-11,-17 -5,-13" fill="none" stroke="${stroke}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M5,-13 Q11,-17 17,-13" fill="none" stroke="${stroke}" stroke-width="2.8" stroke-linecap="round"/>
        <ellipse cx="0" cy="15" rx="7.5" ry="9.5" fill="#EF4444" stroke="${stroke}" stroke-width="2.8"/>
      `;
    case 'angry':
      return `
        ${eyePair(1)}
        <line x1="-18" y1="-12" x2="-4" y2="-6" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>
        <line x1="18" y1="-12" x2="4" y2="-6" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M-11,17 Q0,9 11,17" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
      `;
    case 'thinking':
      return `
        ${eyePair(-2)}
        <line x1="-17" y1="-12" x2="-5" y2="-11" stroke="${stroke}" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M5,-13 Q11,-17 17,-12" fill="none" stroke="${stroke}" stroke-width="2.8" stroke-linecap="round"/>
        <line x1="-8" y1="15" x2="9" y2="12" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
      `;
    case 'laugh':
      return `
        ${cheeks}
        <path d="M-16,-2 Q-10,-10 -4,-2" fill="none" stroke="${stroke}" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M4,-2 Q10,-10 16,-2" fill="none" stroke="${stroke}" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M-14,9 Q0,27 14,9 Z" fill="#EF4444" stroke="${stroke}" stroke-width="2.8"/>
        <path d="M-10,9 L10,9 L8,13 L-8,13 Z" fill="#FFFFFF"/>
      `;
    case 'happy':
    default:
      return `
        ${cheeks}
        ${eyePair(0)}
        <path d="M-12,11 Q0,22 12,11" fill="none" stroke="${stroke}" stroke-width="3.4" stroke-linecap="round"/>
      `;
  }
}

function renderCharacterArms(shirtColor: string, skinColor = '#FDBA74'): string {
  return `
    <path d="M-24,38 Q-44,54 -38,74" fill="none" stroke="#18181B" stroke-width="14" stroke-linecap="round"/>
    <path d="M-24,38 Q-44,54 -38,74" fill="none" stroke="${shirtColor}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="-38" cy="76" r="7.5" fill="${skinColor}" stroke="#18181B" stroke-width="3"/>
    <path d="M24,38 Q46,48 44,68" fill="none" stroke="#18181B" stroke-width="14" stroke-linecap="round"/>
    <path d="M24,38 Q46,48 44,68" fill="none" stroke="${shirtColor}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="44" cy="70" r="7.5" fill="${skinColor}" stroke="#18181B" stroke-width="3"/>
  `;
}

function renderCharacterSvg(char: StudioCharacter, cx: number, cy: number, scale: number): string {
  if (char.type === 'none') return '';
  const c = escapeXml(char.color || '#EF4444');
  const face = renderFaceExpression(char.mood);
  const shadow = `<ellipse cx="0" cy="108" rx="34" ry="8" fill="#18181B" fill-opacity="0.22"/>`;
  const headHighlight = `<ellipse cx="-11" cy="-14" rx="11" ry="6" transform="rotate(-25 -11 -14)" fill="#FFFFFF" fill-opacity="0.28"/>`;

  switch (char.type) {
    case 'boy':
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${shadow}
          ${renderCharacterArms(c, '#FDBA74')}
          <rect x="-26" y="30" width="52" height="74" rx="16" fill="${c}" stroke="#18181B" stroke-width="4"/>
          <path d="M-10,30 L0,40 L10,30" fill="#FFFFFF" stroke="#18181B" stroke-width="2.5"/>
          <circle cx="0" cy="0" r="34" fill="#FDBA74" stroke="#18181B" stroke-width="4"/>
          ${headHighlight}
          <path d="M-34,-6 Q-26,-42 4,-38 Q34,-36 35,-6 Q16,-22 -2,-20 Q-20,-20 -34,-6 Z" fill="#18181B"/>
          ${face}
        </g>`;

    case 'girl':
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${shadow}
          ${renderCharacterArms(c, '#FED7AA')}
          <circle cx="-34" cy="-8" r="14" fill="#78350F" stroke="#18181B" stroke-width="3.5"/>
          <circle cx="34" cy="-8" r="14" fill="#78350F" stroke="#18181B" stroke-width="3.5"/>
          <path d="M-28,32 L28,32 L38,104 L-38,104 Z" fill="${c}" stroke="#18181B" stroke-width="4"/>
          <circle cx="0" cy="0" r="34" fill="#FED7AA" stroke="#18181B" stroke-width="4"/>
          ${headHighlight}
          <path d="M-34,-4 Q-20,-42 0,-38 Q22,-42 34,-4 Q14,-22 0,-18 Q-14,-22 -34,-4 Z" fill="#78350F"/>
          ${face}
        </g>`;

    case 'hero':
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${shadow}
          <path d="M-32,32 L32,32 L50,108 L-50,108 Z" fill="#FACC15" stroke="#18181B" stroke-width="4"/>
          ${renderCharacterArms(c, '#FDBA74')}
          <rect x="-26" y="30" width="52" height="74" rx="14" fill="${c}" stroke="#18181B" stroke-width="4"/>
          <polygon points="0,46 6,62 20,62 9,70 13,84 0,75 -13,84 -9,70 -20,62 -6,62" fill="#FACC15" stroke="#18181B" stroke-width="2"/>
          <circle cx="0" cy="0" r="34" fill="#FDBA74" stroke="#18181B" stroke-width="4"/>
          <path d="M-34,-8 Q-18,-42 18,-36 Q36,-32 34,-8 Z" fill="#18181B"/>
          <rect x="-28" y="-12" width="56" height="18" rx="9" fill="${c}" stroke="#18181B" stroke-width="3"/>
          ${headHighlight}
          ${renderFaceExpression(char.mood, true)}
        </g>`;

    case 'robot':
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${shadow}
          ${renderCharacterArms('#CBD5E1', '#94A3B8')}
          <line x1="0" y1="-48" x2="0" y2="-30" stroke="#18181B" stroke-width="4"/>
          <circle cx="0" cy="-52" r="8" fill="#FACC15" stroke="#18181B" stroke-width="3"/>
          <rect x="-28" y="30" width="56" height="72" rx="12" fill="#CBD5E1" stroke="#18181B" stroke-width="4"/>
          <circle cx="0" cy="60" r="11" fill="${c}" stroke="#18181B" stroke-width="3"/>
          <rect x="-34" y="-30" width="68" height="56" rx="14" fill="${c}" stroke="#18181B" stroke-width="4"/>
          ${headHighlight}
          <rect x="-24" y="-18" width="48" height="32" rx="7" fill="#0F172A"/>
          ${renderFaceExpression(char.mood, true)}
        </g>`;

    case 'detective':
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${shadow}
          ${renderCharacterArms(c, '#FED7AA')}
          <path d="M-34,30 L34,30 L44,106 L-44,106 Z" fill="${c}" stroke="#18181B" stroke-width="4"/>
          <circle cx="0" cy="0" r="32" fill="#FED7AA" stroke="#18181B" stroke-width="4"/>
          ${headHighlight}
          <ellipse cx="0" cy="-22" rx="46" ry="10" fill="#18181B"/>
          <path d="M-26,-22 L-18,-50 Q0,-42 18,-50 L26,-22 Z" fill="#18181B"/>
          <rect x="-24" y="-29" width="48" height="6" fill="#FACC15"/>
          ${face}
        </g>`;

    case 'ninja':
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${shadow}
          <path d="M22,26 Q66,6 88,30 Q62,44 26,38 Z" fill="${c}" stroke="#18181B" stroke-width="3"/>
          ${renderCharacterArms('#18181B', '#FFF7ED')}
          <path d="M-30,30 L30,30 L42,106 L-42,106 Z" fill="#18181B"/>
          <circle cx="0" cy="0" r="32" fill="#18181B" stroke="#18181B" stroke-width="4"/>
          ${headHighlight}
          <rect x="-26" y="-12" width="52" height="20" rx="8" fill="#FFF7ED"/>
          <rect x="-32" y="-24" width="64" height="10" fill="${c}" stroke="#18181B" stroke-width="2.5"/>
          <circle cx="-10" cy="-2" r="4" fill="#18181B"/>
          <circle cx="10" cy="-2" r="4" fill="#18181B"/>
        </g>`;

    case 'astronaut':
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${shadow}
          ${renderCharacterArms('#F8FAFC', '#CBD5E1')}
          <rect x="-30" y="30" width="60" height="74" rx="16" fill="#F8FAFC" stroke="#18181B" stroke-width="4"/>
          <rect x="-14" y="48" width="28" height="22" rx="5" fill="${c}" stroke="#18181B" stroke-width="3"/>
          <circle cx="0" cy="0" r="38" fill="#F8FAFC" stroke="#18181B" stroke-width="4"/>
          <ellipse cx="0" cy="2" rx="28" ry="24" fill="#38BDF8" stroke="#18181B" stroke-width="3.5"/>
          ${headHighlight}
          ${face}
        </g>`;

    case 'cat':
      return `
        <g transform="translate(${cx},${cy}) scale(${scale})">
          ${shadow}
          <path d="M24,84 Q56,74 58,48" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/>
          <path d="M24,84 Q56,74 58,48" fill="none" stroke="#18181B" stroke-width="10" stroke-opacity="0.15" stroke-linecap="round"/>
          ${renderCharacterArms(c, c)}
          <ellipse cx="0" cy="64" rx="28" ry="38" fill="${c}" stroke="#18181B" stroke-width="4"/>
          <ellipse cx="0" cy="66" rx="15" ry="22" fill="#FFF7ED" fill-opacity="0.7"/>
          <polygon points="-28,-16 -34,-46 -6,-28" fill="${c}" stroke="#18181B" stroke-width="4" stroke-linejoin="round"/>
          <polygon points="28,-16 34,-46 6,-28" fill="${c}" stroke="#18181B" stroke-width="4" stroke-linejoin="round"/>
          <circle cx="0" cy="0" r="32" fill="${c}" stroke="#18181B" stroke-width="4"/>
          ${headHighlight}
          ${face}
          <line x1="-38" y1="6" x2="-18" y2="8" stroke="#18181B" stroke-width="2.5"/>
          <line x1="18" y1="8" x2="38" y2="6" stroke="#18181B" stroke-width="2.5"/>
        </g>`;
  }
}

function renderPropSvg(prop: StudioProp | undefined, x: number, y: number): string {
  if (!prop || prop === 'none') return '';
  switch (prop) {
    case 'pizza':
      return `<g transform="translate(${x},${y}) rotate(-12)">
        <polygon points="0,-28 26,24 -26,24" fill="#FACC15" stroke="#18181B" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M-26,24 Q0,34 26,24" fill="#D97706" stroke="#18181B" stroke-width="3.5"/>
        <circle cx="-4" cy="4" r="5" fill="#EF4444"/><circle cx="9" cy="12" r="5" fill="#EF4444"/><circle cx="-10" cy="15" r="4" fill="#EF4444"/>
      </g>`;
    case 'cake':
      return `<g transform="translate(${x},${y})">
        <rect x="-24" y="-4" width="48" height="28" rx="5" fill="#FDE68A" stroke="#18181B" stroke-width="3.5"/>
        <path d="M-24,-4 Q-12,6 0,-4 Q12,6 24,-4 L24,-10 L-24,-10 Z" fill="#F472B6" stroke="#18181B" stroke-width="3"/>
        <rect x="-3" y="-24" width="6" height="14" fill="#38BDF8" stroke="#18181B" stroke-width="2"/>
        <circle cx="0" cy="-28" r="5" fill="#FACC15"/>
      </g>`;
    case 'trophy':
      return `<g transform="translate(${x},${y})">
        <path d="M-20,-24 L20,-24 L14,4 L-14,4 Z" fill="#FACC15" stroke="#18181B" stroke-width="3.5"/>
        <rect x="-5" y="4" width="10" height="14" fill="#F59E0B" stroke="#18181B" stroke-width="3"/>
        <rect x="-16" y="18" width="32" height="9" rx="3" fill="#78350F" stroke="#18181B" stroke-width="3"/>
      </g>`;
    case 'treasure':
      return `<g transform="translate(${x},${y})">
        <rect x="-26" y="-8" width="52" height="32" rx="4" fill="#B45309" stroke="#18181B" stroke-width="3.5"/>
        <path d="M-26,-8 Q0,-26 26,-8 Z" fill="#D97706" stroke="#18181B" stroke-width="3.5"/>
        <rect x="-6" y="-4" width="12" height="14" rx="2" fill="#FACC15" stroke="#18181B" stroke-width="3"/>
      </g>`;
    case 'book':
      return `<g transform="translate(${x},${y}) rotate(-8)">
        <rect x="-22" y="-26" width="44" height="52" rx="5" fill="#2563EB" stroke="#18181B" stroke-width="3.5"/>
        <line x1="-12" y1="-26" x2="-12" y2="26" stroke="#FACC15" stroke-width="4"/>
        <polygon points="5,-8 8,0 16,0 10,5 12,13 5,8 -2,13 0,5 -6,0 2,0" fill="#FACC15"/>
      </g>`;
    case 'crystal':
      return `<g transform="translate(${x},${y})">
        <polygon points="0,-32 22,0 0,32 -22,0" fill="#38BDF8" stroke="#18181B" stroke-width="3.5"/>
        <polygon points="0,-20 11,0 0,20 -11,0" fill="#E0F2FE"/>
      </g>`;
    case 'magnifier':
      return `<g transform="translate(${x},${y}) rotate(-20)">
        <rect x="-4" y="14" width="8" height="24" rx="4" fill="#78350F" stroke="#18181B" stroke-width="3"/>
        <circle cx="0" cy="-4" r="19" fill="#E0F2FE" stroke="#18181B" stroke-width="4.5"/>
      </g>`;
    case 'rocket':
      return `<g transform="translate(${x},${y}) rotate(-30)">
        <polygon points="-8,18 0,34 8,18" fill="#F97316"/>
        <path d="M0,-28 C14,-14 14,6 10,20 L-10,20 C-14,6 -14,-14 0,-28 Z" fill="#F8FAFC" stroke="#18181B" stroke-width="3.5"/>
        <circle cx="0" cy="-2" r="6" fill="#38BDF8" stroke="#18181B" stroke-width="2.5"/>
      </g>`;
    case 'icecream':
      return `<g transform="translate(${x},${y})">
        <polygon points="-14,0 14,0 0,32" fill="#F59E0B" stroke="#18181B" stroke-width="3.5"/>
        <circle cx="-8" cy="-8" r="12" fill="#F472B6" stroke="#18181B" stroke-width="3"/>
        <circle cx="8" cy="-8" r="12" fill="#60A5FA" stroke="#18181B" stroke-width="3"/>
        <circle cx="0" cy="-20" r="11" fill="#FEF08A" stroke="#18181B" stroke-width="3"/>
      </g>`;
    case 'lightning':
      return `<g transform="translate(${x},${y})">
        <polygon points="4,-30 -16,2 0,2 -8,32 18,-4 2,-4" fill="#FACC15" stroke="#18181B" stroke-width="3.5" stroke-linejoin="round"/>
      </g>`;
    case 'heart':
      return `<g transform="translate(${x},${y})">
        <path d="M0,22 C-26,4 -28,-20 -12,-24 C-4,-26 0,-18 0,-14 C0,-18 4,-26 12,-24 C28,-20 26,4 0,22 Z" fill="#EF4444" stroke="#18181B" stroke-width="3.5"/>
      </g>`;
    default:
      return '';
  }
}

function posToX(pos: HorizontalPos, w: number, pad = 0.24): number {
  if (pos === 'left') return Math.round(w * pad);
  if (pos === 'right') return Math.round(w * (1 - pad));
  return Math.round(w * 0.5);
}

function renderBubbleSvg(
  bubble: StudioBubble,
  rect: PanelRect,
  offsetY: number,
  targetX?: number
): string {
  const text = bubble.text.trim();
  if (!text) return '';

  const maxChars = rect.w < 400 ? 22 : 30;
  const lines = wrapText(text, maxChars);
  const longest = Math.max(...lines.map((l) => l.length));
  const bw = Math.min(rect.w - 28, Math.max(132, longest * 9.6 + 34));
  const lineH = 21;
  const bh = Math.max(48, lines.length * lineH + 24);

  let bx = rect.x + 14;
  if (bubble.position === 'center') {
    bx = rect.x + Math.round((rect.w - bw) / 2);
  } else if (bubble.position === 'right') {
    bx = rect.x + rect.w - bw - 14;
  }
  const by = rect.y + offsetY;
  const cx = bx + bw / 2;

  const tailTipX = targetX !== undefined ? rect.x + targetX : cx;
  const tailTipY = Math.min(rect.y + rect.h - 24, by + bh + 26);

  const tail =
    bubble.style === 'thought'
      ? `<circle cx="${cx}" cy="${by + bh + 9}" r="6" fill="#FFFFFF" stroke="#18181B" stroke-width="2.5"/>
         <circle cx="${Math.round((cx + tailTipX) / 2)}" cy="${by + bh + 21}" r="4" fill="#FFFFFF" stroke="#18181B" stroke-width="2.5"/>`
      : `<polygon points="${cx - 10},${by + bh - 4} ${cx + 10},${by + bh - 4} ${tailTipX},${tailTipY}" fill="${bubble.style === 'shout' ? '#FEF08A' : '#FFFFFF'}" stroke="#18181B" stroke-width="3.5" stroke-linejoin="round"/>
         <line x1="${cx - 8}" y1="${by + bh - 4}" x2="${cx + 8}" y2="${by + bh - 4}" stroke="${bubble.style === 'shout' ? '#FEF08A' : '#FFFFFF'}" stroke-width="5"/>`;

  const boxShadow =
    bubble.style === 'shout'
      ? ''
      : `<rect x="${bx + 3}" y="${by + 3}" width="${bw}" height="${bh}" rx="${bubble.style === 'thought' ? 28 : 20}" fill="#18181B" fill-opacity="0.22"/>`;

  let box = '';
  if (bubble.style === 'shout') {
    const spikes = 16;
    const rx = bw / 2;
    const ry = bh / 2;
    const scx = bx + rx;
    const scy = by + ry;
    const pts: string[] = [];
    for (let i = 0; i < spikes * 2; i++) {
      const angle = (i * Math.PI) / spikes;
      const mult = i % 2 === 0 ? 1.12 : 0.94;
      const px = scx + Math.cos(angle) * rx * mult;
      const py = scy + Math.sin(angle) * ry * mult;
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    box = `<polygon points="${pts.join(' ')}" fill="#FEF08A" stroke="#18181B" stroke-width="3.8" stroke-linejoin="round"/>`;
  } else {
    box = `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${bubble.style === 'thought' ? 28 : 20}" fill="#FFFFFF" stroke="#18181B" stroke-width="3.5"/>`;
  }

  const textLines = lines
    .map(
      (line, i) =>
        `<text x="${cx}" y="${by + 27 + i * lineH}" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-weight="700" font-size="15.5" fill="#18181B">${escapeXml(line)}</text>`
    )
    .join('');

  return `<g>${boxShadow}${tail}${box}${textLines}</g>`;
}

function renderPanelEffectSvg(effect: PanelEffectType | undefined, w: number, h: number): string {
  if (!effect || effect === 'none') return '';
  const cx = Math.round(w / 2);
  const cy = Math.round(h / 2);

  switch (effect) {
    case 'speedlines': {
      const lines: string[] = [];
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI * 2) / 24;
        const r1 = Math.min(w, h) * 0.34;
        const r2 = Math.max(w, h) * 0.85;
        const x1 = (cx + Math.cos(a) * r1).toFixed(1);
        const y1 = (cy + Math.sin(a) * r1).toFixed(1);
        const x2 = (cx + Math.cos(a) * r2).toFixed(1);
        const y2 = (cy + Math.sin(a) * r2).toFixed(1);
        lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#18181B" stroke-opacity="0.28" stroke-width="${i % 2 === 0 ? 3 : 1.5}"/>`);
      }
      return `<g>${lines.join('')}</g>`;
    }

    case 'impact': {
      const pts: string[] = [];
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10;
        const r = i % 2 === 0 ? Math.min(w, h) * 0.48 : Math.min(w, h) * 0.24;
        pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
      }
      return `<polygon points="${pts.join(' ')}" fill="#FEF08A" fill-opacity="0.45" stroke="#F59E0B" stroke-opacity="0.65" stroke-width="3"/>`;
    }

    case 'sparkle':
      return `
        <g fill="#FEF08A" stroke="#18181B" stroke-width="1.5">
          <path d="M${Math.round(w * 0.16)},${Math.round(h * 0.28)} l5,11 l11,5 l-11,5 l-5,11 l-5,-11 l-11,-5 l11,-5 z"/>
          <path d="M${Math.round(w * 0.82)},${Math.round(h * 0.22)} l4,9 l9,4 l-9,4 l-4,9 l-4,-9 l-9,-4 l9,-4 z"/>
          <path d="M${Math.round(w * 0.72)},${Math.round(h * 0.64)} l3,7 l7,3 l-7,3 l-3,7 l-3,-7 l-7,-3 l7,-3 z"/>
          <circle cx="${Math.round(w * 0.28)}" cy="${Math.round(h * 0.56)}" r="4"/>
          <circle cx="${Math.round(w * 0.62)}" cy="${Math.round(h * 0.34)}" r="3.5"/>
        </g>
      `;

    case 'rain': {
      const drops: string[] = [];
      for (let i = 0; i < 14; i++) {
        const rx = Math.round(((i + 0.5) / 14) * w);
        const ry = (i * 47) % Math.max(40, h - 40);
        drops.push(`<line x1="${rx}" y1="${ry}" x2="${rx - 14}" y2="${ry + 34}" stroke="#E0F2FE" stroke-opacity="0.7" stroke-width="2.5" stroke-linecap="round"/>`);
      }
      return `<rect width="${w}" height="${h}" fill="#0F172A" fill-opacity="0.18"/><g>${drops.join('')}</g>`;
    }

    case 'night':
      return `<rect width="${w}" height="${h}" fill="#0F172A" fill-opacity="0.34"/>`;

    default:
      return '';
  }
}

function renderStrokesSvg(strokes: DrawStroke[], w: number, h: number): string {
  if (!strokes || strokes.length === 0) return '';
  return strokes
    .filter((s) => s.points.length > 0)
    .map((stroke) => {
      if (stroke.points.length === 1) {
        const pt = stroke.points[0];
        return `<circle cx="${(pt.x * w).toFixed(1)}" cy="${(pt.y * h).toFixed(1)}" r="${(stroke.size / 2).toFixed(1)}" fill="${escapeXml(stroke.color)}"/>`;
      }
      const d = stroke.points
        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${(pt.x * w).toFixed(1)},${(pt.y * h).toFixed(1)}`)
        .join(' ');
      return `<path d="${d}" fill="none" stroke="${escapeXml(stroke.color)}" stroke-width="${stroke.size}" stroke-linecap="round" stroke-linejoin="round"/>`;
    })
    .join('');
}

export function renderStudioCoverSvg(project: StudioProject): string {
  const series = (project.series || 'MEU GIBI').toUpperCase();
  const subtitle = (project.subtitle || 'NOVA AVENTURA').toUpperCase();
  const publisher = (project.publisher || 'ESTÚDIO HQ').slice(0, 11).toUpperCase();
  const issue = project.issueNumber || '01';
  const price = project.cover.priceTag || 'R$ 9,90';
  const titleSize = series.length > 15 ? 54 : 68;

  const sceneBg = project.cover.customImageUrl
    ? `<image href="${escapeXml(project.cover.customImageUrl)}" x="0" y="230" width="600" height="670" preserveAspectRatio="xMidYMid slice"/>`
    : `<g transform="translate(0,230)">${renderSceneSvg(project.cover.scene, 600, 670, '#7DD3FC')}</g>`;

  const heroChar =
    project.cover.character !== 'none' && !project.cover.customImageUrl
      ? renderCharacterSvg(
          {
            type: project.cover.character,
            mood: 'happy',
            color: project.cover.characterColor,
            position: 'center',
          },
          300,
          595,
          2.25
        )
      : '';

  const coverRays = !project.cover.customImageUrl
    ? Array.from({ length: 12 }, (_, i) => {
        const a1 = (i * Math.PI * 2) / 12;
        const a2 = a1 + Math.PI / 24;
        const cx = 300;
        const cy = 560;
        const r = 560;
        return `<polygon points="${cx},${cy} ${(cx + Math.cos(a1) * r).toFixed(1)},${(cy + Math.sin(a1) * r).toFixed(1)} ${(cx + Math.cos(a2) * r).toFixed(1)},${(cy + Math.sin(a2) * r).toFixed(1)}" fill="#FFFFFF" fill-opacity="0.14"/>`;
      }).join('')
    : '';

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
  <defs>
    <pattern id="studio-halftone" width="12" height="12" patternUnits="userSpaceOnUse">
      <circle cx="3" cy="3" r="1.7" fill="#000000" fill-opacity="0.1"/>
    </pattern>
  </defs>
  <rect width="600" height="900" fill="#18181B"/>
  ${sceneBg}
  ${coverRays}
  ${heroChar}
  <rect width="600" height="900" fill="url(#studio-halftone)"/>

  <!-- Masthead -->
  <rect x="0" y="0" width="600" height="236" fill="${escapeXml(project.cover.primaryColor)}"/>
  <rect x="0" y="226" width="600" height="12" fill="#18181B"/>

  <!-- Corner issue box -->
  <rect x="22" y="20" width="98" height="114" rx="6" fill="#FFFBEB" stroke="#18181B" stroke-width="5"/>
  <rect x="22" y="20" width="98" height="32" rx="4" fill="${escapeXml(project.cover.secondaryColor)}" stroke="#18181B" stroke-width="4"/>
  <text x="71" y="42" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="13" fill="#18181B">${escapeXml(publisher)}</text>
  <text x="71" y="88" text-anchor="middle" font-family="Bangers, Impact, sans-serif" font-size="38" fill="#18181B">#${escapeXml(issue)}</text>
  <text x="71" y="120" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-weight="700" font-size="13" fill="#3F3F46">${escapeXml(price)}</text>

  <!-- Title -->
  <text x="364" y="124" text-anchor="middle" font-family="Bangers, Impact, Arial Black, sans-serif" font-size="${titleSize}" letter-spacing="2" fill="#18181B" dx="5" dy="5">${escapeXml(series)}</text>
  <text x="364" y="124" text-anchor="middle" font-family="Bangers, Impact, Arial Black, sans-serif" font-size="${titleSize}" letter-spacing="2" fill="#FFFFFF" stroke="#18181B" stroke-width="4" paint-order="stroke">${escapeXml(series)}</text>

  <!-- Subtitle Ribbon -->
  <rect x="138" y="154" width="438" height="48" rx="8" fill="${escapeXml(project.cover.secondaryColor)}" stroke="#18181B" stroke-width="4.5"/>
  <text x="357" y="185" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="19" fill="#18181B">${escapeXml(subtitle.slice(0, 34))}</text>

  <!-- Author pill -->
  <rect x="330" y="828" width="244" height="42" rx="8" fill="#FFFBEB" stroke="#18181B" stroke-width="4"/>
  <text x="452" y="855" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="15" fill="#18181B">POR: ${escapeXml((project.author || 'VOCÊ').toUpperCase().slice(0, 20))}</text>

  <!-- Barcode -->
  <g transform="translate(26,775)">
    <rect x="0" y="0" width="124" height="96" rx="4" fill="#FFFFFF" stroke="#18181B" stroke-width="4"/>
    <text x="62" y="20" text-anchor="middle" font-family="Space Grotesk, monospace" font-weight="800" font-size="11" fill="#18181B">CRIADO NO ESTÚDIO</text>
    <g fill="#18181B" transform="translate(14,28)">
      <rect x="0" y="0" width="4" height="44"/><rect x="7" y="0" width="2" height="44"/>
      <rect x="12" y="0" width="6" height="44"/><rect x="22" y="0" width="2" height="44"/>
      <rect x="28" y="0" width="5" height="44"/><rect x="37" y="0" width="3" height="44"/>
      <rect x="44" y="0" width="7" height="44"/><rect x="55" y="0" width="2" height="44"/>
      <rect x="61" y="0" width="4" height="44"/><rect x="69" y="0" width="6" height="44"/>
      <rect x="79" y="0" width="3" height="44"/><rect x="86" y="0" width="5" height="44"/>
    </g>
    <text x="62" y="88" text-anchor="middle" font-family="monospace" font-size="10" fill="#18181B">GIBITECA-#${escapeXml(issue)}</text>
  </g>

  <rect x="0" y="0" width="14" height="900" fill="#000000" fill-opacity="0.14"/>
  <rect x="3" y="3" width="594" height="894" fill="none" stroke="#18181B" stroke-width="6"/>
</svg>`;

  return svgToDataUrl(svg);
}

export function renderStudioPageSvg(
  page: StudioPage,
  pageNumber: number,
  headerTitle: string,
  selectedPanelIdx?: number
): string {
  const rects = getLayoutRects(page.layout);

  const panelsMarkup = rects
    .map((rect, idx) => {
      const panel: StudioPanel | undefined = page.panels[idx];
      if (!panel) return '';
      const clipId = `sp-clip-${pageNumber}-${idx}`;

      const bgSvg = panel.customImageUrl
        ? `<image href="${escapeXml(panel.customImageUrl)}" x="0" y="0" width="${rect.w}" height="${rect.h}" preserveAspectRatio="xMidYMid slice"/>`
        : renderSceneSvg(panel.scene, rect.w, rect.h, panel.customBgColor);

      const baseScale = Math.min(1.45, Math.max(0.85, rect.h / 280));
      const shot: PanelShotType = panel.shot ?? 'medium';
      const shotScaleMult =
        shot === 'closeup' ? 1.42 : shot === 'dramatic' ? 1.24 : shot === 'wide' ? 0.82 : 1;
      const charScale = Number((baseScale * shotScaleMult).toFixed(2));
      const charY = Math.round(
        rect.h * (shot === 'closeup' ? 0.82 : shot === 'wide' ? 0.72 : 0.68)
      );
      const c1x = posToX(panel.char1.position, rect.w, 0.27);
      const c2x = posToX(panel.char2.position, rect.w, 0.27);

      const narration = panel.narration.trim();
      const narSvg = narration
        ? (() => {
            const lines = wrapText(narration.toUpperCase(), rect.w < 400 ? 30 : 58).slice(0, 2);
            const h = lines.length * 18 + 16;
            const w = Math.min(rect.w - 20, Math.max(180, Math.max(...lines.map((l) => l.length)) * 8.4 + 26));
            return `
              <rect x="${rect.x + 10}" y="${rect.y + 10}" width="${w}" height="${h}" rx="4" fill="#FEF08A" stroke="#18181B" stroke-width="3"/>
              ${lines
                .map(
                  (line, li) =>
                    `<text x="${rect.x + 21}" y="${rect.y + 29 + li * 18}" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="13.5" fill="#18181B">${escapeXml(line)}</text>`
                )
                .join('')}
            `;
          })()
        : '';

      const b1OffsetY = narration ? 58 : 16;
      const b1Lines = panel.bubble1.text.trim() ? wrapText(panel.bubble1.text.trim(), rect.w < 400 ? 22 : 30).length : 0;
      const b1Height = b1Lines > 0 ? Math.max(48, b1Lines * 21 + 24) : 0;
      const b2OffsetY =
        panel.bubble1.text.trim() && panel.bubble2.text.trim()
          ? panel.bubble1.position === panel.bubble2.position || rect.w < 420
            ? Math.min(rect.h - 90, b1OffsetY + b1Height + 12)
            : b1OffsetY + 12
          : b1OffsetY;

      const propX =
        panel.char1.type !== 'none' && panel.char2.type !== 'none'
          ? Math.round(rect.w * 0.5)
          : panel.char1.position === 'left'
            ? Math.round(rect.w * 0.78)
            : Math.round(rect.w * 0.22);
      const propY = Math.round(rect.h * 0.74);

      const sfxText = panel.sfx.text.trim();
      const sfxSvg = sfxText
        ? `<text x="${rect.x + posToX(panel.sfx.position, rect.w, 0.24)}" y="${rect.y + Math.round(rect.h * 0.88)}" text-anchor="middle" transform="rotate(-8 ${rect.x + posToX(panel.sfx.position, rect.w, 0.24)} ${rect.y + Math.round(rect.h * 0.88)})" font-family="Bangers, Impact, sans-serif" font-size="${rect.w < 400 ? 44 : 56}" letter-spacing="2" fill="${escapeXml(panel.sfx.color || '#EF4444')}" stroke="#18181B" stroke-width="4" paint-order="stroke">${escapeXml(sfxText.toUpperCase())}</text>`
        : '';

      const isSelected = selectedPanelIdx === idx;
      const strokeColor = isSelected ? '#E63946' : '#18181B';
      const strokeWidth = isSelected ? 8 : 5;

      return `
        <defs>
          <clipPath id="${clipId}">
            <rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="4"/>
          </clipPath>
        </defs>
        <g>
          <g clip-path="url(#${clipId})" transform="translate(${rect.x}, ${rect.y})">
            ${bgSvg}
            ${renderPanelEffectSvg(panel.effect, rect.w, rect.h)}
            ${panel.customImageUrl ? '' : renderPropSvg(panel.prop, propX, propY)}
            ${panel.customImageUrl ? '' : renderCharacterSvg(panel.char1, c1x, charY, charScale)}
            ${panel.customImageUrl ? '' : renderCharacterSvg(panel.char2, c2x, charY, charScale)}
            ${renderStrokesSvg(panel.strokes, rect.w, rect.h)}
          </g>
          ${narSvg}
          ${renderBubbleSvg(panel.bubble1, rect, b1OffsetY, panel.char1.type !== 'none' ? c1x : undefined)}
          ${renderBubbleSvg(panel.bubble2, rect, b2OffsetY, panel.char2.type !== 'none' ? c2x : undefined)}
          ${sfxSvg}
          <rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="4" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}"/>
        </g>
      `;
    })
    .join('');

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE_W} ${PAGE_H}" width="${PAGE_W}" height="${PAGE_H}">
  <rect width="${PAGE_W}" height="${PAGE_H}" fill="${escapeXml(page.paperColor || '#FFFDF7')}"/>
  <text x="36" y="38" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="14" fill="#71717A" letter-spacing="1.4">${escapeXml(headerTitle.toUpperCase())}</text>
  <text x="${PAGE_W - 36}" y="38" text-anchor="end" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="13" fill="#71717A">GIBITECA ESTÚDIO</text>
  ${panelsMarkup}
  <circle cx="${PAGE_W / 2}" cy="${PAGE_H - 30}" r="17" fill="#18181B"/>
  <text x="${PAGE_W / 2}" y="${PAGE_H - 25}" text-anchor="middle" font-family="Space Grotesk, Arial, sans-serif" font-weight="800" font-size="14" fill="#FFFFFF">${pageNumber}</text>
</svg>`;

  return svgToDataUrl(svg);
}

export function renderFullStudioComic(project: StudioProject): {
  coverUrl: string;
  pages: string[];
} {
  const coverUrl = renderStudioCoverSvg(project);
  const headerTitle = `${project.series || 'Meu Gibi'} #${project.issueNumber || '01'}`;
  const innerPages = project.pages.map((p, idx) => renderStudioPageSvg(p, idx + 2, headerTitle));
  return {
    coverUrl,
    pages: [coverUrl, ...innerPages],
  };
}

async function svgDataUrlToPngBlob(dataUrl: string, width: number, height: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas indisponível.'));
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Falha ao exportar imagem da página.'));
        },
        'image/png',
        0.95
      );
    };
    img.onerror = () => reject(new Error('Falha ao renderizar página para exportação.'));
    img.src = dataUrl;
  });
}

export async function exportStudioProjectAsCbz(project: StudioProject): Promise<void> {
  const { pages } = renderFullStudioComic(project);
  const zip = new JSZip();

  for (let i = 0; i < pages.length; i++) {
    const isCover = i === 0;
    const blob = await svgDataUrlToPngBlob(pages[i], isCover ? 900 : 1000, isCover ? 1350 : 1400);
    const filename = `pagina_${String(i + 1).padStart(3, '0')}.png`;
    zip.file(filename, blob);
  }

  const cbzBlob = await zip.generateAsync({ type: 'blob' });
  const safeName = (project.series || 'meu-gibi')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '');
  const url = URL.createObjectURL(cbzBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName || 'gibi'}-${project.issueNumber || '01'}.cbz`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
