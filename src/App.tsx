import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  LayoutGrid,
  List,
  Menu,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { Collection, Comic, FilterState, SortOption, StudioProject, ThemeMode, ViewMode } from './types';
import { createRealPublicDomainComics, DEFAULT_COLLECTIONS } from './data/realComics';
import {
  deleteCollection,
  deleteComic,
  getAllCollections,
  getAllComics,
  saveAllCollections,
  saveAllComics,
  saveCollection,
  saveComic,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { ComicCard } from './components/ComicCard';
import { ComicListRow } from './components/ComicListRow';
import { ComicReader } from './components/ComicReader';
import { ComicDetailModal } from './components/ComicDetailModal';
import { ImportModal } from './components/ImportModal';
import { ArchiveBrowser } from './components/ArchiveBrowser';
import { ComicStudio } from './components/ComicStudio';

export const App: React.FC = () => {
  const [comics, setComics] = useState<Comic[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('gibiteca-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [filter, setFilter] = useState<FilterState>({
    search: '',
    section: 'all',
    collectionId: null,
    genre: 'Todos',
    sortBy: 'recent',
  });

  const [activeReader, setActiveReader] = useState<{ comicId: string; startPage?: number } | null>(null);
  const [detailComicId, setDetailComicId] = useState<string | null>(null);
  const [editingStudioProject, setEditingStudioProject] = useState<StudioProject | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('gibiteca-theme', theme);
  }, [theme]);

  // Load or seed IndexedDB (migrating old fictional sample-* comics to real public domain gibis)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        let storedComics = await getAllComics();
        let storedCols = await getAllCollections();

        const hasOnlyLegacySamples =
          storedComics.length > 0 && storedComics.every((c) => c.id.startsWith('sample-'));
        const hasLegacySamples = storedComics.some((c) => c.id.startsWith('sample-'));

        if (storedComics.length === 0 || hasLegacySamples) {
          // Remove legacy demo comics and keep any user-imported comics
          const userImported = storedComics.filter((c) => !c.id.startsWith('sample-'));
          for (const legacy of storedComics.filter((c) => c.id.startsWith('sample-'))) {
            await deleteComic(legacy.id);
          }

          const realCatalog = createRealPublicDomainComics();
          const existingIds = new Set(userImported.map((c) => c.id));
          const merged = [
            ...userImported,
            ...realCatalog.filter((c) => !existingIds.has(c.id)),
          ];
          await saveAllComics(merged);
          storedComics = merged;
        }

        if (storedCols.length === 0 || hasOnlyLegacySamples) {
          for (const col of storedCols) {
            if (col.id.startsWith('col-')) await deleteCollection(col.id);
          }
          storedCols = DEFAULT_COLLECTIONS;
          await saveAllCollections(storedCols);
        }

        if (mounted) {
          setComics(storedComics);
          setCollections(storedCols);
        }
      } catch {
        if (mounted) {
          setComics(createRealPublicDomainComics());
          setCollections(DEFAULT_COLLECTIONS);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleUpdateComic = useCallback((updated: Comic) => {
    setComics((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    saveComic(updated).catch(() => {});
  }, []);

  const handleToggleFavorite = useCallback(
    (comic: Comic) => {
      const updated = { ...comic, favorite: !comic.favorite };
      handleUpdateComic(updated);
      notify(updated.favorite ? `"${comic.series}" adicionado aos favoritos!` : 'Removido dos favoritos');
    },
    [handleUpdateComic, notify]
  );

  const handleImportComplete = useCallback(
    (newComic: Comic) => {
      setComics((prev) => [newComic, ...prev]);
      saveComic(newComic).catch(() => {});
      setImportOpen(false);
      notify(`"${newComic.series} #${newComic.issueNumber}" adicionado à estante!`);
    },
    [notify]
  );

  const handleDeleteComic = useCallback(
    (id: string) => {
      setComics((prev) => prev.filter((c) => c.id !== id));
      deleteComic(id).catch(() => {});
      setDetailComicId(null);
      notify('Gibi removido da biblioteca.');
    },
    [notify]
  );

  const handleCreateCollection = useCallback(
    (name: string, color: string) => {
      const col: Collection = {
        id: `col-${Date.now()}`,
        name,
        color,
        icon: '📚',
      };
      setCollections((prev) => [...prev, col]);
      saveCollection(col).catch(() => {});
      notify(`Coleção "${name}" criada!`);
    },
    [notify]
  );

  const handleDeleteCollection = useCallback(
    (id: string) => {
      setCollections((prev) => prev.filter((c) => c.id !== id));
      deleteCollection(id).catch(() => {});
      setComics((prev) =>
        prev.map((comic) => {
          if (!comic.collectionIds.includes(id)) return comic;
          const updated = {
            ...comic,
            collectionIds: comic.collectionIds.filter((cid) => cid !== id),
          };
          saveComic(updated).catch(() => {});
          return updated;
        })
      );
      if (filter.section === 'collection' && filter.collectionId === id) {
        setFilter((f) => ({ ...f, section: 'all', collectionId: null }));
      }
      notify('Coleção removida.');
    },
    [filter.section, filter.collectionId, notify]
  );

  const genres = useMemo(() => {
    const set = new Set<string>();
    comics.forEach((c) => {
      if (c.genre) set.add(c.genre);
    });
    return ['Todos', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'))];
  }, [comics]);

  const continueReadingHero = useMemo(() => {
    const inProgress = comics
      .filter((c) => c.status === 'reading')
      .sort((a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt));
    return inProgress[0] ?? null;
  }, [comics]);

  const filteredComics = useMemo(() => {
    const query = filter.search.trim().toLowerCase();

    const list = comics.filter((c) => {
      if (filter.section === 'continue' && c.status !== 'reading') return false;
      if (filter.section === 'favorites' && !c.favorite) return false;
      if (filter.section === 'completed' && c.status !== 'completed') return false;
      if (filter.section === 'unread' && c.status !== 'unread') return false;
      if (filter.section === 'collection' && filter.collectionId && !c.collectionIds.includes(filter.collectionId)) {
        return false;
      }

      if (filter.genre !== 'Todos' && c.genre !== filter.genre) return false;

      if (query) {
        const hay = `${c.title} ${c.series} ${c.subtitle ?? ''} ${c.author} ${c.publisher} ${c.genre} ${c.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      switch (filter.sortBy) {
        case 'title':
          return a.title.localeCompare(b.title, 'pt-BR');
        case 'year':
          return b.year - a.year;
        case 'rating':
          return b.rating - a.rating || b.addedAt - a.addedAt;
        case 'progress': {
          const pa = a.status === 'completed' ? 1 : a.currentPage / Math.max(1, a.pageCount);
          const pb = b.status === 'completed' ? 1 : b.currentPage / Math.max(1, b.pageCount);
          return pb - pa;
        }
        case 'recent':
        default:
          return (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt);
      }
    });
  }, [comics, filter]);

  const sectionTitle = useMemo(() => {
    switch (filter.section) {
      case 'continue':
        return 'Continuar Lendo';
      case 'favorites':
        return 'Gibis Favoritos';
      case 'completed':
        return 'Gibis Concluídos';
      case 'unread':
        return 'Quero Ler';
      case 'collection': {
        const col = collections.find((c) => c.id === filter.collectionId);
        return col ? `Coleção: ${col.name}` : 'Coleção';
      }
      default:
        return 'Estante Completa';
    }
  }, [filter.section, filter.collectionId, collections]);

  const activeReaderComic = useMemo(
    () => (activeReader ? comics.find((c) => c.id === activeReader.comicId) ?? null : null),
    [activeReader, comics]
  );

  const detailComic = useMemo(
    () => (detailComicId ? comics.find((c) => c.id === detailComicId) ?? null : null),
    [detailComicId, comics]
  );

  const handleOpenReader = useCallback((comic: Comic, startPage?: number) => {
    setDetailComicId(null);
    setActiveReader({ comicId: comic.id, startPage });
  }, []);

  const existingArchiveIds = useMemo(() => {
    const s = new Set<string>();
    comics.forEach((c) => {
      if (c.archiveId) s.add(c.archiveId);
    });
    return s;
  }, [comics]);

  const handleAddArchiveComic = useCallback(
    (newComic: Comic, openImmediately = false) => {
      const existing = comics.find(
        (c) => c.id === newComic.id || (newComic.archiveId && c.archiveId === newComic.archiveId)
      );
      if (existing) {
        if (openImmediately) {
          handleOpenReader(existing);
        } else {
          notify(`"${existing.series}" já está na sua estante!`);
        }
        return;
      }

      setComics((prev) => [newComic, ...prev]);
      saveComic(newComic).catch(() => {});
      notify(`"${newComic.title}" adicionado à estante!`);
      if (openImmediately) {
        setActiveReader({ comicId: newComic.id });
      }
    },
    [comics, handleOpenReader, notify]
  );

  const handlePublishStudioComic = useCallback(
    (published: Comic, openReader: boolean) => {
      setComics((prev) => {
        const exists = prev.some((c) => c.id === published.id);
        return exists
          ? prev.map((c) => (c.id === published.id ? published : c))
          : [published, ...prev];
      });
      saveComic(published).catch(() => {});
      notify(`"${published.series} #${published.issueNumber}" publicado na sua estante!`);
      if (openReader) {
        setActiveReader({ comicId: published.id, startPage: 0 });
      } else {
        setFilter((prev) => ({ ...prev, section: 'all', collectionId: null }));
      }
    },
    [notify]
  );

  const handleEditComicInStudio = useCallback((comic: Comic) => {
    if (!comic.studioProject) return;
    setDetailComicId(null);
    setEditingStudioProject({ ...comic.studioProject, comicId: comic.id });
    setFilter((prev) => ({ ...prev, section: 'studio', collectionId: null }));
  }, []);

  return (
    <div className="app-shell">
      <Sidebar
        comics={comics}
        collections={collections}
        filter={filter}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectSection={(section, collectionId = null) =>
          setFilter((prev) => ({ ...prev, section, collectionId }))
        }
        onOpenImport={() => {
          setMobileMenuOpen(false);
          setImportOpen(true);
        }}
        onCreateCollection={handleCreateCollection}
        onDeleteCollection={handleDeleteCollection}
      />

      <div className="main-content">
        {/* Sticky Top Bar */}
        <header className="topbar">
          <button
            className="btn-secondary mobile-menu-btn"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menu"
          >
            <Menu size={18} />
          </button>

          <div className="search-wrap">
            <Search size={17} className="search-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Buscar por título, série, autor, editora ou tag..."
              value={filter.search}
              onChange={(e) => setFilter((prev) => ({ ...prev, search: e.target.value }))}
            />
            {filter.search && (
              <button
                className="search-clear"
                onClick={() => setFilter((prev) => ({ ...prev, search: '' }))}
                aria-label="Limpar busca"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="topbar-controls">
            <select
              className="select-pill"
              aria-label="Ordenar gibis"
              value={filter.sortBy}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, sortBy: e.target.value as SortOption }))
              }
            >
              <option value="recent">Recentes</option>
              <option value="title">Título (A–Z)</option>
              <option value="year">Ano (Mais novo)</option>
              <option value="rating">Melhor Avaliados</option>
              <option value="progress">Progresso</option>
            </select>

            <div className="view-toggle" role="group" aria-label="Modo de visualização">
              <button
                className={viewMode === 'grid' ? 'active' : ''}
                onClick={() => setViewMode('grid')}
                title="Grade de capas"
              >
                <LayoutGrid size={17} />
              </button>
              <button
                className={viewMode === 'list' ? 'active' : ''}
                onClick={() => setViewMode('list')}
                title="Lista de catálogo"
              >
                <List size={17} />
              </button>
            </div>

            <button
              className="btn-secondary"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              title={theme === 'light' ? 'Mudar para Modo Noturno' : 'Mudar para Modo Papel Jornal'}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              <span className="list-hide-mobile">{theme === 'light' ? 'Noturno' : 'Claro'}</span>
            </button>
          </div>
        </header>

        <main className="content-body">
          {filter.section === 'studio' ? (
            <ComicStudio
              initialProject={editingStudioProject}
              onPublish={handlePublishStudioComic}
              onNotify={notify}
            />
          ) : filter.section === 'explore' ? (
            <ArchiveBrowser
              existingArchiveIds={existingArchiveIds}
              onAddComic={handleAddArchiveComic}
            />
          ) : (
            <>
              {/* Continue Reading Hero Banner */}
              {filter.section === 'all' && !filter.search && filter.genre === 'Todos' && continueReadingHero && (
            <section className="hero-banner" aria-label="Continuar leitura">
              <img
                src={continueReadingHero.coverUrl}
                alt={`Capa de ${continueReadingHero.title}`}
                className="hero-cover"
              />
              <div className="hero-info">
                <div className="hero-eyebrow">
                  <Sparkles size={12} />
                  Continuar Leitura
                </div>
                <h2 className="hero-title">
                  {continueReadingHero.series} #{continueReadingHero.issueNumber} —{' '}
                  {continueReadingHero.subtitle || continueReadingHero.title}
                </h2>
                <p className="hero-meta">
                  {continueReadingHero.author} • {continueReadingHero.publisher} •{' '}
                  {continueReadingHero.genre}
                </p>
                <div className="hero-progress-row">
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${Math.round(((continueReadingHero.currentPage + 1) / continueReadingHero.pageCount) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="progress-text">
                    Página {continueReadingHero.currentPage + 1} de {continueReadingHero.pageCount}
                  </span>
                </div>
              </div>
              <button
                className="btn-primary"
                onClick={() => handleOpenReader(continueReadingHero)}
                style={{ flexShrink: 0 }}
              >
                <BookOpen size={17} />
                Retomar Gibi
              </button>
            </section>
          )}

          {/* Section Title + Genre Filter Chips */}
          <div className="section-header">
            <h2 className="section-title">
              {sectionTitle}
              <span className="section-count-badge">{filteredComics.length}</span>
            </h2>

            <div className="genre-chips" role="tablist" aria-label="Filtrar por gênero">
              {genres.map((genre) => (
                <button
                  key={genre}
                  className={`chip ${filter.genre === genre ? 'active' : ''}`}
                  onClick={() => setFilter((prev) => ({ ...prev, genre }))}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>

          {/* Shelf Content */}
          {loading ? (
            <div className="empty-state">
              <strong>Carregando sua gibiteca...</strong>
            </div>
          ) : filteredComics.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <BookOpen size={28} />
              </div>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-heading)' }}>
                Nenhum gibi encontrado nesta estante
              </h3>
              <p style={{ margin: 0, color: 'var(--ink-muted)', maxWidth: 420, fontSize: 14 }}>
                Tente limpar os filtros de busca ou importe seus próprios arquivos <strong>.cbz</strong>,{' '}
                <strong>.zip</strong> ou páginas de imagem.
              </p>
              <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                {(filter.search || filter.genre !== 'Todos' || filter.section !== 'all') && (
                  <button
                    className="btn-secondary"
                    onClick={() =>
                      setFilter({
                        search: '',
                        section: 'all',
                        collectionId: null,
                        genre: 'Todos',
                        sortBy: 'recent',
                      })
                    }
                  >
                    Ver Todos os Gibis
                  </button>
                )}
                <button className="btn-primary" onClick={() => setImportOpen(true)}>
                  <Plus size={16} />
                  Importar Gibi
                </button>
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            <section className="comic-grid" aria-label="Grade de gibis">
              {filteredComics.map((comic) => (
                <ComicCard
                  key={comic.id}
                  comic={comic}
                  onRead={(c) => handleOpenReader(c)}
                  onSelectDetail={(c) => setDetailComicId(c.id)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </section>
          ) : (
            <section className="comic-list" aria-label="Lista de gibis">
              {filteredComics.map((comic) => (
                <ComicListRow
                  key={comic.id}
                  comic={comic}
                  onRead={(c) => handleOpenReader(c)}
                  onSelectDetail={(c) => setDetailComicId(c.id)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </section>
          )}
            </>
          )}
        </main>
      </div>

      {/* Fullscreen Comic Reader */}
      {activeReaderComic && (
        <ComicReader
          comic={activeReaderComic}
          initialPage={activeReader?.startPage}
          onClose={() => setActiveReader(null)}
          onUpdateComic={handleUpdateComic}
          onNotify={notify}
        />
      )}

      {/* Comic Detail & Edit Modal */}
      {detailComic && (
        <ComicDetailModal
          comic={detailComic}
          collections={collections}
          onClose={() => setDetailComicId(null)}
          onRead={handleOpenReader}
          onEditInStudio={handleEditComicInStudio}
          onUpdate={(updated) => {
            handleUpdateComic(updated);
            notify('Detalhes salvos!');
          }}
          onDelete={handleDeleteComic}
        />
      )}

      {/* Import CBZ / Images Modal */}
      {importOpen && (
        <ImportModal
          collections={collections}
          onClose={() => setImportOpen(false)}
          onImportComplete={handleImportComplete}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Sparkles size={16} color="#facc15" />
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
