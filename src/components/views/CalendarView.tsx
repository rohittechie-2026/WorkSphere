import { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Flag, Plus } from 'lucide-react';
import {
  MILESTONE_STATUS_META,
  PRIORITY_META,
  type Milestone,
  type Project,
  type Task,
  type WorkspaceRole,
} from '../../types/worksphere';

interface CalendarViewProps {
  role: WorkspaceRole;
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
  onOpenTask: (task: Task) => void;
  onNewTaskOnDate: (dueDate: string) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarView({
  role,
  projects,
  tasks,
  milestones,
  onOpenTask,
  onNewTaskOnDate,
}: CalendarViewProps) {
  const [cursor, setCursor] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(format(new Date(), 'yyyy-MM-dd'));
  const canCreate = role !== 'client';

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  const selectedTasks = useMemo(
    () => tasks.filter((t) => t.dueDate === selectedDay),
    [tasks, selectedDay],
  );
  const selectedMilestones = useMemo(
    () => milestones.filter((m) => m.dueDate === selectedDay),
    [milestones, selectedDay],
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <section className="xl:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            {format(cursor, 'MMMM yyyy')}
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setCursor((d) => subMonths(d, 1))}
              aria-label="Previous month"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursor((d) => addMonths(d, 1))}
              aria-label="Next month"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="px-3 py-2 text-center border-r last:border-r-0 border-slate-100 dark:border-slate-800/80">
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800/80">
          {days.map((day) => {
            const iso = format(day, 'yyyy-MM-dd');
            const dayTasks = tasks.filter((t) => t.dueDate === iso);
            const dayMs = milestones.filter((m) => m.dueDate === iso);
            const inMonth = isSameMonth(day, cursor);
            const isSelected = iso === selectedDay;
            return (
              <div
                key={iso}
                onClick={() => setSelectedDay(iso)}
                className={`min-h-[104px] p-2 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                    : inMonth
                      ? 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      : 'bg-slate-50/60 dark:bg-slate-950/50 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isToday(day)
                        ? 'font-bold text-indigo-700 dark:text-indigo-400'
                        : inMonth
                          ? 'text-slate-700 dark:text-slate-300'
                          : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {format(day, 'd')}
                  </span>
                  {dayTasks.length + dayMs.length > 0 && (
                    <span className="text-[10px] font-mono tabular-nums text-slate-400">
                      {dayTasks.length + dayMs.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  {dayMs.slice(0, 1).map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center gap-1 text-[10px] font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded truncate"
                    >
                      <Flag className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate">{m.title}</span>
                    </div>
                  ))}
                  {dayTasks.slice(0, 2).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenTask(t);
                      }}
                      className="w-full text-left text-[10px] text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 px-1.5 py-0.5 rounded truncate transition-colors"
                    >
                      {t.title}
                    </button>
                  ))}
                  {dayTasks.length + dayMs.length > 3 && (
                    <div className="text-[10px] text-slate-400 pl-1">
                      +{dayTasks.length + dayMs.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <aside className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Selected day</p>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums mt-0.5">
              {selectedDay}
            </h3>
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={() => onNewTaskOnDate(selectedDay)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Add task
            </button>
          )}
        </div>

        <div className="space-y-3">
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Milestones ({selectedMilestones.length})
          </h4>
          {selectedMilestones.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No milestones due.</p>
          ) : (
            selectedMilestones.map((m) => (
              <div key={m.id} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-1">
                <p className="text-xs font-medium text-slate-900 dark:text-slate-100">{m.title}</p>
                <p className={`text-[11px] ${MILESTONE_STATUS_META[m.status].colorClass}`}>
                  {MILESTONE_STATUS_META[m.status].label}
                </p>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Tasks due ({selectedTasks.length})
          </h4>
          {selectedTasks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No tasks scheduled for this date.</p>
          ) : (
            selectedTasks.map((t) => {
              const proj = projects.find((p) => p.id === t.projectId);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenTask(t)}
                  className="w-full text-left p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors space-y-1"
                >
                  <p className="text-xs font-medium text-slate-900 dark:text-slate-100">{t.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {proj?.code || 'TASK'}
                    <span aria-hidden="true"> · </span>
                    <span className={PRIORITY_META[t.priority].colorClass}>
                      {PRIORITY_META[t.priority].label}
                    </span>
                  </p>
                </button>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
