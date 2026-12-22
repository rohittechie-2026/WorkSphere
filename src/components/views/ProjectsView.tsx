import { useMemo, useState } from 'react';
import { Eye, Plus, Search } from 'lucide-react';
import {
  PRIORITY_META,
  PROJECT_STATUS_META,
  type Project,
  type ProjectStatus,
  type Task,
  type WorkspaceRole,
} from '../../types/worksphere';

interface ProjectsViewProps {
  role: WorkspaceRole;
  projects: Project[];
  tasks: Task[];
  onNewProject: () => void;
  onEditProject: (project: Project) => void;
  onSelectProjectBoard: (projectId: string) => void;
}

const FILTERS: { id: 'all' | ProjectStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'On Track' },
  { id: 'planning', label: 'Planning' },
  { id: 'at_risk', label: 'At Risk' },
  { id: 'completed', label: 'Completed' },
];

export function ProjectsView({
  role,
  projects,
  tasks,
  onNewProject,
  onEditProject,
  onSelectProjectBoard,
}: ProjectsViewProps) {
  const [filter, setFilter] = useState<'all' | ProjectStatus>('all');
  const [search, setSearch] = useState('');
  const canManage = role === 'owner' || role === 'admin' || role === 'manager';

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter !== 'all' && p.status !== filter) return false;
      if (q && !`${p.name} ${p.code} ${p.clientName ?? ''} ${p.description ?? ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [projects, filter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/70 rounded-lg overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === f.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>
          {canManage && (
            <button
              type="button"
              onClick={onNewProject}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              New project
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            No matching projects found.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={onNewProject}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
            >
              Create project
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {visible.map((p) => {
            const pTasks = tasks.filter((t) => t.projectId === p.id);
            const done = pTasks.filter((t) => t.status === 'done').length;
            const pct = pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : p.progress;
            const statusMeta = PROJECT_STATUS_META[p.status];
            const prioMeta = PRIORITY_META[p.priority];
            return (
              <article
                key={p.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs mb-2">
                    <span className="font-mono text-slate-500 dark:text-slate-400">{p.code}</span>
                    <span className={`font-medium ${statusMeta.colorClass}`}>{statusMeta.label}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-1.5">
                    {p.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 min-h-[2.4em]">
                    {p.description || 'No description added yet.'}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                        {done}/{pTasks.length} tasks complete
                      </span>
                      <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: p.color || '#4338ca' }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <span className={prioMeta.colorClass}>{prioMeta.label}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{p.dueDate}</span>
                      {p.clientVisible && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="inline-flex items-center gap-1">
                            <Eye className="w-3 h-3" /> Client
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectProjectBoard(p.id)}
                      className="flex-1 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      Open board
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onEditProject(p)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
