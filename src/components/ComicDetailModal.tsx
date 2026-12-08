import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  Edit3,
  ExternalLink,
  Heart,
  PenTool,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Collection, Comic, ReadingStatus } from '../types';
import { getArchiveItemUrl } from '../utils/archiveApi';

interface ComicDetailModalProps {
  comic: Comic;
  collections: Collection[];
  onClose: () => void;
  onRead: (comic: Comic, startPage?: number) => void;
  onEditInStudio?: (comic: Comic) => void;
  onUpdate: (updated: Comic) => void;
  onDelete: (id: string) => void;
}

export const ComicDetailModal: React.FC<ComicDetailModalProps> = ({
  comic,
  collections,
  onClose,
  onRead,
  onEditInStudio,
  onUpdate,
  onDelete,
}) => {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [series, setSeries] = useState(comic.series);
  const [subtitle, setSubtitle] = useState(comic.subtitle || comic.title);
  const [issueNumber, setIssueNumber] = useState(comic.issueNumber);
  const [author, setAuthor] = useState(comic.author);
  const [publisher, setPublisher] = useState(comic.publisher);
  const [year, setYear] = useState(String(comic.year));
  const [genre, setGenre] = useState(comic.genre);
  const [synopsis, setSynopsis] = useState(comic.synopsis);
  const [notes, setNotes] = useState(comic.notes);

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate({
      ...comic,
      series: series.trim() || comic.series,
      subtitle: subtitle.trim() || comic.subtitle,
      title: `${series.trim() || comic.series} — ${subtitle.trim() || comic.title}`,
      issueNumber: issueNumber.trim() || '1',
      author: author.trim() || 'Autor Desconhecido',
      publisher: publisher.trim() || 'Independente',
      year: Number(year) || comic.year,
      genre: genre.trim() || 'Aventura',
      synopsis: synopsis.trim(),
      notes,
    });
    setEditing(false);
  };

  const toggleCollection = (colId: string) => {
    const exists = comic.collectionIds.includes(colId);
    const nextIds = exists
      ? comic.collectionIds.filter((id) => id !== colId)
      : [...comic.collectionIds, colId];
    onUpdate({ ...comic, collectionIds: nextIds });
  };

  const setStatus = (status: ReadingStatus) => {
    onUpdate({
      ...comic,
      status,
      currentPage: status === 'completed' ? comic.pageCount - 1 : status === 'unread' ? 0 : comic.currentPage,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {comic.series} #{comic.issueNumber}
          </h2>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="btn-secondary"
              style={{ padding: '6px 10px' }}
              onClick={() => setEditing((v) => !v)}
            >
              <Edit3 size={14} />
              {editing ? 'Cancelar Edição' : 'Editar'}
            </button>
            <button className="btn-ghost" onClick={onClose} aria-label="Fechar">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {editing ? (
            <form id="edit-comic-form" onSubmit={handleSaveEdit} className="form-grid">
              <div className="field">
                <label>Série / Coleção</label>
                <input value={series} onChange={(e) => setSeries(e.target.value)} required />
              </div>
              <div className="field">
                <label>Edição (Nº)</label>
                <input value={issueNumber} onChange={(e) => setIssueNumber(e.target.value)} />
              </div>
              <div className="field full">
                <label>Título da História</label>
                <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} required />
              </div>
              <div className="field">
                <label>Autor / Artista</label>
                <input value={author} onChange={(e) => setAuthor(e.target.value)} />
              </div>
              <div className="field">
                <label>Editora</label>
                <input value={publisher} onChange={(e) => setPublisher(e.target.value)} />
              </div>
              <div className="field">
                <label>Ano</label>
                <input type="number" value={year} onChange={(e) => setYear(e.target.value)} />
              </div>
              <div className="field">
                <label>Gênero</label>
                <input value={genre} onChange={(e) => setGenre(e.target.value)} />
              </div>
              <div className="field full">
                <label>Sinopse</label>
                <textarea rows={3} value={synopsis} onChange={(e) => setSynopsis(e.target.value)} />
              </div>
            </form>
          ) : (
            <>
              <div className="detail-top">
                <img src={comic.coverUrl} alt={`Capa de ${comic.title}`} className="detail-cover" />

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <h3
                      style={{
                        fontFamily: 'var(--font-heading)',
                        fontSize: 22,
                        fontWeight: 800,
                        margin: '0 0 6px',
                      }}
                    >
                      {comic.subtitle || comic.title}
                    </h3>
                    <div style={{ fontSize: 13.5, color: 'var(--ink-muted)', fontWeight: 600 }}>
                      {comic.author} • {comic.publisher} • {comic.year} • {comic.pageCount} páginas
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button className="btn-primary" onClick={() => onRead(comic)}>
                      <BookOpen size={16} />
                      {comic.status === 'reading'
                        ? `Continuar (Pág. ${comic.currentPage + 1})`
                        : 'Ler Gibi'}
                    </button>

                    <button
                      className="btn-secondary"
                      onClick={() => onUpdate({ ...comic, favorite: !comic.favorite })}
                      style={{ color: comic.favorite ? 'var(--accent)' : undefined }}
                    >
                      <Heart size={15} fill={comic.favorite ? 'currentColor' : 'none'} />
                      {comic.favorite ? 'Favoritado' : 'Favoritar'}
                    </button>

                    {comic.studioProject && onEditInStudio && (
                      <button
                        className="btn-secondary"
                        onClick={() => onEditInStudio(comic)}
                      >
                        <PenTool size={14} />
                        Editar no Estúdio
                      </button>
                    )}

                    {comic.archiveId && (
                      <a
                        href={getArchiveItemUrl(comic.archiveId)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-ghost"
                        style={{ textDecoration: 'none' }}
                      >
                        <ExternalLink size={14} />
                        Internet Archive
                      </a>
                    )}
                  </div>

                  {/* Status + Rating */}
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {(['unread', 'reading', 'completed'] as ReadingStatus[]).map((st) => (
                        <button
                          key={st}
                          className={`chip ${comic.status === st ? 'active' : ''}`}
                          onClick={() => setStatus(st)}
                        >
                          {st === 'unread' ? 'Quero Ler' : st === 'reading' ? 'Lendo' : 'Lido'}
                        </button>
                      ))}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          onClick={() => onUpdate({ ...comic, rating: star })}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            padding: 2,
                            color: '#f59e0b',
                          }}
                          title={`Dar ${star} estrelas`}
                        >
                          <Star size={19} fill={star <= comic.rating ? 'currentColor' : 'none'} />
                        </button>
                      ))}
                    </div>
                  </div>

                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--ink)' }}>
                    {comic.synopsis || 'Sem sinopse cadastrada.'}
                  </p>

                  <div className="tag-list">
                    <span className="tag-badge">{comic.genre}</span>
                    <span className="tag-badge">
                      {comic.direction === 'rtl' ? 'Leitura Mangá (D→E)' : 'Leitura Ocidental (E→D)'}
                    </span>
                    {comic.tags.map((tag) => (
                      <span key={tag} className="tag-badge">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Collections Assignment */}
              {collections.length > 0 && (
                <div className="field">
                  <label>Coleções</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {collections.map((col) => {
                      const active = comic.collectionIds.includes(col.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          className={`chip ${active ? 'active' : ''}`}
                          onClick={() => toggleCollection(col.id)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <span className="collection-dot" style={{ background: col.color }} />
                          {col.name}
                          {active && <Check size={13} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Bookmarks */}
              {comic.bookmarks.length > 0 && (
                <div className="field">
                  <label>Páginas Marcadas ({comic.bookmarks.length})</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {comic.bookmarks.map((bm) => (
                      <button
                        key={bm.page}
                        className="btn-secondary"
                        style={{ padding: '6px 11px', fontSize: 12.5 }}
                        onClick={() => onRead(comic, bm.page)}
                      >
                        <Bookmark size={13} color="var(--accent)" fill="var(--accent)" />
                        Página {bm.page + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Personal Reader Notes */}
              <div className="field">
                <label>Anotações do Colecionador</label>
                <textarea
                  rows={2}
                  placeholder="Escreva uma nota sobre esta edição, estado da revista ou cena favorita..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onBlur={() => {
                    if (notes !== comic.notes) {
                      onUpdate({ ...comic, notes });
                    }
                  }}
                />
              </div>
            </>
          )}
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          {!editing ? (
            confirmDelete ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
                  Remover este gibi da estante?
                </span>
                <button
                  className="btn-primary"
                  style={{ padding: '6px 12px', fontSize: 12.5 }}
                  onClick={() => onDelete(comic.id)}
                >
                  Sim, remover
                </button>
                <button
                  className="btn-ghost"
                  style={{ padding: '6px 10px' }}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <button
                className="btn-ghost"
                style={{ color: 'var(--accent)' }}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={15} />
                Excluir da Biblioteca
              </button>
            )
          ) : (
            <span />
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            {editing ? (
              <button type="submit" form="edit-comic-form" className="btn-primary">
                <Check size={16} />
                Salvar Alterações
              </button>
            ) : (
              <button className="btn-secondary" onClick={onClose}>
                Fechar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
