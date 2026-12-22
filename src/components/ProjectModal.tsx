import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { addDays, format } from 'date-fns';
import { Modal } from './ui/Modal';
import { FIELD_LIMITS, type Priority, type Project, type ProjectStatus } from '../types/worksphere';

const COLOR_OPTIONS = [
  { label: 'Indigo', value: '#4338ca' },
  { label: 'Teal', value: '#0f766e' },
  { label: 'Amber', value: '#b45309' },
  { label: 'Slate', value: '#334155' },
  { label: 'Rose', value: '#be123c' },
];

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  project: Project | null;
  canDelete?: boolean;
  onSave: (payload: {
    id?: string;
    name: string;
    code: string;
    description: string;
    status: ProjectStatus;
    priority: Priority;
    color: string;
    startDate: string;
    dueDate: string;
    clientVisible: boolean;
    clientName: string;
    progress: number;
  }) => Promise<void>;
  onDelete?: (projectId: string) => Promise<void>;
}

export function ProjectModal({
  open,
  onClose,
  project,
  canDelete = false,
  onSave,
  onDelete,
}: ProjectModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('PRJ-01');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [priority, setPriority] = useState<Priority>('medium');
  const [color, setColor] = useState('#4338ca');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [clientName, setClientName] = useState('Internal');
  const [clientVisible, setClientVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (project) {
      setName(project.name);
      setCode(project.code);
      setDescription(project.description ?? '');
      setStatus(project.status);
      setPriority(project.priority);
      setColor(project.color || '#4338ca');
      setStartDate(project.startDate);
      setDueDate(project.dueDate);
      setClientName(project.clientName || 'Internal');
      setClientVisible(project.clientVisible);
      setProgress(project.progress);
    } else {
      setName('');
      setCode(`PRJ-${Math.floor(10 + Math.random() * 89)}`);
      setDescription('');
      setStatus('planning');
      setPriority('medium');
      setColor('#4338ca');
      setStartDate(format(new Date(), 'yyyy-MM-dd'));
      setDueDate(format(addDays(new Date(), 35), 'yyyy-MM-dd'));
      setClientName('Internal');
      setClientVisible(false);
      setProgress(0);
    }
    setError(null);
  }, [open, project]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        id: project?.id,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        description: description.trim(),
        status,
        priority,
        color,
        startDate,
        dueDate,
        clientVisible,
        clientName: clientName.trim() || 'Internal',
        progress,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project ? 'Edit project' : 'New project'}
      subtitle="Define timeline, client visibility, status, and code."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="prj-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Project name
            </label>
            <input
              id="prj-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.projectName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Q2 Customer Portal"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="prj-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Code
            </label>
            <input
              id="prj-code"
              type="text"
              required
              maxLength={FIELD_LIMITS.projectCode}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
              className="w-full px-3 py-2 text-sm font-mono uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prj-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Description
          </label>
          <textarea
            id="prj-desc"
            rows={2}
            maxLength={FIELD_LIMITS.projectDescription}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Scope, goals, and key deliverables..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 resize-none"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="prj-status" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Status
            </label>
            <select
              id="prj-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="planning">Planning</option>
              <option value="active">On Track</option>
              <option value="at_risk">At Risk</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div>
            <label htmlFor="prj-priority" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Priority
            </label>
            <select
              id="prj-priority"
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
          <div>
            <label htmlFor="prj-color" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Marker
            </label>
            <select
              id="prj-color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {COLOR_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="prj-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Start date
            </label>
            <input
              id="prj-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="prj-due" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Target deadline
            </label>
            <input
              id="prj-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div>
            <label htmlFor="prj-client" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Client / Stakeholder
            </label>
            <input
              id="prj-client"
              type="text"
              maxLength={100}
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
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
            <span>Share in client portal</span>
          </label>
        </div>

        {project && (
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="prj-progress" className="font-medium text-slate-700 dark:text-slate-300">
                Overall progress
              </label>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">{progress}%</span>
            </div>
            <input
              id="prj-progress"
              type="range"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-indigo-700"
            />
          </div>
        )}

        {error && <p className="text-xs text-rose-700 dark:text-rose-400">{error}</p>}

        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
          {project && canDelete && onDelete ? (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onDelete(project.id);
                  onClose();
                } finally {
                  setSaving(false);
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete project
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2.5">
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
              {saving ? 'Saving...' : project ? 'Save changes' : 'Create project'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
