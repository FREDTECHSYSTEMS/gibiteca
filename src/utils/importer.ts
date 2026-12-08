import JSZip from 'jszip';

const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|avif|bmp|svg)$/i;

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function getMimeType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'avif':
      return 'image/avif';
    case 'svg':
      return 'image/svg+xml';
    case 'bmp':
      return 'image/bmp';
    default:
      return 'image/jpeg';
  }
}

export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Falha ao ler arquivo de imagem.'));
    reader.readAsDataURL(file);
  });
}

export interface ParsedFileInfo {
  title: string;
  series: string;
  issueNumber: string;
  pages: string[];
  sourceType: 'cbz' | 'images';
}

export function parseComicFilename(filename: string): {
  title: string;
  series: string;
  issueNumber: string;
} {
  const withoutExt = filename.replace(/\.(cbz|zip|cbr)$/i, '').trim();
  const normalized = withoutExt.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();

  // Match issue number patterns like "#04", "nº 12", "Ed. 3", or trailing number
  const issueMatch = normalized.match(/(?:#|n[º°]?\.?\s*|ed\.?\s*|vol\.?\s*|v\.?\s*)(\d+)/i)
    ?? normalized.match(/\s(\d{1,4})$/);

  const issueNumber = issueMatch ? issueMatch[1].replace(/^0+(?=\d)/, '') : '1';
  const series = issueMatch
    ? normalized.slice(0, issueMatch.index).replace(/[-–—:\s]+$/, '').trim() || normalized
    : normalized;

  return {
    title: series,
    series,
    issueNumber,
  };
}

export async function extractCbzPages(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<ParsedFileInfo> {
  const zip = await JSZip.loadAsync(file);
  const imageEntries: JSZip.JSZipObject[] = [];

  zip.forEach((relativePath, zipEntry) => {
    if (zipEntry.dir) return;
    if (relativePath.includes('__MACOSX') || relativePath.split('/').pop()?.startsWith('.')) {
      return;
    }
    if (IMAGE_EXTENSIONS.test(relativePath)) {
      imageEntries.push(zipEntry);
    }
  });

  if (imageEntries.length === 0) {
    throw new Error('Nenhuma imagem encontrada dentro do arquivo .cbz / .zip.');
  }

  imageEntries.sort((a, b) => naturalCompare(a.name, b.name));

  const pages: string[] = [];
  for (let i = 0; i < imageEntries.length; i++) {
    const entry = imageEntries[i];
    const base64 = await entry.async('base64');
    const mime = getMimeType(entry.name);
    pages.push(`data:${mime};base64,${base64}`);
    onProgress?.(i + 1, imageEntries.length);
  }

  const parsed = parseComicFilename(file.name);
  return {
    ...parsed,
    pages,
    sourceType: 'cbz',
  };
}

export async function extractImageFiles(
  files: File[],
  onProgress?: (current: number, total: number) => void
): Promise<ParsedFileInfo> {
  const validImages = files
    .filter((f) => IMAGE_EXTENSIONS.test(f.name) || f.type.startsWith('image/'))
    .sort((a, b) => naturalCompare(a.webkitRelativePath || a.name, b.webkitRelativePath || b.name));

  if (validImages.length === 0) {
    throw new Error('Nenhuma imagem válida selecionada (use JPG, PNG, WEBP ou GIF).');
  }

  const pages: string[] = [];
  for (let i = 0; i < validImages.length; i++) {
    const dataUrl = await fileToDataUrl(validImages[i]);
    pages.push(dataUrl);
    onProgress?.(i + 1, validImages.length);
  }

  // Try folder name if available, otherwise first file name
  const firstRel = validImages[0].webkitRelativePath;
  const baseName = firstRel && firstRel.includes('/')
    ? firstRel.split('/')[0]
    : validImages[0].name.replace(IMAGE_EXTENSIONS, '');

  const parsed = parseComicFilename(baseName || 'Meu Gibi');
  return {
    ...parsed,
    pages,
    sourceType: 'images',
  };
}
