import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type Task,
  type WorkspaceMember,
  type WorkspaceRole,
} from '../../types/worksphere';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';

interface TeamWorkloadViewProps {
  role: WorkspaceRole;
  members: WorkspaceMember[];
  tasks: Task[];
  onAddMember: (input: {
    displayName: string;
    role: WorkspaceRole;
    department: string;
    weeklyCapacityHours: number;
  }) => Promise<void>;
  onUpdateMemberRole: (memberId: string, role: WorkspaceRole) => Promise<void>;
  onDeleteMember: (memberId: string) => Promise<void>;
}

export function TeamWorkloadView({
  role,
  members,
  tasks,
  onAddMember,
  onUpdateMemberRole,
  onDeleteMember,
}: TeamWorkloadViewProps) {
  const canAdmin = role === 'owner' || role === 'admin';
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [memberRole, setMemberRole] = useState<WorkspaceRole>('member');
  const [department, setDepartment] = useState('Product');
  const [capacity, setCapacity] = useState('40');
  const [saving, setSaving] = useState(false);

  const workloadData = useMemo(() => {
    return members
      .filter((m) => m.role !== 'client')
      .map((m) => {
        const assigned = tasks.filter((t) => (t.assigneeId === m.id || t.assigneeName === m.displayName) && t.status !== 'done');
        const remainingHrs = assigned.reduce((sum, t) => sum + Math.max(0, (t.estimatedHours || 0) - (t.loggedHours || 0)), 0);
        const utilization = m.weeklyCapacityHours > 0 ? Math.round((remainingHrs / m.weeklyCapacityHours) * 100) : 0;
        return {
          name: m.displayName.split(' ')[0],
          assignedHours: Math.round(remainingHrs * 10) / 10,
          capacity: m.weeklyCapacityHours,
          utilization,
          activeTasks: assigned.length,
        };
      });
  }, [members, tasks]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onAddMember({
        displayName: name.trim(),
        role: memberRole,
        department: department.trim() || 'General',
        weeklyCapacityHours: Number(capacity) || 40,
      });
      setName('');
      setDepartment('Product');
      setCapacity('40');
      setMemberRole('member');
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Workload Chart */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Team workload & capacity
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Open estimated hours remaining versus weekly capacity targets.
            </p>
          </div>
          {canAdmin && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add collaborator
            </button>
          )}
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={workloadData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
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
              <Bar dataKey="assignedHours" name="Remaining Hours" fill="#4338ca" radius={[6, 6, 0, 0]} maxBarSize={42} />
              <Bar dataKey="capacity" name="Weekly Capacity" fill="#94a3b8" radius={[6, 6, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Members & RBAC Directory */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Members & role-based access
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage permissions across owners, admins, managers, members, and external client collaborators.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Access Role</th>
                <th className="py-3 px-4 text-right">Active Tasks</th>
                <th className="py-3 px-4 text-right">Capacity</th>
                {canAdmin && <th className="py-3 px-4 text-right">Remove</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {members.map((m) => {
                const openCount = tasks.filter(
                  (t) => (t.assigneeId === m.id || t.assigneeName === m.displayName) && t.status !== 'done',
                ).length;
                return (
                  <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={m.displayName} src={m.avatarUrl} size="sm" />
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {m.displayName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                      {m.department}
                    </td>
                    <td className="py-3.5 px-4">
                      {canAdmin && m.role !== 'owner' ? (
                        <select
                          aria-label={`Role for ${m.displayName}`}
                          value={m.role}
                          onChange={(e) => void onUpdateMemberRole(m.id, e.target.value as WorkspaceRole)}
                          className="text-xs font-medium px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                        >
                          <option value="admin">Admin</option>
                          <option value="manager">Manager</option>
                          <option value="member">Member</option>
                          <option value="client">Client</option>
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {ROLE_LABELS[m.role]}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                      {openCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                      {m.weeklyCapacityHours}h / wk
                    </td>
                    {canAdmin && (
                      <td className="py-3.5 px-4 text-right">
                        {m.role !== 'owner' && (
                          <button
                            type="button"
                            onClick={() => void onDeleteMember(m.id)}
                            aria-label={`Remove ${m.displayName}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Role permission reference */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-2">
        {(['owner', 'admin', 'manager', 'member', 'client'] as WorkspaceRole[]).map((r) => (
          <div key={r} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">{ROLE_LABELS[r]}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{ROLE_DESCRIPTIONS[r]}</p>
          </div>
        ))}
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add team or client collaborator"
        subtitle="Configure role-based access and weekly capacity hours."
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label htmlFor="mem-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full name
            </label>
            <input
              id="mem-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Elena Gomez"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="mem-role" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Role
              </label>
              <select
                id="mem-role"
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as WorkspaceRole)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="admin">Admin</option>
                <option value="manager">Manager</option>
                <option value="member">Member</option>
                <option value="client">Client</option>
              </select>
            </div>
            <div>
              <label htmlFor="mem-cap" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Weekly capacity (hrs)
              </label>
              <input
                id="mem-cap"
                type="number"
                min={1}
                max={60}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div>
            <label htmlFor="mem-dept" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Department or Organization
            </label>
            <input
              id="mem-dept"
              type="text"
              maxLength={80}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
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
              {saving ? 'Adding...' : 'Add member'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
