import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  GalleryThumbnails,
  Loader2,
  Maximize,
  Minimize,
  RefreshCw,
  Rows3,
  Square,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Comic, ReadingDirection, ReadingMode, ZoomMode } from '../types';
import { fetchArchiveComicPages } from '../utils/archiveApi';

interface ComicReaderProps {
  comic: Comic;
  initialPage?: number;
  onClose: () => void;
  onUpdateComic: (updated: Comic) => void;
  onNotify: (msg: string) => void;
}

export const ComicReader: React.FC<ComicReaderProps> = ({
  comic,
  initialPage,
  onClose,
  onUpdateComic,
  onNotify,
}) => {
  const [pages, setPages] = useState<string[]>(comic.pages);
  const [thumbPages, setThumbPages] = useState<string[]>(comic.thumbPages ?? comic.pages);
  const [loadingManifest, setLoadingManifest] = useState<boolean>(
    comic.pages.length === 0 && Boolean(comic.archiveId)
  );
  const [manifestError, setManifestError] = useState<string>('');
  const [imgLoading, setImgLoading] = useState<boolean>(false);

  const totalPages = Math.max(1, pages.length || comic.pageCount);

  const [page, setPage] = useState<number>(() => {
    if (typeof initialPage === 'number') {
      return Math.max(0, Math.min(totalPages - 1, initialPage));
    }
    return comic.status === 'completed'
      ? 0
      : Math.max(0, Math.min(totalPages - 1, comic.currentPage));
  });

  const [mode, setMode] = useState<ReadingMode>('single');
  const [direction, setDirection] = useState<ReadingDirection>(comic.direction);
  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-height');
  const [zoomScale, setZoomScale] = useState<number>(100);
  const [showThumbs, setShowThumbs] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const comicRef = useRef(comic);
  comicRef.current = comic;

  // Load real IIIF pages on-demand for Internet Archive comics
  const loadArchivePages = useCallback(async () => {
    if (!comic.archiveId) return;
    setLoadingManifest(true);
    setManifestError('');
    try {
      const resolved = await fetchArchiveComicPages(comic.archiveId);
      setPages(resolved.pages);
      setThumbPages(resolved.thumbPages);
      const safePage = Math.min(page, Math.max(0, resolved.pageCount - 1));
      setPage(safePage);

      onUpdateComic({
        ...comicRef.current,
        pages: resolved.pages,
        thumbPages: resolved.thumbPages,
        pageCount: resolved.pageCount,
        currentPage: safePage,
      });
    } catch (err) {
      setManifestError(
        err instanceof Error ? err.message : 'Erro ao carregar páginas do Internet Archive.'
      );
    } finally {
      setLoadingManifest(false);
    }
  }, [comic.archiveId, onUpdateComic, page]);

  useEffect(() => {
    if (pages.length === 0 && comic.archiveId) {
      loadArchivePages();
    }
  }, [comic.archiveId, pages.length, loadArchivePages]);

  // Preload next 2 real scanned pages for smooth flipping
  useEffect(() => {
    if (pages.length === 0) return;
    const toPreload = [page + 1, page + 2].filter((idx) => idx >= 0 && idx < pages.length);
    toPreload.forEach((idx) => {
      const img = new Image();
      img.src = pages[idx];
    });
  }, [page, pages]);

  const isBookmarked = comic.bookmarks.some((b) => b.page === page);

  // Persist reading progress whenever page or direction changes
  useEffect(() => {
    if (pages.length === 0) return;
    const current = comicRef.current;
    const pageCount = pages.length;
    const reachedEnd = page >= pageCount - 1;
    const nextStatus = reachedEnd
      ? 'completed'
      : page > 0 || current.status === 'reading'
        ? 'reading'
        : current.status === 'completed'
          ? 'completed'
          : 'reading';

    if (
      current.currentPage !== page ||
      current.status !== nextStatus ||
      current.direction !== direction ||
      current.pageCount !== pageCount
    ) {
      onUpdateComic({
        ...current,
        pages,
        thumbPages,
        pageCount,
        currentPage: page,
        status: nextStatus,
        direction,
        lastReadAt: Date.now(),
      });
    }
  }, [page, direction, pages, thumbPages, onUpdateComic]);

  const goNext = useCallback(() => {
    const count = pages.length;
    if (count === 0) return;
    setPage((prev) => {
      if (mode === 'double') {
        if (prev === 0 && count > 1) return 1;
        return Math.min(count - 1, prev + 2);
      }
      return Math.min(count - 1, prev + 1);
    });
  }, [pages.length, mode]);

  const goPrev = useCallback(() => {
    setPage((prev) => {
      if (mode === 'double') {
        if (prev <= 1) return 0;
        return Math.max(0, prev - 2);
      }
      return Math.max(0, prev - 1);
    });
  }, [mode]);

  const goLeft = useCallback(() => {
    if (direction === 'rtl') {
      goNext();
    } else {
      goPrev();
    }
  }, [direction, goNext, goPrev]);

  const goRight = useCallback(() => {
    if (direction === 'rtl') {
      goPrev();
    } else {
      goNext();
    }
  }, [direction, goNext, goPrev]);

  const toggleBookmark = useCallback(() => {
    const current = comicRef.current;
    const exists = current.bookmarks.some((b) => b.page === page);
    const nextBookmarks = exists
      ? current.bookmarks.filter((b) => b.page !== page)
      : [
          ...current.bookmarks,
          { page, note: `Página ${page + 1}`, createdAt: Date.now() },
        ].sort((a, b) => a.page - b.page);

    onUpdateComic({ ...current, bookmarks: nextBookmarks });
    onNotify(exists ? `Marcador removido da página ${page + 1}` : `Página ${page + 1} marcada!`);
  }, [page, onUpdateComic, onNotify]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && overlayRef.current) {
        await overlayRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted environments
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    if (mode !== 'vertical' && stageRef.current) {
      stageRef.current.scrollTop = 0;
    }
  }, [page, mode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goRight();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goLeft();
      } else if (e.key === ' ') {
        if (mode !== 'vertical') {
          e.preventDefault();
          goNext();
        }
      } else if (e.key === '+' || e.key === '=') {
        setZoomMode('custom');
        setZoomScale((s) => Math.min(240, s + 20));
      } else if (e.key === '-') {
        setZoomMode('custom');
        setZoomScale((s) => Math.max(50, s - 20));
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      } else if (e.key.toLowerCase() === 'b') {
        toggleBookmark();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goLeft, goRight, goNext, mode, onClose, toggleFullscreen, toggleBookmark]);

  const displayedPages: number[] = (() => {
    if (pages.length === 0) return [];
    if (mode === 'vertical') {
      return pages.map((_, i) => i);
    }
    if (mode === 'double' && page > 0) {
      const pair = [page];
      if (page + 1 < pages.length) {
        pair.push(page + 1);
      }
      return direction === 'rtl' ? [...pair].reverse() : pair;
    }
    return [page];
  })();

  const getImageStyle = (): React.CSSProperties => {
    if (mode === 'vertical') {
      return {
        width: zoomMode === 'custom' ? `${zoomScale * 7.5}px` : 'min(860px, 92vw)',
        maxWidth: zoomMode === 'custom' ? 'none' : '100%',
        height: 'auto',
      };
    }

    if (zoomMode === 'fit-height') {
      return {
        maxHeight: showThumbs ? 'calc(100vh - 210px)' : 'calc(100vh - 132px)',
        maxWidth: mode === 'double' && displayedPages.length === 2 ? '46vw' : '90vw',
        width: 'auto',
        height: 'auto',
      };
    }

    if (zoomMode === 'fit-width') {
      return {
        width: mode === 'double' && displayedPages.length === 2 ? '45vw' : 'min(920px, 88vw)',
        height: 'auto',
      };
    }

    return {
      height: `${Math.round((zoomScale / 100) * 76)}vh`,
      width: 'auto',
      maxWidth: 'none',
    };
  };

  const pageCount = pages.length || comic.pageCount;
  const canGoLeft = direction === 'rtl' ? page < pageCount - 1 : page > 0;
  const canGoRight = direction === 'rtl' ? page > 0 : page < pageCount - 1;

  return (
    <div className="reader-overlay" ref={overlayRef} role="dialog" aria-label={`Leitor: ${comic.title}`}>
      {/* Top Floating Bar */}
      <header className="reader-topbar">
        <div className="reader-title-group">
          <button className="reader-btn" onClick={onClose} title="Voltar à estante (Esc)">
            <ArrowLeft size={16} />
            Estante
          </button>
          <div style={{ minWidth: 0 }}>
            <h2 className="reader-title">
              {comic.series} #{comic.issueNumber} — {comic.subtitle || comic.title}
            </h2>
          </div>
        </div>

        <div className="reader-toolbar">
          <button
            className={`reader-btn ${mode === 'single' ? 'active' : ''}`}
            onClick={() => setMode('single')}
            title="Página única"
          >
            <Square size={14} />
            Única
          </button>
          <button
            className={`reader-btn ${mode === 'double' ? 'active' : ''}`}
            onClick={() => setMode('double')}
            title="Página dupla (livro aberto)"
          >
            <Columns2 size={14} />
            Dupla
          </button>
          <button
            className={`reader-btn ${mode === 'vertical' ? 'active' : ''}`}
            onClick={() => setMode('vertical')}
            title="Rolagem vertical (Webtoon)"
          >
            <Rows3 size={14} />
            Vertical
          </button>

          <button
            className={`reader-btn ${direction === 'rtl' ? 'active' : ''}`}
            onClick={() => {
              const next = direction === 'ltr' ? 'rtl' : 'ltr';
              setDirection(next);
              onNotify(
                next === 'rtl' ? 'Modo Mangá: Direita → Esquerda' : 'Modo Ocidental: Esquerda → Direita'
              );
            }}
            title="Alternar direção de leitura (Ocidental / Mangá)"
          >
            <ArrowLeftRight size={14} />
            {direction === 'rtl' ? 'Mangá (D→E)' : 'Ocidental (E→D)'}
          </button>

          <button
            className="reader-btn"
            onClick={() => {
              setZoomMode('custom');
              setZoomScale((s) => Math.max(50, s - 20));
            }}
            title="Diminuir zoom (-)"
          >
            <ZoomOut size={14} />
          </button>
          <button
            className={`reader-btn ${zoomMode === 'fit-height' ? 'active' : ''}`}
            onClick={() => {
              setZoomMode((z) => (z === 'fit-height' ? 'fit-width' : 'fit-height'));
              setZoomScale(100);
            }}
            title="Alternar ajuste (Altura / Largura)"
          >
            {zoomMode === 'custom' ? `${zoomScale}%` : zoomMode === 'fit-height' ? 'Altura' : 'Largura'}
          </button>
          <button
            className="reader-btn"
            onClick={() => {
              setZoomMode('custom');
              setZoomScale((s) => Math.min(240, s + 20));
            }}
            title="Aumentar zoom (+)"
          >
            <ZoomIn size={14} />
          </button>

          <button
            className={`reader-btn ${isBookmarked ? 'active' : ''}`}
            onClick={toggleBookmark}
            title="Marcar página (B)"
          >
            <Bookmark size={14} fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>

          <button
            className={`reader-btn ${showThumbs ? 'active' : ''}`}
            onClick={() => setShowThumbs((v) => !v)}
            title="Mostrar/ocultar miniaturas"
          >
            <GalleryThumbnails size={14} />
          </button>

          <button className="reader-btn" onClick={toggleFullscreen} title="Tela cheia (F)">
            {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
          </button>
        </div>
      </header>

      {/* Main Comic Canvas */}
      <main
        ref={stageRef}
        className={`reader-stage ${mode === 'vertical' ? 'vertical' : ''}`}
        onClick={(e) => {
          if (mode === 'vertical' || loadingManifest || manifestError) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const clickX = e.clientX - rect.left;
          if (clickX < rect.width * 0.35) {
            goLeft();
          } else if (clickX > rect.width * 0.65) {
            goRight();
          }
        }}
      >
        {loadingManifest ? (
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <Loader2 size={42} className="spin" color="#facc15" />
            <div style={{ fontSize: 16, fontWeight: 700 }}>
              Carregando páginas digitalizadas reais...
            </div>
            <div style={{ fontSize: 13, color: '#a1a1aa' }}>
              Conectando ao acervo IIIF do Internet Archive
            </div>
          </div>
        ) : manifestError ? (
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, maxWidth: 420 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#fb7185' }}>{manifestError}</div>
            <button className="btn-primary" onClick={loadArchivePages}>
              <RefreshCw size={15} />
              Tentar Novamente
            </button>
          </div>
        ) : (
          <>
            {mode !== 'vertical' && (
              <>
                <button
                  className="reader-nav-zone left"
                  disabled={!canGoLeft}
                  onClick={(e) => {
                    e.stopPropagation();
                    goLeft();
                  }}
                  aria-label={direction === 'rtl' ? 'Próxima página' : 'Página anterior'}
                >
                  <ChevronLeft size={36} />
                </button>

                <button
                  className="reader-nav-zone right"
                  disabled={!canGoRight}
                  onClick={(e) => {
                    e.stopPropagation();
                    goRight();
                  }}
                  aria-label={direction === 'rtl' ? 'Página anterior' : 'Próxima página'}
                >
                  <ChevronRight size={36} />
                </button>
              </>
            )}

            {mode === 'vertical' ? (
              displayedPages.map((idx) => (
                <div key={idx} style={{ position: 'relative' }}>
                  <img
                    src={pages[idx]}
                    alt={`Página ${idx + 1}`}
                    className="reader-page-img"
                    style={getImageStyle()}
                    loading="lazy"
                    onMouseEnter={() => setPage(idx)}
                  />
                </div>
              ))
            ) : (
              <div className="reader-spread" style={{ position: 'relative' }}>
                {imgLoading && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      background: 'rgba(0,0,0,0.72)',
                      padding: '6px 10px',
                      borderRadius: 8,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      zIndex: 4,
                    }}
                  >
                    <Loader2 size={14} className="spin" />
                    Carregando página...
                  </div>
                )}
                {displayedPages.map((idx) => (
                  <img
                    key={pages[idx]}
                    src={pages[idx]}
                    alt={`Página ${idx + 1} de ${pageCount}`}
                    className="reader-page-img"
                    style={getImageStyle()}
                    draggable={false}
                    onLoadStart={() => setImgLoading(true)}
                    onLoad={() => setImgLoading(false)}
                    onError={() => setImgLoading(false)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {/* Bottom Scrubber & Filmstrip */}
      <footer className="reader-bottombar">
        <div className="reader-scrubber-row">
          <button
            className="reader-btn"
            onClick={goPrev}
            disabled={page === 0 || pages.length === 0}
            style={{ opacity: page === 0 ? 0.4 : 1 }}
          >
            <ChevronLeft size={14} />
            Anterior
          </button>

          <input
            type="range"
            className="reader-range"
            min={0}
            max={Math.max(0, pageCount - 1)}
            value={page}
            disabled={pages.length === 0}
            onChange={(e) => setPage(Number(e.target.value))}
            aria-label="Selecionar página"
          />

          <span style={{ fontSize: 13, fontWeight: 700, minWidth: 96, textAlign: 'center' }}>
            Pág. {page + 1} / {pageCount}
          </span>

          {page >= pageCount - 1 && pages.length > 0 ? (
            <button className="btn-primary" style={{ padding: '6px 12px', fontSize: 12.5 }} onClick={onClose}>
              <BookOpen size={14} />
              Concluir Leitura
            </button>
          ) : (
            <button className="reader-btn" onClick={goNext} disabled={pages.length === 0}>
              Próxima
              <ChevronRight size={14} />
            </button>
          )}
        </div>

        {showThumbs && thumbPages.length > 0 && (
          <div className="reader-thumbs">
            {thumbPages.map((src, idx) => {
              const marked = comic.bookmarks.some((b) => b.page === idx);
              return (
                <button
                  key={idx}
                  className={`reader-thumb ${displayedPages.includes(idx) && mode !== 'vertical' ? 'active' : idx === page ? 'active' : ''}`}
                  onClick={() => setPage(idx)}
                  title={`Ir para página ${idx + 1}`}
                >
                  <img src={src} alt={`Miniatura ${idx + 1}`} loading="lazy" />
                  {marked && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 2,
                        left: 2,
                        background: '#e63946',
                        color: '#fff',
                        borderRadius: 3,
                        padding: '1px 3px',
                        fontSize: 9,
                        fontWeight: 800,
                      }}
                    >
                      ★
                    </span>
                  )}
                  <span className="reader-thumb-num">{idx + 1}</span>
                </button>
              );
            })}
          </div>
        )}
      </footer>
    </div>
  );
};
