import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { addDays, format } from 'date-fns';
import { Modal } from './ui/Modal';
import {
  FIELD_LIMITS,
  TASK_COLUMNS,
  type Priority,
  type Project,
  type Task,
  type TaskStatus,
  type WorkspaceMember,
} from '../types/worksphere';

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  task: Task | null;
  projects: Project[];
  members: WorkspaceMember[];
  defaultProjectId?: string;
  defaultStatus?: TaskStatus;
  defaultDueDate?: string;
  canDelete?: boolean;
  onSave: (payload: {
    id?: string;
    projectId: string;
    assigneeId: string;
    assigneeName: string;
    title: string;
    description: string;
    status: TaskStatus;
    priority: Priority;
    startDate: string;
    dueDate: string;
    estimatedHours: number;
    loggedHours: number;
    tags: string[];
    clientVisible: boolean;
  }) => Promise<void>;
  onDelete?: (taskId: string) => Promise<void>;
}

export function TaskModal({
  open,
  onClose,
  task,
  projects,
  members,
  defaultProjectId,
  defaultStatus = 'todo',
  defaultDueDate,
  canDelete = true,
  onSave,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [status, setStatus] = useState<TaskStatus>(defaultStatus);
  const [priority, setPriority] = useState<Priority>('medium');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('8');
  const [loggedHours, setLoggedHours] = useState('0');
  const [tagsText, setTagsText] = useState('');
  const [clientVisible, setClientVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (task) {
      setTitle(task.title);
      setDescription(task.description ?? '');
      setProjectId(task.projectId);
      setAssigneeId(task.assigneeId ?? '');
      setStatus(task.status);
      setPriority(task.priority);
      setStartDate(task.startDate);
      setDueDate(task.dueDate);
      setEstimatedHours(String(task.estimatedHours));
      setLoggedHours(String(task.loggedHours));
      setTagsText((task.tags ?? []).join(', '));
      setClientVisible(task.clientVisible);
    } else {
      setTitle('');
      setDescription('');
      setProjectId(defaultProjectId || projects[0]?.id || '');
      setAssigneeId('');
      setStatus(defaultStatus);
      setPriority('medium');
      setStartDate(format(new Date(), 'yyyy-MM-dd'));
      setDueDate(defaultDueDate || format(addDays(new Date(), 7), 'yyyy-MM-dd'));
      setEstimatedHours('8');
      setLoggedHours('0');
      setTagsText('');
      setClientVisible(false);
    }
    setError(null);
  }, [open, task, projects, defaultProjectId, defaultStatus, defaultDueDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Task title is required.');
      return;
    }
    if (!projectId) {
      setError('Please select a project.');
      return;
    }
    const assignee = members.find((m) => m.id === assigneeId || m.userId === assigneeId);
    setSaving(true);
    setError(null);
    try {
      await onSave({
        id: task?.id,
        projectId,
        assigneeId: assignee ? assignee.id : '',
        assigneeName: assignee ? assignee.displayName : '',
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        startDate,
        dueDate,
        estimatedHours: Number(estimatedHours) || 0,
        loggedHours: Number(loggedHours) || 0,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, FIELD_LIMITS.maxTags),
        clientVisible,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save task.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(task.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete task.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? 'Edit task' : 'Create task'}
      subtitle={task ? 'Update schedule, ownership, hours, or visibility.' : 'Assign an actionable item to a project.'}
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="task-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Title
          </label>
          <input
            id="task-title"
            type="text"
            required
            maxLength={FIELD_LIMITS.taskTitle}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Finalize onboarding walkthrough"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="task-project" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Project
            </label>
            <select
              id="task-project"
              required
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {projects.length === 0 && <option value="">No projects available</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="task-assignee" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Assignee
            </label>
            <select
              id="task-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="">Unassigned</option>
              {members.filter((m) => m.role !== 'client').map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} ({m.department})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="col-span-2 sm:col-span-2">
            <label htmlFor="task-status" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Status
            </label>
            <select
              id="task-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {TASK_COLUMNS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2 sm:col-span-2">
            <label htmlFor="task-priority" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Priority
            </label>
            <select
              id="task-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="task-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Start date
            </label>
            <input
              id="task-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="task-due" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Due date
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-2.5 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="task-est" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Est. hours
            </label>
            <input
              id="task-est"
              type="number"
              min={0}
              max={500}
              step={0.5}
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
              className="w-full px-2.5 py-2 text-sm tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="task-log" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Logged hrs
            </label>
            <input
              id="task-log"
              type="number"
              min={0}
              max={500}
              step={0.5}
              value={loggedHours}
              onChange={(e) => setLoggedHours(e.target.value)}
              className="w-full px-2.5 py-2 text-sm tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="task-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Description
          </label>
          <textarea
            id="task-desc"
            rows={3}
            maxLength={FIELD_LIMITS.taskDescription}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Acceptance criteria, links, or notes..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label htmlFor="task-tags" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Labels (comma separated)
            </label>
            <input
              id="task-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Design, API, Client"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pt-5 cursor-pointer">
            <input
              type="checkbox"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-indigo-700"
            />
            <span>Visible to client portal</span>
          </label>
        </div>

        {error && <p className="text-xs text-rose-700 dark:text-rose-400">{error}</p>}

        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
          {task && onDelete && canDelete ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDelete()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete task
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || projects.length === 0}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {saving ? 'Saving...' : task ? 'Save changes' : 'Create task'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
