import { useEffect, useState } from 'react';
import { Modal } from './ui/Modal';
import { FIELD_LIMITS, type Workspace } from '../types/worksphere';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  workspace: Workspace | null;
  canEdit: boolean;
  onSave: (updates: { name: string; description: string; clientPortalEnabled: boolean }) => Promise<void>;
  onCreateNewWorkspace: (input: { name: string; description: string; clientPortalEnabled: boolean }) => Promise<void>;
}

export function SettingsModal({
  open,
  onClose,
  workspace,
  canEdit,
  onSave,
  onCreateNewWorkspace,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'general' | 'new_workspace'>('general');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [clientPortalEnabled, setClientPortalEnabled] = useState(true);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !workspace) return;
    setTab('general');
    setName(workspace.name);
    setDescription(workspace.description ?? '');
    setClientPortalEnabled(workspace.clientPortalEnabled);
    setNewName('');
    setNewDesc('');
  }, [open, workspace]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !canEdit) return;
    setSaving(true);
    try {
      await onSave({ name: name.trim(), description: description.trim(), clientPortalEnabled });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      await onCreateNewWorkspace({ name: newName.trim(), description: newDesc.trim(), clientPortalEnabled: true });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Workspace settings"
      subtitle="Manage current workspace details or create an additional workspace."
    >
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-5">
        <button
          type="button"
          onClick={() => setTab('general')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'general'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Current workspace
        </button>
        <button
          type="button"
          onClick={() => setTab('new_workspace')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
            tab === 'new_workspace'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          Create workspace
        </button>
      </div>

      {tab === 'general' ? (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label htmlFor="st-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Workspace name
            </label>
            <input
              id="st-name"
              type="text"
              required
              disabled={!canEdit}
              maxLength={FIELD_LIMITS.workspaceName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-60"
            />
          </div>
          <div>
            <label htmlFor="st-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              id="st-desc"
              rows={3}
              disabled={!canEdit}
              maxLength={FIELD_LIMITS.workspaceDescription}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 resize-none disabled:opacity-60"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={clientPortalEnabled}
              onChange={(e) => setClientPortalEnabled(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-indigo-700"
            />
            <span>Enable client collaboration portal</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Close
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg"
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            )}
          </div>
        </form>
      ) : (
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <div>
            <label htmlFor="nw-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              New workspace name
            </label>
            <input
              id="nw-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.workspaceName}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Client Operations"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="nw-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              id="nw-desc"
              rows={3}
              maxLength={FIELD_LIMITS.workspaceDescription}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg"
            >
              {saving ? 'Creating...' : 'Create workspace'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
