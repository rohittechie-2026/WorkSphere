import { ArrowUpRight, CheckCircle2, Clock, Flag, Plus } from 'lucide-react';
import { formatTimestamp } from '../../lib/firestoreService';
import {
  MILESTONE_STATUS_META,
  PROJECT_STATUS_META,
  type ActiveView,
  type ActivityEvent,
  type Milestone,
  type Project,
  type Task,
  type WorkspaceMember,
  type WorkspaceRole,
} from '../../types/worksphere';
import { Avatar } from '../ui/Avatar';

interface OverviewViewProps {
  role: WorkspaceRole;
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
  activities: ActivityEvent[];
  members: WorkspaceMember[];
  onNavigate: (view: ActiveView) => void;
  onOpenProject: (project: Project) => void;
  onNewProject: () => void;
  onOpenTask: (task: Task) => void;
}

export function OverviewView({
  role,
  projects,
  tasks,
  milestones,
  activities,
  members,
  onNavigate,
  onOpenProject,
  onNewProject,
  onOpenTask,
}: OverviewViewProps) {
  const canManage = role === 'owner' || role === 'admin' || role === 'manager';
  const activeProjects = projects.filter((p) => p.status !== 'archived');
  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress' || t.status === 'in_review').length;
  const totalLogged = tasks.reduce((sum, t) => sum + (t.loggedHours || 0), 0);
  const totalEst = tasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
  const completionPct = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

  const upcomingMilestones = milestones
    .filter((m) => m.status !== 'completed')
    .slice(0, 5);

  const urgentTasks = tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      {/* 4-column KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Projects</p>
          <p className="text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-slate-50 mt-2">
            {activeProjects.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {projects.filter((p) => p.status === 'at_risk').length} at risk
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Task Completion</p>
          <p className="text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-slate-50 mt-2">
            {completionPct}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {completedTasks} of {tasks.length} done
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">In Active Flight</p>
          <p className="text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-slate-50 mt-2">
            {inProgressTasks}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {members.filter((m) => m.role !== 'client').length} team members
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Hours Logged</p>
          <p className="text-2xl font-bold font-display tabular-nums text-slate-900 dark:text-slate-50 mt-2">
            {totalLogged.toFixed(0)}h
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            of {totalEst.toFixed(0)}h estimated
          </p>
        </div>
      </section>

      {/* Main 2-column workspace overview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left: Projects table + Upcoming tasks */}
        <div className="xl:col-span-8 space-y-8">
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Active projects
              </h2>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('projects')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline whitespace-nowrap"
                >
                  View all
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                {canManage && (
                  <button
                    type="button"
                    onClick={onNewProject}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New project
                  </button>
                )}
              </div>
            </div>

            {activeProjects.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                  No projects created yet. Start your first initiative or launch from a reusable template.
                </p>
                {canManage && (
                  <button
                    type="button"
                    onClick={onNewProject}
                    className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
                  >
                    Create first project
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Project</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4 text-right">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                    {activeProjects.slice(0, 6).map((p) => {
                      const pTasks = tasks.filter((t) => t.projectId === p.id);
                      const pDone = pTasks.filter((t) => t.status === 'done').length;
                      const derivedPct = pTasks.length > 0 ? Math.round((pDone / pTasks.length) * 100) : p.progress;
                      const statusMeta = PROJECT_STATUS_META[p.status];
                      return (
                        <tr
                          key={p.id}
                          onClick={() => onOpenProject(p)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                        >
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{p.name}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                              {p.code}
                              <span aria-hidden="true"> · </span>
                              <span className="font-sans">{p.clientName || 'Internal'}</span>
                              {p.clientVisible && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span className="font-sans">Shared</span>
                                </>
                              )}
                            </div>
                          </td>
                          <td className={`py-3.5 px-4 text-xs font-medium whitespace-nowrap ${statusMeta.colorClass}`}>
                            {statusMeta.label}
                          </td>
                          <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {p.dueDate}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-2.5">
                              <div className="w-20 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{ width: `${derivedPct}%`, backgroundColor: p.color || '#4338ca' }}
                                />
                              </div>
                              <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 w-9 text-right">
                                {derivedPct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Priority deadlines
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('board')}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline whitespace-nowrap"
              >
                Open board
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800/80">
              {urgentTasks.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                  All scheduled tasks are complete.
                </div>
              ) : (
                urgentTasks.map((t) => {
                  const proj = projects.find((p) => p.id === t.projectId);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onOpenTask(t)}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {t.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {proj ? proj.code : 'Task'}
                          <span aria-hidden="true"> · </span>
                          {t.assigneeName || 'Unassigned'}
                          <span aria-hidden="true"> · </span>
                          <span className="capitalize">{t.priority} priority</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{t.dueDate}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right: Milestones + Team Activity */}
        <div className="xl:col-span-4 space-y-8">
          <section>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Upcoming milestones
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('timeline')}
                className="text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline whitespace-nowrap"
              >
                Timeline
              </button>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800/80">
              {upcomingMilestones.length === 0 ? (
                <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                  No pending milestones.
                </div>
              ) : (
                upcomingMilestones.map((m) => {
                  const proj = projects.find((p) => p.id === m.projectId);
                  const meta = MILESTONE_STATUS_META[m.status];
                  return (
                    <div key={m.id} className="p-4 flex items-start gap-3">
                      <Flag className={`w-4 h-4 mt-0.5 shrink-0 ${meta.colorClass}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {m.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {proj ? proj.name : 'Project'}
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">{m.dueDate}</span>
                          <span aria-hidden="true"> · </span>
                          <span className={meta.colorClass}>{meta.label}</span>
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {role !== 'client' && (
            <section>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Recent activity
              </h2>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800/80">
                {activities.length === 0 ? (
                  <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                    Workspace updates will appear here.
                  </div>
                ) : (
                  activities.slice(0, 6).map((act) => (
                    <div key={act.id} className="p-4 flex items-start gap-3">
                      <CheckCircle2 className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {act.actorName}
                          </span>{' '}
                          {act.action}{' '}
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {act.targetTitle}
                          </span>
                        </p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                          {formatTimestamp(act.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          <section>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Team directory
            </h2>
            <div className="flex flex-wrap gap-2">
              {members.slice(0, 8).map((m) => (
                <div
                  key={m.id}
                  className="inline-flex items-center gap-2 pr-3 pl-1 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-xs"
                >
                  <Avatar name={m.displayName} src={m.avatarUrl} size="xs" />
                  <span className="font-medium text-slate-800 dark:text-slate-200">{m.displayName}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
