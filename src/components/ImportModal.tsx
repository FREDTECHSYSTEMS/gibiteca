import React, { useRef, useState } from 'react';
import { FileArchive, Image as ImageIcon, Loader2, Upload, X } from 'lucide-react';
import { Collection, Comic, ReadingDirection } from '../types';
import { extractCbzPages, extractImageFiles } from '../utils/importer';

interface ImportModalProps {
  collections: Collection[];
  onClose: () => void;
  onImportComplete: (comic: Comic) => void;
}

const GENRES = ['Aventura', 'Humor', 'Ficção Científica', 'Fantasia', 'Super-Heróis', 'Mangá', 'Mistério', 'Infantil', 'Clássico'];

export const ImportModal: React.FC<ImportModalProps> = ({
  collections,
  onClose,
  onImportComplete,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState('');

  const [pages, setPages] = useState<string[]>([]);
  const [sourceType, setSourceType] = useState<'cbz' | 'images'>('cbz');
  const [series, setSeries] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [issueNumber, setIssueNumber] = useState('01');
  const [author, setAuthor] = useState('');
  const [publisher, setPublisher] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [genre, setGenre] = useState('Aventura');
  const [direction, setDirection] = useState<ReadingDirection>('ltr');
  const [synopsis, setSynopsis] = useState('');
  const [selectedCols, setSelectedCols] = useState<string[]>([]);

  const processFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setError('');
    setLoading(true);
    setProgressText('Lendo páginas do gibi...');

    try {
      const cbzFile = files.find((f) => /\.(cbz|zip)$/i.test(f.name));
      const parsed = cbzFile
        ? await extractCbzPages(cbzFile, (curr, total) =>
            setProgressText(`Extraindo páginas (${curr}/${total})...`)
          )
        : await extractImageFiles(files, (curr, total) =>
            setProgressText(`Carregando imagens (${curr}/${total})...`)
          );

      setPages(parsed.pages);
      setSourceType(parsed.sourceType);
      setSeries(parsed.series);
      setSubtitle(parsed.title);
      setIssueNumber(parsed.issueNumber.padStart(2, '0'));
      setProgressText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível importar este arquivo.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pages.length === 0) {
      setError('Selecione um arquivo .cbz / .zip ou imagens das páginas primeiro.');
      return;
    }

    const cleanSeries = series.trim() || 'Meu Gibi';
    const cleanSubtitle = subtitle.trim() || cleanSeries;

    const newComic: Comic = {
      id: `comic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: cleanSubtitle === cleanSeries ? cleanSeries : `${cleanSeries} — ${cleanSubtitle}`,
      subtitle: cleanSubtitle,
      series: cleanSeries,
      issueNumber: issueNumber.trim() || '01',
      author: author.trim() || 'Autor Desconhecido',
      publisher: publisher.trim() || 'Acervo Pessoal',
      year: Number(year) || new Date().getFullYear(),
      genre,
      tags: [sourceType === 'cbz' ? 'cbz' : 'imagens', genre.toLowerCase()],
      synopsis: synopsis.trim() || 'Gibi importado para a sua biblioteca virtual pessoal.',
      coverUrl: pages[0],
      pages,
      pageCount: pages.length,
      currentPage: 0,
      status: 'unread',
      favorite: false,
      rating: 0,
      direction,
      bookmarks: [],
      notes: '',
      collectionIds: selectedCols,
      addedAt: Date.now(),
      lastReadAt: null,
      sourceType,
    };

    onImportComplete(newComic);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            <Upload size={20} color="var(--accent)" />
            Importar Novo Gibi
          </h2>
          <button className="btn-ghost" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          {/* File Dropzone */}
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length > 0) {
                processFiles(e.dataTransfer.files);
              }
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".cbz,.zip,image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files) processFiles(e.target.files);
              }}
            />

            {loading ? (
              <>
                <Loader2 size={32} className="spin" color="var(--accent)" />
                <strong>{progressText || 'Processando...'}</strong>
              </>
            ) : pages.length > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, textAlign: 'left' }}>
                <img
                  src={pages[0]}
                  alt="Prévia da capa"
                  style={{
                    width: 68,
                    height: 100,
                    objectFit: 'cover',
                    borderRadius: 8,
                    border: '2px solid var(--border)',
                  }}
                />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: 'var(--green)' }}>
                    ✓ {pages.length} {pages.length === 1 ? 'página carregada' : 'páginas carregadas'}!
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 4 }}>
                    Clique aqui ou arraste outros arquivos para substituir.
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 10, color: 'var(--accent)' }}>
                  <FileArchive size={30} />
                  <ImageIcon size={30} />
                </div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>
                  Arraste um arquivo .CBZ / .ZIP ou selecione várias imagens
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  Tudo fica salvo localmente no seu navegador (offline e privado).
                </div>
              </>
            )}
          </div>

          {error && (
            <div
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1.5px solid var(--accent)',
                borderRadius: 10,
                padding: '10px 14px',
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {error}
            </div>
          )}

          {/* Metadata Fields */}
          <div className="form-grid">
            <div className="field">
              <label>Série / Nome do Gibi *</label>
              <input
                placeholder="Ex: Turma da Mônica"
                value={series}
                onChange={(e) => setSeries(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>Número da Edição</label>
              <input
                placeholder="Ex: 01"
                value={issueNumber}
                onChange={(e) => setIssueNumber(e.target.value)}
              />
            </div>

            <div className="field full">
              <label>Subtítulo / História</label>
              <input
                placeholder="Ex: Aventura no Parque"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Autor / Desenhista</label>
              <input
                placeholder="Ex: Mauricio de Sousa"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Editora</label>
              <input
                placeholder="Ex: Panini / Abril"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Gênero</label>
              <select value={genre} onChange={(e) => setGenre(e.target.value)}>
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>Ano & Direção</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  style={{ width: 92 }}
                />
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as ReadingDirection)}
                  style={{ flex: 1 }}
                >
                  <option value="ltr">Ocidental (E→D)</option>
                  <option value="rtl">Mangá (D→E)</option>
                </select>
              </div>
            </div>

            {collections.length > 0 && (
              <div className="field full">
                <label>Adicionar às Coleções</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {collections.map((col) => {
                    const active = selectedCols.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        className={`chip ${active ? 'active' : ''}`}
                        onClick={() =>
                          setSelectedCols((prev) =>
                            prev.includes(col.id) ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                          )
                        }
                      >
                        {col.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="field full">
              <label>Sinopse</label>
              <textarea
                rows={2}
                placeholder="Resumo breve da história..."
                value={synopsis}
                onChange={(e) => setSynopsis(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer" style={{ margin: '6px -22px -22px' }}>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={loading || pages.length === 0}>
              <Upload size={15} />
              Adicionar à Estante
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
