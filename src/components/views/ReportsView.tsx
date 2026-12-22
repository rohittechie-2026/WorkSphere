import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import {
  TASK_COLUMNS,
  type Milestone,
  type Project,
  type Task,
} from '../../types/worksphere';

interface ReportsViewProps {
  workspaceName: string;
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
}

const STATUS_COLORS: Record<string, string> = {
  Backlog: '#94a3b8',
  'To Do': '#64748b',
  'In Progress': '#4338ca',
  'In Review': '#d97706',
  Done: '#16a34a',
};

export function ReportsView({ workspaceName, projects, tasks, milestones }: ReportsViewProps) {
  const statusData = useMemo(
    () =>
      TASK_COLUMNS.map((c) => ({
        name: c.label,
        value: tasks.filter((t) => t.status === c.id).length,
      })).filter((d) => d.value > 0),
    [tasks],
  );

  const projectHours = useMemo(
    () =>
      projects.map((p) => {
        const pt = tasks.filter((t) => t.projectId === p.id);
        return {
          code: p.code,
          estimated: Math.round(pt.reduce((s, t) => s + (t.estimatedHours || 0), 0)),
          logged: Math.round(pt.reduce((s, t) => s + (t.loggedHours || 0), 0)),
        };
      }),
    [projects, tasks],
  );

  const completedTasks = tasks.filter((t) => t.status === 'done').length;
  const totalEst = tasks.reduce((s, t) => s + (t.estimatedHours || 0), 0);
  const totalLogged = tasks.reduce((s, t) => s + (t.loggedHours || 0), 0);
  const completedMs = milestones.filter((m) => m.status === 'completed').length;
  const msRate = milestones.length > 0 ? Math.round((completedMs / milestones.length) * 100) : 0;

  const handleExportCsv = () => {
    const header = ['Project Code', 'Task Title', 'Assignee', 'Status', 'Priority', 'Due Date', 'Est Hours', 'Logged Hours'];
    const rows = tasks.map((t) => {
      const code = projects.find((p) => p.id === t.projectId)?.code ?? '';
      return [
        code,
        t.title,
        t.assigneeName || 'Unassigned',
        t.status,
        t.priority,
        t.dueDate,
        String(t.estimatedHours),
        String(t.loggedHours),
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Performance reporting
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live roll-ups calculated directly from workspace projects, tasks, and milestones.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={tasks.length === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Download CSV
        </button>
      </div>

      {/* Summary metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Completion Rate</p>
          <p className="text-2xl font-bold font-display tabular-nums mt-2">
            {tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {completedTasks} / {tasks.length} tasks
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Hours Burn</p>
          <p className="text-2xl font-bold font-display tabular-nums mt-2">
            {totalEst > 0 ? Math.round((totalLogged / totalEst) * 100) : 0}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {totalLogged.toFixed(0)}h / {totalEst.toFixed(0)}h
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Milestones Hit</p>
          <p className="text-2xl font-bold font-display tabular-nums mt-2">{msRate}%</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {completedMs} / {milestones.length} gates
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">At-Risk Projects</p>
          <p className="text-2xl font-bold font-display tabular-nums mt-2 text-amber-700 dark:text-amber-400">
            {projects.filter((p) => p.status === 'at_risk').length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            of {projects.length} total
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-5">
            Estimated vs logged hours by project
          </h3>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projectHours} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} unit="h" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="estimated" name="Estimated" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={38} />
                <Bar dataKey="logged" name="Logged" fill="#4338ca" radius={[6, 6, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-5">
            Task distribution by workflow stage
          </h3>
          <div className="h-[280px] w-full">
            {statusData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                Add tasks to view workflow distribution.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={3}
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
