import { LIMITS, type BoardLists, type BoardSummary, type GeneralAccess } from '@syncboard/shared';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import {
  HiOutlineArrowRightOnRectangle,
  HiOutlineGlobeAlt,
  HiOutlineLockClosed,
  HiOutlineMagnifyingGlass,
  HiOutlinePlus,
  HiOutlineSquares2X2,
  HiOutlineTrash,
  HiOutlineUserGroup,
  HiXMark,
} from 'react-icons/hi2';
import { AppHeader } from '../components/AppHeader';
import { Avatar, ConfirmModal, Field, Modal, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { TEMPLATES, type TemplateId } from '../board/templates/templates';
import { api, errorMessage } from '../lib/api';
import { copyText, timeAgo } from '../lib/util';

type Tab = 'owned' | 'shared' | 'public';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [lists, setLists] = useState<BoardLists | null>(null);
  const [tab, setTab] = useState<Tab>('owned');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<BoardSummary | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [joinCode, setJoinCode] = useState('');

  const load = useCallback(async () => {
    try {
      setLists(await api.listBoards());
    } catch (err) {
      toast(errorMessage(err, 'Could not load your boards'), 'error');
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const onJoin = (e: FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (code) navigate(`/board/${code}`);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.deleteBoard(deleting.id);
      toast('Board deleted', 'success');
      setDeleting(null);
      void load();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const boards = useMemo(() => {
    const list = lists?.[tab] ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((b) => b.name.toLowerCase().includes(q) || b.id.toLowerCase().includes(q));
  }, [lists, tab, search]);

  return (
    <div className="page">
      <AppHeader />
      <main className="dashboard">
        <section className="dashboard-hero">
          <div>
            <h1>Welcome back, {user?.displayName.split(' ')[0]}</h1>
            <p className="muted">Start a lesson board, or jump into an active session with a code.</p>
          </div>
          <div className="dashboard-actions">
            <form className="join-form" onSubmit={onJoin}>
              <input
                className="input code-input"
                placeholder="Board code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={12}
                aria-label="Board code"
              />
              <button className="btn btn-ghost" disabled={!joinCode.trim()}>
                <HiOutlineArrowRightOnRectangle /> Join
              </button>
            </form>
            <button className="btn btn-primary" onClick={() => setCreating(true)} id="new-board-btn">
              <HiOutlinePlus /> New board
            </button>
          </div>
        </section>

        <div className="dashboard-toolbar">
          <div className="tabs tabs-inline" role="tablist">
            {(
              [
                ['owned', 'My boards', HiOutlineSquares2X2],
                ['shared', 'Shared with me', HiOutlineUserGroup],
                ['public', 'Public', HiOutlineGlobeAlt],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                className={`tab ${tab === id ? 'active' : ''}`}
                onClick={() => setTab(id)}
              >
                <Icon /> {label}
                {lists && <span className="tab-count tabular">{lists[id].length}</span>}
              </button>
            ))}
          </div>

          <div className="search-wrap">
            <HiOutlineMagnifyingGlass className="search-icon" />
            <input
              type="search"
              className="input input-sm search-input"
              placeholder="Filter by name or code…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Filter boards"
            />
            {search && (
              <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Clear search">
                <HiXMark />
              </button>
            )}
          </div>
        </div>

        {!lists ? (
          <BoardGridSkeleton />
        ) : boards.length === 0 ? (
          <EmptyState
            tab={tab}
            hasQuery={Boolean(search.trim())}
            onClear={() => setSearch('')}
            onCreate={() => setCreating(true)}
          />
        ) : (
          <div className="board-grid">
            {boards.map((b) => (
              <BoardCard
                key={b.id}
                board={b}
                onOpen={() => navigate(`/board/${b.id}`)}
                onDelete={() => setDeleting(b)}
                onCopyCode={async () => {
                  toast((await copyText(b.id)) ? `Code ${b.id} copied` : 'Could not copy code', 'info');
                }}
              />
            ))}
          </div>
        )}
      </main>

      {creating && (
        <CreateBoardModal
          onClose={() => setCreating(false)}
          onCreated={(id, template) => navigate(`/board/${id}`, { state: template ? { template } : undefined })}
        />
      )}

      {deleting && (
        <ConfirmModal
          title="Delete board"
          message={
            <>
              Permanently delete <strong>{deleting.name}</strong> ({deleting.id}) for everyone? All drawings, comments,
              and version history will be lost.
            </>
          }
          confirmLabel="Delete board"
          danger
          busy={deleteBusy}
          onConfirm={() => void confirmDelete()}
          onClose={() => !deleteBusy && setDeleting(null)}
        />
      )}
    </div>
  );
}

function BoardGridSkeleton() {
  return (
    <div className="board-grid" aria-busy="true" aria-label="Loading boards">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="board-card surface">
          <div className="board-thumb-skeleton">
            <Skeleton width="100%" height="100%" radius={0} />
          </div>
          <div className="board-card-body">
            <Skeleton width="65%" height={18} />
            <div className="row gap">
              <Skeleton width={68} height={20} />
              <Skeleton width={56} height={20} />
              <Skeleton width={48} height={14} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function EmptyState({
  tab,
  hasQuery,
  onClear,
  onCreate,
}: {
  tab: Tab;
  hasQuery: boolean;
  onClear: () => void;
  onCreate: () => void;
}) {
  if (hasQuery) {
    return (
      <div className="empty-state surface">
        <h3>No matching boards</h3>
        <p className="muted">Try a different board name or code.</p>
        <button className="btn btn-ghost btn-sm" onClick={onClear}>
          Clear filter
        </button>
      </div>
    );
  }
  const copy = {
    owned: ["You haven't created a board yet.", 'Create one for your next lesson or start from a STEM template.'],
    shared: ['No boards shared with you yet.', 'Ask your tutor for an invite link or enter a board code above.'],
    public: ['No active public boards right now.', 'Public boards with live participants appear here automatically.'],
  }[tab];
  return (
    <div className="empty-state surface">
      <h3>{copy[0]}</h3>
      <p className="muted">{copy[1]}</p>
      {tab === 'owned' && (
        <button className="btn btn-primary" onClick={onCreate}>
          <HiOutlinePlus /> New board
        </button>
      )}
    </div>
  );
}

function BoardCard({
  board,
  onOpen,
  onDelete,
  onCopyCode,
}: {
  board: BoardSummary;
  onOpen: () => void;
  onDelete: () => void;
  onCopyCode: () => void;
}) {
  return (
    <article className="board-card surface" data-board-id={board.id}>
      <button className="board-thumb" onClick={onOpen} aria-label={`Open ${board.name}`}>
        {board.thumbnail ? (
          <img src={board.thumbnail} alt="" />
        ) : (
          <span className="board-thumb-empty">{board.name[0]}</span>
        )}
        {!!board.liveCount && (
          <span className="live-badge tabular">
            <span className="live-dot" />
            {board.liveCount} live
          </span>
        )}
      </button>
      <div className="board-card-body">
        <div className="board-card-title">
          <button className="link-btn" onClick={onOpen} title={board.name}>
            {board.name}
          </button>
          {board.role === 'owner' && (
            <button
              className="icon-btn icon-btn-sm danger-hover"
              onClick={onDelete}
              aria-label={`Delete ${board.name}`}
              title="Delete board"
            >
              <HiOutlineTrash />
            </button>
          )}
        </div>
        <div className="board-card-meta">
          {board.owner && board.role !== 'owner' && <Avatar user={board.owner} size={18} />}
          <button
            type="button"
            className="code-chip"
            onClick={onCopyCode}
            title="Copy board code"
            aria-label={`Copy code ${board.id}`}
          >
            {board.id}
          </button>
          <AccessBadge access={board.generalAccess} hasPassword={board.hasPassword} />
          {board.role && board.role !== 'owner' && <span className="role-chip">{board.role}</span>}
          <span className="muted small tabular">{timeAgo(board.lastActivityAt)}</span>
        </div>
      </div>
    </article>
  );
}

export function AccessBadge({ access, hasPassword }: { access: GeneralAccess; hasPassword: boolean }) {
  if (access === 'restricted') {
    return (
      <span className="access-chip" title="Only invited people">
        <HiOutlineLockClosed /> Private
      </span>
    );
  }
  return (
    <span className="access-chip open" title={`Anyone with the code can ${access === 'editor' ? 'edit' : 'view'}`}>
      <HiOutlineGlobeAlt /> Link{hasPassword ? ' + password' : ''}
    </span>
  );
}

function CreateBoardModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string, template: TemplateId | null) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [generalAccess, setGeneralAccess] = useState<GeneralAccess>('restricted');
  const [listed, setListed] = useState(false);
  const [grid, setGrid] = useState(false);
  const [template, setTemplate] = useState<TemplateId | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const board = await api.createBoard({
        name: name.trim(),
        generalAccess,
        listed: generalAccess !== 'restricted' && listed,
        background: grid ? 'grid' : 'plain',
      });
      onCreated(board.id, template);
    } catch (err) {
      toast(errorMessage(err), 'error');
      setBusy(false);
    }
  };

  return (
    <Modal
      title="New board"
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose} type="button">
            Cancel
          </button>
          <button className="btn btn-primary" form="create-board-form" disabled={busy || !name.trim()}>
            {busy ? 'Creating…' : 'Create board'}
          </button>
        </>
      }
    >
      <form id="create-board-form" onSubmit={onSubmit} className="stack">
        <Field label="Board name" htmlFor="board-name">
          <input
            id="board-name"
            className="input"
            placeholder="e.g. Algebra — Week 3"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={LIMITS.BOARD_NAME_MAX}
            required
          />
        </Field>

        <Field label="Who can open it with the code or link">
          <div className="segmented">
            {(
              [
                ['restricted', 'Only invited people'],
                ['viewer', 'Anyone can view'],
                ['editor', 'Anyone can edit'],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={generalAccess === value ? 'active' : ''}
                onClick={() => setGeneralAccess(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>

        <div className="toggles">
          <label className="check">
            <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> Graph-paper grid
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={listed && generalAccess !== 'restricted'}
              onChange={(e) => {
                const next = e.target.checked;
                setListed(next);
                if (next && generalAccess === 'restricted') {
                  setGeneralAccess('viewer');
                }
              }}
            />{' '}
            List on the public page
            {generalAccess === 'restricted' && <span className="muted tiny">(enables link viewing)</span>}
          </label>
        </div>

        <Field label="Start from a template (optional)">
          <div className="template-grid">
            <button
              type="button"
              className={`template-card ${template === null ? 'active' : ''}`}
              onClick={() => setTemplate(null)}
            >
              <span className="template-emoji">⬜</span>
              <span>Blank</span>
            </button>
            {TEMPLATES.map((t) => (
              <button
                type="button"
                key={t.id}
                className={`template-card ${template === t.id ? 'active' : ''}`}
                onClick={() => setTemplate(t.id)}
                title={t.description}
              >
                <span className="template-emoji">{t.emoji}</span>
                <span>{t.name}</span>
              </button>
            ))}
          </div>
        </Field>
      </form>
    </Modal>
  );
}
