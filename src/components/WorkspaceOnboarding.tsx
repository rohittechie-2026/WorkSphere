import { useState } from 'react';
import { FolderPlus, Layers, LogOut } from 'lucide-react';
import { FIELD_LIMITS } from '../types/worksphere';

interface WorkspaceOnboardingProps {
  userName: string;
  onCreateWorkspace: (input: { name: string; description: string; clientPortalEnabled: boolean }) => Promise<void>;
  onSeedSample: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function WorkspaceOnboarding({
  userName,
  onCreateWorkspace,
  onSeedSample,
  onSignOut,
}: WorkspaceOnboardingProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [clientPortalEnabled, setClientPortalEnabled] = useState(true);
  const [busy, setBusy] = useState<'create' | 'sample' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a workspace name.');
      return;
    }
    setError(null);
    setBusy('create');
    try {
      await onCreateWorkspace({ name: name.trim(), description: description.trim(), clientPortalEnabled });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create workspace.');
    } finally {
      setBusy(null);
    }
  };

  const handleSeed = async () => {
    setError(null);
    setBusy('sample');
    try {
      await onSeedSample();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load sample workspace.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="h-16 px-6 md:px-10 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <span className="font-display text-lg font-bold tracking-tight">WorkSphere</span>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-3xl w-full grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="md:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 flex flex-col justify-between gap-6"
          >
            <div>
              <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400 mb-2">
                Welcome, {userName}
              </p>
              <h1 className="font-display text-2xl font-bold tracking-tight mb-2">
                Set up your first workspace
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
                Workspaces keep your projects, team members, templates, documents, and client portals cleanly separated.
              </p>

              <div className="space-y-4">
                <div>
                  <label htmlFor="ws-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Workspace name
                  </label>
                  <input
                    id="ws-name"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.workspaceName}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Meridian Digital Agency"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <div>
                  <label htmlFor="ws-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Description (optional)
                  </label>
                  <textarea
                    id="ws-desc"
                    rows={3}
                    maxLength={FIELD_LIMITS.workspaceDescription}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What initiatives and teams operate inside this workspace?"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600 resize-none"
                  />
                </div>
                <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={clientPortalEnabled}
                    onChange={(e) => setClientPortalEnabled(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-indigo-700 focus:ring-indigo-600"
                  />
                  <span>Enable client collaboration portal</span>
                </label>
              </div>
            </div>

            {error && <p className="text-xs text-rose-700 dark:text-rose-400">{error}</p>}

            <button
              type="submit"
              disabled={busy !== null}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              <FolderPlus className="w-4 h-4" />
              {busy === 'create' ? 'Creating workspace...' : 'Create blank workspace'}
            </button>
          </form>

          <div className="md:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 flex flex-col justify-between gap-6">
            <div>
              <Layers className="w-5 h-5 text-indigo-700 dark:text-indigo-400 mb-4" />
              <h2 className="font-display text-lg font-semibold mb-2">Explore with sample data</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                Spin up Northstar Product Studio to test WorkSphere immediately with realistic delivery workflows:
              </p>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li>· 3 active projects with progress tracking</li>
                <li>· 10 scheduled tasks across all board columns</li>
                <li>· 4 timeline milestones and 3 reusable templates</li>
                <li>· 4 team & client collaborators with capacity targets</li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => void handleSeed()}
              disabled={busy !== null}
              className="w-full px-4 py-2.5 text-sm font-medium border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {busy === 'sample' ? 'Loading studio...' : 'Load sample workspace'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
