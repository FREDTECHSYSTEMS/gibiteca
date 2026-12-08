import { ArchiveSearchResult } from '../types';

export interface ResolvedArchivePages {
  pages: string[];
  thumbPages: string[];
  pageCount: number;
}

const manifestCache = new Map<string, ResolvedArchivePages>();

export function getArchiveCoverUrl(identifier: string): string {
  return `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
}

export function getArchiveItemUrl(identifier: string): string {
  return `https://archive.org/details/${encodeURIComponent(identifier)}`;
}

/**
 * Fetches the Internet Archive IIIF v3 manifest for a real comic book and extracts
 * direct JPEG page URLs (high-res 1200px wide for reading + 180px thumbnails for filmstrip).
 */
export async function fetchArchiveComicPages(identifier: string): Promise<ResolvedArchivePages> {
  const cached = manifestCache.get(identifier);
  if (cached) return cached;

  const url = `https://iiif.archive.org/iiif/${encodeURIComponent(identifier)}/manifest.json`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Não foi possível carregar as páginas do gibi (${res.status}).`);
  }

  const manifest = await res.json();
  const pages: string[] = [];
  const thumbPages: string[] = [];

  // IIIF Presentation v3 format
  if (Array.isArray(manifest.items) && manifest.items.length > 0) {
    for (const canvas of manifest.items) {
      const body = canvas?.items?.[0]?.items?.[0]?.body;
      const serviceId: string | undefined =
        body?.service?.[0]?.id ?? body?.service?.[0]?.['@id'];
      const nativeW = Number(body?.width || canvas?.width) || 0;

      if (serviceId && nativeW > 0) {
        const cleanBase = serviceId.replace(/\/$/, '');
        const readW = Math.min(1200, nativeW);
        const thumbW = Math.min(180, nativeW);
        pages.push(`${cleanBase}/full/${readW},/0/default.jpg`);
        thumbPages.push(`${cleanBase}/full/${thumbW},/0/default.jpg`);
      } else if (typeof body?.id === 'string') {
        pages.push(body.id);
        thumbPages.push(body.id);
      } else if (serviceId) {
        const cleanBase = serviceId.replace(/\/$/, '');
        pages.push(`${cleanBase}/full/max/0/default.jpg`);
        thumbPages.push(`${cleanBase}/full/max/0/default.jpg`);
      }
    }
  } else if (Array.isArray(manifest.sequences?.[0]?.canvases)) {
    // Fallback for IIIF Presentation v2 manifests
    for (const canvas of manifest.sequences[0].canvases) {
      const resource = canvas?.images?.[0]?.resource;
      const serviceId: string | undefined = resource?.service?.['@id'];
      const nativeW = Number(resource?.width || canvas?.width) || 0;
      if (serviceId && nativeW > 0) {
        const cleanBase = serviceId.replace(/\/$/, '');
        const readW = Math.min(1200, nativeW);
        const thumbW = Math.min(180, nativeW);
        pages.push(`${cleanBase}/full/${readW},/0/default.jpg`);
        thumbPages.push(`${cleanBase}/full/${thumbW},/0/default.jpg`);
      } else if (typeof resource?.['@id'] === 'string') {
        pages.push(resource['@id']);
        thumbPages.push(resource['@id']);
      }
    }
  }

  if (pages.length === 0) {
    throw new Error('Nenhuma página digitalizada encontrada neste item do acervo.');
  }

  const result: ResolvedArchivePages = {
    pages,
    thumbPages,
    pageCount: pages.length,
  };

  manifestCache.set(identifier, result);
  return result;
}

/**
 * Searches public-domain / open-access vintage comic books on Internet Archive.
 */
export async function searchArchiveComics(
  query: string,
  category: 'all' | 'brazil' | 'golden-age' | 'humor' | 'classics' = 'all'
): Promise<ArchiveSearchResult[]> {
  const clean = query.trim().replace(/["()]/g, ' ');
  const parts: string[] = ['mediatype:texts', 'NOT access-restricted-item:true'];

  if (category === 'brazil') {
    parts.push('(title:("O Tico-Tico" OR "Tico-Tico" OR "Gibi" OR "Nhô Quim") AND (language:Portuguese OR language:por))');
  } else if (category === 'golden-age') {
    parts.push('collection:comics');
    parts.push('year:[1938 TO 1956]');
  } else if (category === 'humor') {
    parts.push('collection:comics');
    parts.push('(title:("Felix" OR "Funny" OR "Plastic Man" OR "Popeye" OR "Little" OR "Tico-Tico"))');
  } else if (category === 'classics') {
    parts.push('title:("Classics Illustrated" OR "Whiz Comics" OR "Captain Marvel Adventures" OR "Blue Beetle" OR "Daredevil Comics" OR "Black Terror")');
  } else {
    parts.push('collection:comics');
    parts.push('year:[1900 TO 1958]');
  }

  if (clean) {
    parts.push(`(title:(${clean}) OR creator:(${clean}) OR subject:(${clean}))`);
  }

  const qStr = parts.join(' AND ');
  const endpoint =
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(qStr)}` +
    `&fl[]=identifier,title,creator,year,imagecount,language` +
    `&sort[]=downloads+desc&rows=24&output=json`;

  const res = await fetch(endpoint);
  if (!res.ok) {
    throw new Error('Erro ao consultar o acervo do Internet Archive.');
  }
  const data = await res.json();
  const docs = data?.response?.docs ?? [];

  return docs
    .filter((d: Record<string, unknown>) => typeof d.identifier === 'string')
    .map((d: Record<string, unknown>) => {
      const id = String(d.identifier);
      const rawCreator = Array.isArray(d.creator) ? d.creator[0] : d.creator;
      const rawLang = Array.isArray(d.language) ? d.language[0] : d.language;
      return {
        identifier: id,
        title: String(d.title ?? id),
        creator: rawCreator ? String(rawCreator) : 'Acervo Público',
        year: Number(d.year) || 1945,
        imagecount: Number(d.imagecount) || 0,
        language: rawLang ? String(rawLang) : 'EN',
        coverUrl: getArchiveCoverUrl(id),
      };
    });
}
