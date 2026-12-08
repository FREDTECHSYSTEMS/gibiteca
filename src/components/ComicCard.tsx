import React from 'react';
import { BookOpen, Heart, Info, Star } from 'lucide-react';
import { Comic } from '../types';

interface ComicCardProps {
  comic: Comic;
  onRead: (comic: Comic) => void;
  onSelectDetail: (comic: Comic) => void;
  onToggleFavorite: (comic: Comic) => void;
}

const STATUS_LABELS: Record<Comic['status'], string> = {
  unread: 'Novo',
  reading: 'Lendo',
  completed: 'Lido',
};

export const ComicCard: React.FC<ComicCardProps> = ({
  comic,
  onRead,
  onSelectDetail,
  onToggleFavorite,
}) => {
  const progressPct =
    comic.status === 'completed'
      ? 100
      : comic.pageCount > 1
        ? Math.round(((comic.currentPage + (comic.status === 'reading' ? 1 : 0)) / comic.pageCount) * 100)
        : 0;

  return (
    <article className="comic-card">
      <div className="comic-cover-wrap" onClick={() => onRead(comic)}>
        <img
          src={comic.coverUrl}
          alt={`Capa de ${comic.title}`}
          className="comic-cover-img"
          loading="lazy"
        />

        <div className="cover-top-badges">
          <span className={`status-pill ${comic.status}`}>{STATUS_LABELS[comic.status]}</span>
          <button
            className={`fav-icon-btn ${comic.favorite ? 'active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(comic);
            }}
            aria-label={comic.favorite ? 'Remover dos favoritos' : 'Favoritar gibi'}
            title={comic.favorite ? 'Remover dos favoritos' : 'Favoritar'}
          >
            <Heart size={15} fill={comic.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="cover-hover-cta">
          <span className="btn-primary" style={{ pointerEvents: 'none' }}>
            <BookOpen size={16} />
            {comic.status === 'reading'
              ? `Continuar (Pág. ${comic.currentPage + 1})`
              : comic.status === 'completed'
                ? 'Reler Gibi'
                : 'Ler Agora'}
          </span>
        </div>

        {progressPct > 0 && (
          <div className="cover-progress-bar" title={`${progressPct}% lido`}>
            <div className="cover-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        )}
      </div>

      <div className="comic-card-body">
        <div className="comic-series-line">
          <span>
            {comic.series} #{comic.issueNumber}
          </span>
          <span style={{ color: 'var(--ink-faint)' }}>{comic.pageCount} págs</span>
        </div>

        <h3 className="comic-card-title" onClick={() => onSelectDetail(comic)}>
          {comic.subtitle || comic.title}
        </h3>

        <div className="comic-card-meta">
          {comic.publisher} • {comic.year} • {comic.genre}
        </div>

        <div className="comic-card-footer">
          <div className="stars-row" aria-label={`Nota ${comic.rating} de 5`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={13}
                fill={star <= comic.rating ? 'currentColor' : 'none'}
                opacity={star <= comic.rating ? 1 : 0.3}
              />
            ))}
          </div>

          <button
            className="btn-ghost"
            style={{ padding: '4px 8px', fontSize: 12 }}
            onClick={() => onSelectDetail(comic)}
            title="Ver detalhes e editar"
          >
            <Info size={14} />
            Detalhes
          </button>
        </div>
      </div>
    </article>
  );
};
