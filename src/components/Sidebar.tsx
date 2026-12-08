import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  FolderPlus,
  Globe,
  Heart,
  Library,
  PenTool,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Collection, Comic, FilterState } from '../types';

interface SidebarProps {
  comics: Comic[];
  collections: Collection[];
  filter: FilterState;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: FilterState['section'], collectionId?: string | null) => void;
  onOpenImport: () => void;
  onCreateCollection: (name: string, color: string) => void;
  onDeleteCollection: (id: string) => void;
}

const COLLECTION_COLORS = ['#E63946', '#2563EB', '#16A34A', '#D97706', '#7C3AED', '#EC4899'];

export const Sidebar: React.FC<SidebarProps> = ({
  comics,
  collections,
  filter,
  mobileOpen,
  onCloseMobile,
  onSelectSection,
  onOpenImport,
  onCreateCollection,
  onDeleteCollection,
}) => {
  const [creatingCol, setCreatingCol] = useState(false);
  const [colName, setColName] = useState('');
  const [colColor, setColColor] = useState(COLLECTION_COLORS[0]);

  const readingCount = comics.filter((c) => c.status === 'reading').length;
  const favCount = comics.filter((c) => c.favorite).length;
  const completedCount = comics.filter((c) => c.status === 'completed').length;
  const unreadCount = comics.filter((c) => c.status === 'unread').length;

  const totalPagesRead = comics.reduce((acc, c) => {
    if (c.status === 'completed') return acc + c.pageCount;
    if (c.status === 'reading') return acc + c.currentPage + 1;
    return acc;
  }, 0);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!colName.trim()) return;
    onCreateCollection(colName.trim(), colColor);
    setColName('');
    setCreatingCol(false);
  };

  return (
    <>
      {mobileOpen && <div className="sidebar-backdrop" onClick={onCloseMobile} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-logo" aria-hidden="true">
            HQ
          </div>
          <div>
            <h1 className="brand-title">GIBITECA</h1>
            <div className="brand-sub">Banca Virtual</div>
          </div>
          {mobileOpen && (
            <button
              className="btn-ghost"
              style={{ marginLeft: 'auto' }}
              onClick={onCloseMobile}
              aria-label="Fechar menu"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            className="btn-primary"
            style={{ background: 'var(--yellow)', color: '#18181b' }}
            onClick={() => {
              onSelectSection('studio', null);
              onCloseMobile();
            }}
          >
            <PenTool size={17} />
            Criar História & Gibi
          </button>

          <button className="btn-secondary" onClick={onOpenImport}>
            <Plus size={16} />
            Importar Gibi (.cbz / Imagens)
          </button>
        </div>

        <nav className="nav-group" aria-label="Estantes">
          <div className="nav-label">Minha Estante</div>
          <button
            className={`nav-item ${filter.section === 'all' ? 'active' : ''}`}
            onClick={() => {
              onSelectSection('all', null);
              onCloseMobile();
            }}
          >
            <Library size={17} />
            Todos os Gibis
            <span className="nav-count">{comics.length}</span>
          </button>

          <button
            className={`nav-item ${filter.section === 'continue' ? 'active' : ''}`}
            onClick={() => {
              onSelectSection('continue', null);
              onCloseMobile();
            }}
          >
            <BookOpen size={17} />
            Continuar Lendo
            <span className="nav-count">{readingCount}</span>
          </button>

          <button
            className={`nav-item ${filter.section === 'favorites' ? 'active' : ''}`}
            onClick={() => {
              onSelectSection('favorites', null);
              onCloseMobile();
            }}
          >
            <Heart size={17} />
            Favoritos
            <span className="nav-count">{favCount}</span>
          </button>

          <button
            className={`nav-item ${filter.section === 'unread' ? 'active' : ''}`}
            onClick={() => {
              onSelectSection('unread', null);
              onCloseMobile();
            }}
          >
            <Clock size={17} />
            Quero Ler
            <span className="nav-count">{unreadCount}</span>
          </button>

          <button
            className={`nav-item ${filter.section === 'completed' ? 'active' : ''}`}
            onClick={() => {
              onSelectSection('completed', null);
              onCloseMobile();
            }}
          >
            <CheckCircle2 size={17} />
            Lidos
            <span className="nav-count">{completedCount}</span>
          </button>

          <button
            className={`nav-item ${filter.section === 'studio' ? 'active' : ''}`}
            onClick={() => {
              onSelectSection('studio', null);
              onCloseMobile();
            }}
          >
            <PenTool size={17} />
            Estúdio de Gibis
            <span className="nav-count">Criar</span>
          </button>

          <button
            className={`nav-item ${filter.section === 'explore' ? 'active' : ''}`}
            onClick={() => {
              onSelectSection('explore', null);
              onCloseMobile();
            }}
          >
            <Globe size={17} />
            Explorar Banca Pública
            <span className="nav-count" style={{ background: 'var(--accent)', color: '#fff' }}>
              Online
            </span>
          </button>
        </nav>

        <div className="nav-group">
          <div className="nav-label">
            <span>Coleções</span>
            <button
              className="btn-ghost"
              style={{ padding: '2px 5px' }}
              title="Nova coleção"
              onClick={() => setCreatingCol((v) => !v)}
            >
              <FolderPlus size={15} />
            </button>
          </div>

          {creatingCol && (
            <form
              onSubmit={handleCreateSubmit}
              style={{
                background: 'var(--bg)',
                border: '2px solid var(--border)',
                borderRadius: 10,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                marginBottom: 6,
              }}
            >
              <input
                type="text"
                placeholder="Nome da coleção..."
                value={colName}
                onChange={(e) => setColName(e.target.value)}
                autoFocus
                style={{
                  background: 'var(--surface)',
                  border: '1.5px solid var(--border)',
                  borderRadius: 6,
                  padding: '6px 8px',
                  fontSize: 13,
                }}
              />
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {COLLECTION_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setColColor(color)}
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      background: color,
                      border: colColor === color ? '2.5px solid var(--ink)' : '1.5px solid #18181b',
                      transform: colColor === color ? 'scale(1.15)' : 'none',
                    }}
                    aria-label={`Cor ${color}`}
                  />
                ))}
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ marginLeft: 'auto', padding: '4px 10px', fontSize: 12 }}
                >
                  Criar
                </button>
              </div>
            </form>
          )}

          {collections.map((col) => {
            const count = comics.filter((c) => c.collectionIds.includes(col.id)).length;
            const isActive = filter.section === 'collection' && filter.collectionId === col.id;
            return (
              <div key={col.id} style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <button
                  className={`nav-item ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    onSelectSection('collection', col.id);
                    onCloseMobile();
                  }}
                >
                  <span className="collection-dot" style={{ background: col.color }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {col.name}
                  </span>
                  <span className="nav-count">{count}</span>
                </button>
                <button
                  className="btn-ghost"
                  style={{ padding: 5, opacity: 0.6 }}
                  title="Remover coleção"
                  onClick={() => onDeleteCollection(col.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>

        <div className="sidebar-stats">
          <div className="stat-box">
            <span className="stat-value">{totalPagesRead}</span>
            <span className="stat-caption">Páginas lidas</span>
          </div>
          <div className="stat-box">
            <span className="stat-value" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {completedCount}/{comics.length}
              <Sparkles size={14} color="#f59e0b" />
            </span>
            <span className="stat-caption">Concluídos</span>
          </div>
        </div>
      </aside>
    </>
  );
};
