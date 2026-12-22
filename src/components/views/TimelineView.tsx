import { useMemo, useState } from 'react';
import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns';
import { Flag, Plus, Trash2 } from 'lucide-react';
import {
  MILESTONE_STATUS_META,
  type Milestone,
  type MilestoneStatus,
  type Project,
  type Task,
  type WorkspaceRole,
} from '../../types/worksphere';
import { Modal } from '../ui/Modal';

interface TimelineViewProps {
  role: WorkspaceRole;
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
  onOpenTask: (task: Task) => void;
  onCreateMilestone: (input: {
    projectId: string;
    title: string;
    description: string;
    dueDate: string;
    status: MilestoneStatus;
    clientVisible: boolean;
  }) => Promise<void>;
  onUpdateMilestoneStatus: (milestoneId: string, status: MilestoneStatus) => Promise<void>;
  onDeleteMilestone: (milestoneId: string) => Promise<void>;
}

export function TimelineView({
  role,
  projects,
  tasks,
  milestones,
  onOpenTask,
  onCreateMilestone,
  onUpdateMilestoneStatus,
  onDeleteMilestone,
}: TimelineViewProps) {
  const canManage = role === 'owner' || role === 'admin' || role === 'manager';
  const [msModalOpen, setMsModalOpen] = useState(false);
  const [msTitle, setMsTitle] = useState('');
  const [msProjectId, setMsProjectId] = useState(projects[0]?.id ?? '');
  const [msDate, setMsDate] = useState(format(addDays(new Date(), 14), 'yyyy-MM-dd'));
  const [msDesc, setMsDesc] = useState('');
  const [msClientVisible, setMsClientVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  const rangeStart = useMemo(() => startOfWeek(addDays(new Date(), -14), { weekStartsOn: 1 }), []);
  const totalDays = 56; // 8-week horizon
  const weeks = useMemo(
    () => Array.from({ length: 8 }, (_, i) => addDays(rangeStart, i * 7)),
    [rangeStart],
  );
  const todayOffsetPct = Math.min(
    100,
    Math.max(0, (differenceInCalendarDays(new Date(), rangeStart) / totalDays) * 100),
  );

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim() || !msProjectId) return;
    setSaving(true);
    try {
      await onCreateMilestone({
        projectId: msProjectId,
        title: msTitle.trim(),
        description: msDesc.trim(),
        dueDate: msDate,
        status: 'upcoming',
        clientVisible: msClientVisible,
      });
      setMsTitle('');
      setMsDesc('');
      setMsModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const getBarCoords = (startStr: string, endStr: string) => {
    const s = new Date(`${startStr}T00:00:00`);
    const e = new Date(`${endStr}T00:00:00`);
    const leftDays = Math.max(0, differenceInCalendarDays(s, rangeStart));
    const rightDays = Math.min(totalDays, Math.max(leftDays + 2, differenceInCalendarDays(e, rangeStart)));
    return {
      left: `${Math.min(96, (leftDays / totalDays) * 100)}%`,
      width: `${Math.max(4, ((rightDays - leftDays) / totalDays) * 100)}%`,
    };
  };

  return (
    <div className="space-y-8">
      {/* Gantt Timeline Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Schedule timeline (8-week window)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track project spans and task schedules relative to today.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => {
                setMsProjectId(projects[0]?.id ?? '');
                setMsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add milestone
            </button>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto ws-scroll">
          <div className="min-w-[920px]">
            {/* Header Weeks */}
            <div className="grid grid-cols-12 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
              <div className="col-span-4 px-4 py-3 border-r border-slate-200 dark:border-slate-800">
                Project / Task
              </div>
              <div className="col-span-8 grid grid-cols-8">
                {weeks.map((wk) => (
                  <div
                    key={wk.toISOString()}
                    className="px-2 py-3 text-center font-mono tabular-nums border-r last:border-r-0 border-slate-100 dark:border-slate-800/80"
                  >
                    {format(wk, 'MMM d')}
                  </div>
                ))}
              </div>
            </div>

            {projects.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Create a project to populate the timeline.
              </div>
            ) : (
              projects.map((p) => {
                const pTasks = tasks.filter((t) => t.projectId === p.id);
                const bar = getBarCoords(p.startDate, p.dueDate);
                return (
                  <div key={p.id} className="border-b last:border-b-0 border-slate-100 dark:border-slate-800/80">
                    {/* Project summary row */}
                    <div className="grid grid-cols-12 bg-slate-50/80 dark:bg-slate-900">
                      <div className="col-span-4 px-4 py-3 border-r border-slate-200 dark:border-slate-800">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {p.name}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {p.code} · {p.startDate} → {p.dueDate}
                        </div>
                      </div>
                      <div className="col-span-8 relative py-3">
                        <div
                          className="absolute top-0 bottom-0 w-px bg-rose-500/70 z-10 pointer-events-none"
                          style={{ left: `${todayOffsetPct}%` }}
                          aria-hidden="true"
                        />
                        <div
                          className="relative h-5 rounded-md opacity-90"
                          style={{ ...bar, backgroundColor: p.color || '#4338ca' }}
                          title={`${p.name}: ${p.startDate} to ${p.dueDate}`}
                        />
                      </div>
                    </div>

                    {/* Task rows */}
                    {pTasks.map((t) => {
                      const tBar = getBarCoords(t.startDate, t.dueDate);
                      return (
                        <div
                          key={t.id}
                          className="grid grid-cols-12 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenTask(t)}
                            className="col-span-4 pl-8 pr-4 py-2.5 text-left border-r border-slate-200 dark:border-slate-800"
                          >
                            <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                              {t.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {t.assigneeName || 'Unassigned'} · {t.status.replace('_', ' ')}
                            </div>
                          </button>
                          <div className="col-span-8 relative flex items-center py-2.5">
                            <div
                              className="absolute top-0 bottom-0 w-px bg-rose-500/35 pointer-events-none"
                              style={{ left: `${todayOffsetPct}%` }}
                              aria-hidden="true"
                            />
                            <button
                              type="button"
                              onClick={() => onOpenTask(t)}
                              className={`relative h-4 rounded transition-opacity hover:opacity-100 ${
                                t.status === 'done'
                                  ? 'bg-emerald-600/80'
                                  : t.status === 'in_progress' || t.status === 'in_review'
                                    ? 'bg-indigo-600/80'
                                    : 'bg-slate-400/70 dark:bg-slate-600'
                              }`}
                              style={tBar}
                              title={`${t.title} (${t.startDate} to ${t.dueDate})`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Milestone Checkpoints */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Milestone tracking
        </h2>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Milestone</th>
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Target Date</th>
                <th className="py-3 px-4">Status</th>
                {canManage && <th className="py-3 px-4 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {milestones.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 5 : 4} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No milestones scheduled yet.
                  </td>
                </tr>
              ) : (
                milestones.map((m) => {
                  const proj = projects.find((p) => p.id === m.projectId);
                  const meta = MILESTONE_STATUS_META[m.status];
                  return (
                    <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <Flag className={`w-4 h-4 shrink-0 ${meta.colorClass}`} />
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">{m.title}</p>
                            {m.description && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{m.description}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {proj ? `${proj.code} — ${proj.name}` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {m.dueDate}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {canManage ? (
                          <select
                            aria-label={`Status for ${m.title}`}
                            value={m.status}
                            onChange={(e) => void onUpdateMilestoneStatus(m.id, e.target.value as MilestoneStatus)}
                            className={`text-xs font-medium bg-transparent border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 ${meta.colorClass}`}
                          >
                            <option value="upcoming">Upcoming</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                            <option value="missed">Overdue</option>
                          </select>
                        ) : (
                          <span className={`text-xs font-medium ${meta.colorClass}`}>{meta.label}</span>
                        )}
                      </td>
                      {canManage && (
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => void onDeleteMilestone(m.id)}
                            aria-label={`Delete ${m.title}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={msModalOpen}
        onClose={() => setMsModalOpen(false)}
        title="Add milestone"
        subtitle="Mark a key checkpoint or client approval gate."
      >
        <form onSubmit={(e) => void handleSaveMilestone(e)} className="space-y-4">
          <div>
            <label htmlFor="ms-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Milestone title
            </label>
            <input
              id="ms-title"
              type="text"
              required
              maxLength={140}
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="e.g. Executive Design Sign-Off"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ms-proj" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Project
              </label>
              <select
                id="ms-proj"
                required
                value={msProjectId}
                onChange={(e) => setMsProjectId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ms-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target date
              </label>
              <input
                id="ms-date"
                type="date"
                required
                value={msDate}
                onChange={(e) => setMsDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div>
            <label htmlFor="ms-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Notes
            </label>
            <textarea
              id="ms-desc"
              rows={2}
              maxLength={1000}
              value={msDesc}
              onChange={(e) => setMsDesc(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 resize-none"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={msClientVisible}
              onChange={(e) => setMsClientVisible(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-indigo-700"
            />
            <span>Share in client portal</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMsModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || projects.length === 0}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg"
            >
              {saving ? 'Saving...' : 'Create milestone'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
