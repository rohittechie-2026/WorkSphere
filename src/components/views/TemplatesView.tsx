import { useState } from 'react';
import { format } from 'date-fns';
import { CopyCheck, Plus, Trash2 } from 'lucide-react';
import {
  FIELD_LIMITS,
  TEMPLATE_CATEGORY_LABELS,
  type ProjectTemplate,
  type TemplateCategory,
  type WorkspaceRole,
} from '../../types/worksphere';
import { Modal } from '../ui/Modal';

interface TemplatesViewProps {
  role: WorkspaceRole;
  templates: ProjectTemplate[];
  onCreateTemplate: (input: {
    name: string;
    category: TemplateCategory;
    description: string;
    defaultTasks: string[];
    defaultMilestones: string[];
    estimatedWeeks: number;
  }) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onLaunchTemplate: (
    template: ProjectTemplate,
    input: { projectName: string; code: string; startDate: string; clientName: string; clientVisible: boolean },
  ) => Promise<void>;
}

export function TemplatesView({
  role,
  templates,
  onCreateTemplate,
  onDeleteTemplate,
  onLaunchTemplate,
}: TemplatesViewProps) {
  const canManage = role === 'owner' || role === 'admin' || role === 'manager';
  const canAdmin = role === 'owner' || role === 'admin';

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('product_launch');
  const [description, setDescription] = useState('');
  const [weeks, setWeeks] = useState('4');
  const [tasksText, setTasksText] = useState('');
  const [milestonesText, setMilestonesText] = useState('');
  const [saving, setSaving] = useState(false);

  const [launchTarget, setLaunchTarget] = useState<ProjectTemplate | null>(null);
  const [projName, setProjName] = useState('');
  const [projCode, setProjCode] = useState('TMP-01');
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [clientName, setClientName] = useState('Internal');
  const [clientVisible, setClientVisible] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreateTemplate({
        name: name.trim(),
        category,
        description: description.trim(),
        defaultTasks: tasksText.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, FIELD_LIMITS.maxTemplateTasks),
        defaultMilestones: milestonesText.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, FIELD_LIMITS.maxTemplateMilestones),
        estimatedWeeks: Number(weeks) || 4,
      });
      setName('');
      setDescription('');
      setTasksText('');
      setMilestonesText('');
      setCreateOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!launchTarget || !projName.trim()) return;
    setSaving(true);
    try {
      await onLaunchTemplate(launchTarget, {
        projectName: projName.trim(),
        code: projCode.trim().toUpperCase(),
        startDate,
        clientName: clientName.trim() || 'Internal',
        clientVisible,
      });
      setLaunchTarget(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Reusable project templates
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Standardize repeatable workflows with pre-built starter tasks and milestones.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New template
          </button>
        )}
      </div>

      {templates.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            No project templates created yet.
          </p>
          {canManage && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg"
            >
              Create first template
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {templates.map((tpl) => (
            <article
              key={tpl.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{TEMPLATE_CATEGORY_LABELS[tpl.category]}</span>
                  <span className="font-mono tabular-nums">{tpl.estimatedWeeks}w</span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {tpl.name}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {tpl.description || 'Standard project checklist.'}
                </p>
                <div className="pt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {tpl.defaultTasks.length} starter tasks · {tpl.defaultMilestones.length} milestones
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                {canManage && (
                  <button
                    type="button"
                    onClick={() => {
                      setLaunchTarget(tpl);
                      setProjName(`${tpl.name} — Q2`);
                      setProjCode(`PRJ-${Math.floor(10 + Math.random() * 89)}`);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors"
                  >
                    <CopyCheck className="w-3.5 h-3.5" />
                    Use template
                  </button>
                )}
                {canAdmin && (
                  <button
                    type="button"
                    onClick={() => void onDeleteTemplate(tpl.id)}
                    aria-label={`Delete ${tpl.name}`}
                    className="p-2 text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Template Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create reusable template"
        subtitle="Define default tasks and milestones (one per line)."
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          <div>
            <label htmlFor="tpl-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Template name
            </label>
            <input
              id="tpl-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.templateName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tpl-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                id="tpl-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as TemplateCategory)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option value="product_launch">Product Launch</option>
                <option value="agency_client">Agency Client</option>
                <option value="engineering_sprint">Engineering Sprint</option>
                <option value="marketing_campaign">Marketing Campaign</option>
              </select>
            </div>
            <div>
              <label htmlFor="tpl-weeks" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Duration (weeks)
              </label>
              <input
                id="tpl-weeks"
                type="number"
                min={1}
                max={104}
                value={weeks}
                onChange={(e) => setWeeks(e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div>
            <label htmlFor="tpl-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              id="tpl-desc"
              rows={2}
              maxLength={FIELD_LIMITS.templateDescription}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 resize-none"
            />
          </div>
          <div>
            <label htmlFor="tpl-tasks" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Starter tasks (one per line, max 15)
            </label>
            <textarea
              id="tpl-tasks"
              rows={4}
              value={tasksText}
              onChange={(e) => setTasksText(e.target.value)}
              placeholder={'Kickoff meeting\nDraft initial spec\nDesign review'}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="tpl-ms" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Milestones (one per line, max 8)
            </label>
            <textarea
              id="tpl-ms"
              rows={2}
              value={milestonesText}
              onChange={(e) => setMilestonesText(e.target.value)}
              placeholder={'Approval Gate\nLaunch Day'}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg"
            >
              {saving ? 'Saving...' : 'Save template'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Launch Template Modal */}
      <Modal
        open={launchTarget !== null}
        onClose={() => setLaunchTarget(null)}
        title={`Launch from "${launchTarget?.name ?? ''}"`}
        subtitle="Creates the project, all starter tasks, and milestones atomically."
      >
        <form onSubmit={(e) => void handleLaunch(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="lp-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                New project name
              </label>
              <input
                id="lp-name"
                type="text"
                required
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="lp-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Code
              </label>
              <input
                id="lp-code"
                type="text"
                required
                maxLength={16}
                value={projCode}
                onChange={(e) => setProjCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                className="w-full px-3 py-2 text-sm font-mono uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="lp-start" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Kickoff date
              </label>
              <input
                id="lp-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="lp-client" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Client
              </label>
              <input
                id="lp-client"
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-indigo-700"
            />
            <span>Share project & tasks in client portal</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setLaunchTarget(null)}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg"
            >
              {saving ? 'Launching...' : 'Launch project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
