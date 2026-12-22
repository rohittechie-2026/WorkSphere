import { useMemo, useState } from 'react';
import { Clock, Plus, Search } from 'lucide-react';
import {
  PRIORITY_META,
  TASK_COLUMNS,
  type Priority,
  type Project,
  type Task,
  type TaskStatus,
  type WorkspaceMember,
  type WorkspaceRole,
} from '../../types/worksphere';
import { Avatar } from '../ui/Avatar';

interface BoardViewProps {
  role: WorkspaceRole;
  projects: Project[];
  tasks: Task[];
  members: WorkspaceMember[];
  projectFilter: string;
  onProjectFilterChange: (projectId: string) => void;
  onNewTask: (status?: TaskStatus) => void;
  onEditTask: (task: Task) => void;
  onMoveTask: (taskId: string, nextStatus: TaskStatus) => Promise<void>;
}

export function BoardView({
  role,
  projects,
  tasks,
  members,
  projectFilter,
  onProjectFilterChange,
  onNewTask,
  onEditTask,
  onMoveTask,
}: BoardViewProps) {
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropCol, setDropCol] = useState<TaskStatus | null>(null);
  const canEdit = role !== 'client';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q && !`${t.title} ${t.description ?? ''} ${t.assigneeName ?? ''} ${(t.tags ?? []).join(' ')}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [tasks, projectFilter, priorityFilter, search]);

  const handleDrop = async (status: TaskStatus) => {
    setDropCol(null);
    if (!canEdit || !draggedId) return;
    const target = tasks.find((t) => t.id === draggedId);
    setDraggedId(null);
    if (!target || target.status === status) return;
    await onMoveTask(target.id, status);
  };

  return (
    <div className="space-y-5">
      {/* Filter toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => onProjectFilterChange(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            <option value="all">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | Priority)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            <option value="all">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {filtered.length} task{filtered.length === 1 ? '' : 's'} shown
          {canEdit && ' · Drag cards between columns to update status'}
        </p>
      </div>

      {/* Kanban Columns */}
      <div className="overflow-x-auto ws-scroll pb-4">
        <div className="grid grid-cols-5 gap-4 min-w-[1060px] items-start">
          {TASK_COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.id);
            const isOver = dropCol === col.id;
            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  if (!canEdit) return;
                  e.preventDefault();
                  setDropCol(col.id);
                }}
                onDragLeave={() => setDropCol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleDrop(col.id);
                }}
                className={`rounded-xl p-3 border transition-colors min-h-[480px] flex flex-col gap-3 ${
                  isOver
                    ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {col.label}
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {colTasks.length}
                    </span>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onNewTask(col.id)}
                      aria-label={`Add task to ${col.label}`}
                      className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded hover:bg-white dark:hover:bg-slate-800 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-2.5 flex-1">
                  {colTasks.map((task) => {
                    const project = projects.find((p) => p.id === task.projectId);
                    const member = members.find((m) => m.id === task.assigneeId || m.userId === task.assigneeId);
                    const prioMeta = PRIORITY_META[task.priority];
                    return (
                      <div
                        key={task.id}
                        draggable={canEdit}
                        onDragStart={() => setDraggedId(task.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDropCol(null);
                        }}
                        className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-2.5 transition-opacity ${
                          canEdit ? 'cursor-grab active:cursor-grabbing hover:border-slate-300 dark:hover:border-slate-700' : ''
                        } ${draggedId === task.id ? 'opacity-50' : 'opacity-100'}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                            {project ? project.code : 'TASK'}
                          </span>
                          <span className={`font-medium shrink-0 ${prioMeta.colorClass}`}>
                            {prioMeta.label}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="w-full text-left text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug hover:text-indigo-700 dark:hover:text-indigo-400 transition-colors"
                        >
                          {task.title}
                        </button>

                        {task.tags && task.tags.length > 0 && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {task.tags.slice(0, 3).join(' · ')}
                          </p>
                        )}

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80 gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {task.assigneeName ? (
                              <>
                                <Avatar name={task.assigneeName} src={member?.avatarUrl} size="xs" />
                                <span className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                                  {task.assigneeName.split(' ')[0]}
                                </span>
                              </>
                            ) : (
                              <span className="text-[11px] text-slate-400">Unassigned</span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            <Clock className="w-3 h-3" />
                            {task.dueDate.slice(5)}
                          </span>
                        </div>

                        {canEdit && (
                          <select
                            aria-label={`Change status for ${task.title}`}
                            value={task.status}
                            onChange={(e) => void onMoveTask(task.id, e.target.value as TaskStatus)}
                            className="w-full mt-1 px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400"
                          >
                            {TASK_COLUMNS.map((c) => (
                              <option key={c.id} value={c.id}>
                                Move to {c.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    );
                  })}

                  {colTasks.length === 0 && (
                    <div className="py-10 text-center text-xs text-slate-400 dark:text-slate-500">
                      No tasks
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
