import { useMemo, useState } from 'react';
import { ExternalLink, Eye, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { formatTimestamp } from '../../lib/firestoreService';
import {
  DOC_CATEGORY_LABELS,
  FIELD_LIMITS,
  type DocumentCategory,
  type Project,
  type WorkspaceDocument,
  type WorkspaceRole,
} from '../../types/worksphere';
import { Modal } from '../ui/Modal';

interface DocumentsViewProps {
  role: WorkspaceRole;
  currentUserId: string;
  documents: WorkspaceDocument[];
  projects: Project[];
  onSaveDocument: (payload: {
    id?: string;
    projectId: string;
    title: string;
    category: DocumentCategory;
    content: string;
    externalUrl: string;
    clientVisible: boolean;
  }) => Promise<void>;
  onDeleteDocument: (docId: string) => Promise<void>;
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function DocumentsView({
  role,
  currentUserId,
  documents,
  projects,
  onSaveDocument,
  onDeleteDocument,
}: DocumentsViewProps) {
  const canCreate = role !== 'client';
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(documents[0]?.id ?? null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorkspaceDocument | null>(null);

  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('spec');
  const [content, setContent] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [clientVisible, setClientVisible] = useState(false);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (!q) return true;
      return `${d.title} ${d.content} ${d.authorName} ${DOC_CATEGORY_LABELS[d.category]}`.toLowerCase().includes(q);
    });
  }, [documents, search]);

  const activeDoc = filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null;

  const openEditor = (doc: WorkspaceDocument | null) => {
    setEditing(doc);
    if (doc) {
      setTitle(doc.title);
      setProjectId(doc.projectId ?? '');
      setCategory(doc.category);
      setContent(doc.content);
      setExternalUrl(doc.externalUrl ?? '');
      setClientVisible(doc.clientVisible);
    } else {
      setTitle('');
      setProjectId(projects[0]?.id ?? '');
      setCategory('spec');
      setContent('');
      setExternalUrl('');
      setClientVisible(false);
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSaveDocument({
        id: editing?.id,
        projectId,
        title: title.trim(),
        category,
        content,
        externalUrl: externalUrl.trim(),
        clientVisible,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const canModifyDoc = (doc: WorkspaceDocument) =>
    role === 'owner' || role === 'admin' || role === 'manager' || doc.authorId === currentUserId;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-4 space-y-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              New doc
            </button>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800/80">
          {filtered.length === 0 ? (
            <p className="p-6 text-xs text-slate-500 dark:text-slate-400">
              No shared documents found.
            </p>
          ) : (
            filtered.map((doc) => {
              const isSelected = activeDoc?.id === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setSelectedId(doc.id)}
                  className={`w-full p-4 text-left transition-colors ${
                    isSelected ? 'bg-indigo-50/70 dark:bg-indigo-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <FileText className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {doc.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {DOC_CATEGORY_LABELS[doc.category]}
                        <span aria-hidden="true"> · </span>
                        {doc.authorName}
                        {doc.clientVisible && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>Shared</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      <article className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 min-h-[460px]">
        {!activeDoc ? (
          <div className="h-full py-20 text-center text-sm text-slate-500 dark:text-slate-400">
            Select a document to view its contents{canCreate ? ', or create a new project brief or spec.' : '.'}
          </div>
        ) : (
          <div className="space-y-6">
            <header className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  {DOC_CATEGORY_LABELS[activeDoc.category]}
                  {projects.find((p) => p.id === activeDoc.projectId) && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono">
                        {projects.find((p) => p.id === activeDoc.projectId)?.code}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true"> · </span>
                  <span>Updated {formatTimestamp(activeDoc.updatedAt)}</span>
                  {activeDoc.clientVisible && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <Eye className="w-3 h-3" /> Client visible
                      </span>
                    </>
                  )}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  {activeDoc.title}
                </h2>
              </div>
              {canCreate && canModifyDoc(activeDoc) && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditor(activeDoc)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteDocument(activeDoc.id)}
                    aria-label="Delete document"
                    className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </header>

            {activeDoc.externalUrl && isSafeHttpUrl(activeDoc.externalUrl) && (
              <a
                href={activeDoc.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline break-all"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                {activeDoc.externalUrl}
              </a>
            )}

            <div className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap max-w-[72ch]">
              {activeDoc.content || 'No body content yet.'}
            </div>
          </div>
        )}
      </article>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit document' : 'New document'}
        subtitle="Share project specifications, briefs, meeting notes, or reference links."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="doc-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Document title
            </label>
            <input
              id="doc-title"
              type="text"
              required
              maxLength={FIELD_LIMITS.docTitle}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="doc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="spec">Specification</option>
                <option value="brief">Project Brief</option>
                <option value="meeting_notes">Meeting Notes</option>
                <option value="report">Report</option>
                <option value="asset_link">Asset Link</option>
              </select>
            </div>
            <div>
              <label htmlFor="doc-proj" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Project (optional)
              </label>
              <select
                id="doc-proj"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="">Workspace-wide</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="doc-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              External asset URL (optional)
            </label>
            <input
              id="doc-url"
              type="url"
              maxLength={FIELD_LIMITS.externalUrl}
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="doc-content" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Content
            </label>
            <textarea
              id="doc-content"
              rows={8}
              maxLength={FIELD_LIMITS.docContent}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 leading-relaxed"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-indigo-700"
            />
            <span>Visible to external clients</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg"
            >
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Create document'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
