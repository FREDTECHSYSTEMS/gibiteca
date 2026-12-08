import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Globe, Loader2, Plus, Search } from 'lucide-react';
import { ArchiveSearchResult, Comic } from '../types';
import { searchArchiveComics } from '../utils/archiveApi';

interface ArchiveBrowserProps {
  existingArchiveIds: Set<string>;
  onAddComic: (comic: Comic, openImmediately?: boolean) => void;
}

type CategoryKey = 'all' | 'brazil' | 'golden-age' | 'humor' | 'classics';

const CATEGORIES: { key: CategoryKey; label: string }[] = [
  { key: 'all', label: 'Destaques Era de Ouro' },
  { key: 'brazil', label: 'Brasil Histórico' },
  { key: 'golden-age', label: 'Super-Heróis (1938–1956)' },
  { key: 'humor', label: 'Humor & Cartum' },
  { key: 'classics', label: 'Clássicos Ilustrados' },
];

export const ArchiveBrowser: React.FC<ArchiveBrowserProps> = ({
  existingArchiveIds,
  onAddComic,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryKey>('all');
  const [results, setResults] = useState<ArchiveSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runSearch = async (searchQuery: string, cat: CategoryKey) => {
    setLoading(true);
    setError('');
    try {
      const items = await searchArchiveComics(searchQuery, cat);
      setResults(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao buscar no Internet Archive.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runSearch('', category);
  }, [category]);

  const toComic = (item: ArchiveSearchResult): Comic => ({
    id: `ia-${item.identifier}`,
    archiveId: item.identifier,
    title: item.title,
    subtitle: item.title,
    series: item.title.split('#')[0].split('(')[0].trim() || item.title,
    issueNumber: item.title.match(/#?(\d+)/)?.[1] ?? '01',
    author: item.creator || 'Acervo Público',
    publisher: 'Internet Archive (Domínio Público)',
    year: item.year || 1945,
    genre: category === 'brazil' ? 'Clássico Brasileiro' : category === 'humor' ? 'Humor' : 'Era de Ouro',
    language: item.language,
    tags: ['internet archive', 'domínio público'],
    synopsis: `Revista em quadrinhos digitalizada disponível gratuitamente no acervo público do Internet Archive (${item.identifier}).`,
    coverUrl: item.coverUrl,
    pages: [],
    pageCount: item.imagecount || 32,
    currentPage: 0,
    status: 'unread',
    favorite: false,
    rating: 0,
    direction: 'ltr',
    bookmarks: [],
    notes: '',
    collectionIds: [],
    addedAt: Date.now(),
    lastReadAt: null,
    sourceType: 'archive',
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header Banner */}
      <div className="hero-banner" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="hero-eyebrow">
              <Globe size={12} />
              Acervo Público Digitalizado (Internet Archive)
            </div>
            <h2 className="hero-title" style={{ marginBottom: 2 }}>
              Banca Pública de Gibis Verdadeiros
            </h2>
            <p className="hero-meta" style={{ margin: 0 }}>
              Pesquise e leia revistas em quadrinhos reais escaneadas em domínio público — sem sair da sua Gibiteca.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query, category);
          }}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
        >
          <div className="search-wrap" style={{ maxWidth: 'none', flex: 1 }}>
            <Search size={17} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Ex: Tico-Tico, Captain Marvel, Plastic Man, Felix, Blue Beetle, Daredevil..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? <Loader2 size={16} className="spin" /> : <Search size={16} />}
            Buscar no Acervo
          </button>
        </form>

        <div className="genre-chips">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              className={`chip ${category === c.key ? 'active' : ''}`}
              onClick={() => setCategory(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          style={{
            background: 'var(--accent-soft)',
            border: '2px solid var(--accent)',
            color: 'var(--accent)',
            borderRadius: 12,
            padding: 14,
            fontWeight: 700,
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="empty-state">
          <Loader2 size={34} className="spin" color="var(--accent)" />
          <strong>Buscando gibis digitalizados no Internet Archive...</strong>
        </div>
      ) : results.length === 0 ? (
        <div className="empty-state">
          <strong>Nenhum gibi encontrado para essa busca.</strong>
          <span style={{ color: 'var(--ink-muted)', fontSize: 13.5 }}>
            Tente outro termo em português ou inglês (ex: Whiz Comics, Plastic Man, Felix, Tico-Tico).
          </span>
        </div>
      ) : (
        <section className="comic-grid" aria-label="Resultados do acervo público">
          {results.map((item) => {
            const alreadyInShelf = existingArchiveIds.has(item.identifier);
            return (
              <article key={item.identifier} className="comic-card">
                <div
                  className="comic-cover-wrap"
                  onClick={() => onAddComic(toComic(item), true)}
                >
                  <img
                    src={item.coverUrl}
                    alt={`Capa de ${item.title}`}
                    className="comic-cover-img"
                    loading="lazy"
                  />
                  <div className="cover-top-badges">
                    <span className="status-pill unread">{item.year || 'Clássico'}</span>
                  </div>
                  <div className="cover-hover-cta">
                    <span className="btn-primary" style={{ pointerEvents: 'none' }}>
                      <BookOpen size={15} />
                      Ler Agora
                    </span>
                  </div>
                </div>

                <div className="comic-card-body">
                  <div className="comic-series-line">
                    <span>DOMÍNIO PÚBLICO</span>
                    <span style={{ color: 'var(--ink-faint)' }}>
                      {item.imagecount > 0 ? `${item.imagecount} págs` : 'HQ Real'}
                    </span>
                  </div>
                  <h3
                    className="comic-card-title"
                    onClick={() => onAddComic(toComic(item), true)}
                    title={item.title}
                  >
                    {item.title}
                  </h3>
                  <div className="comic-card-meta">{item.creator}</div>

                  <div className="comic-card-footer">
                    {alreadyInShelf ? (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 12,
                          fontWeight: 800,
                          color: 'var(--green)',
                        }}
                      >
                        <Check size={14} />
                        Na Estante
                      </span>
                    ) : (
                      <button
                        className="btn-secondary"
                        style={{ padding: '5px 10px', fontSize: 12 }}
                        onClick={() => onAddComic(toComic(item), false)}
                      >
                        <Plus size={13} />
                        Salvar
                      </button>
                    )}

                    <button
                      className="btn-primary"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => onAddComic(toComic(item), true)}
                    >
                      <BookOpen size={13} />
                      Ler
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
