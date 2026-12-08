import React from 'react';
import { BookOpen, Heart, Info, Star } from 'lucide-react';
import { Comic } from '../types';

interface ComicListRowProps {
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

export const ComicListRow: React.FC<ComicListRowProps> = ({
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
    <div className="comic-list-row">
      <img
        src={comic.coverUrl}
        alt={`Capa de ${comic.title}`}
        className="list-thumb"
        onClick={() => onRead(comic)}
      />

      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: 11,
            fontWeight: 800,
            color: 'var(--accent)',
            textTransform: 'uppercase',
          }}
        >
          {comic.series} #{comic.issueNumber} • {comic.genre}
        </div>
        <div
          style={{
            fontWeight: 700,
            fontSize: 15,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            cursor: 'pointer',
          }}
          onClick={() => onSelectDetail(comic)}
        >
          {comic.subtitle || comic.title}
        </div>
        <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
          {comic.author} • {comic.publisher} ({comic.year})
        </div>
      </div>

      <div className="list-hide-mobile">
        <span className={`status-pill ${comic.status}`}>{STATUS_LABELS[comic.status]}</span>
      </div>

      <div className="list-hide-mobile stars-row">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={13}
            fill={star <= comic.rating ? 'currentColor' : 'none'}
            opacity={star <= comic.rating ? 1 : 0.3}
          />
        ))}
      </div>

      <div className="list-hide-mobile">
        <div className="progress-track" style={{ height: 7, marginBottom: 4 }}>
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 700 }}>
          Pág. {comic.currentPage + 1}/{comic.pageCount} ({progressPct}%)
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          className="btn-ghost"
          onClick={() => onToggleFavorite(comic)}
          aria-label="Favoritar"
          style={{ color: comic.favorite ? 'var(--accent)' : undefined }}
        >
          <Heart size={16} fill={comic.favorite ? 'currentColor' : 'none'} />
        </button>
        <button className="btn-ghost" onClick={() => onSelectDetail(comic)} title="Detalhes">
          <Info size={16} />
        </button>
        <button className="btn-primary" style={{ padding: '7px 12px', fontSize: 12.5 }} onClick={() => onRead(comic)}>
          <BookOpen size={14} />
          Ler
        </button>
      </div>
    </div>
  );
};
