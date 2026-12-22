import { useState } from 'react';
import { ArrowRight, CalendarDays, Kanban, ShieldCheck, Users } from 'lucide-react';
import { GENERATED_ASSETS } from '../types/worksphere';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  error?: string | null;
}

export function AuthGate({ onSignIn, error }: AuthGateProps) {
  const [loading, setLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleLogin = async () => {
    setLoading(true);
    try {
      await onSignIn();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="w-full max-w-[1440px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8 border-b border-slate-200/80 dark:border-slate-800/80">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          WorkSphere
        </span>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
          <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Capabilities
          </a>
          <a href="#collaboration" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Collaboration
          </a>
          <a href="#reporting" className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0">
            Reporting
          </a>
        </nav>
        <button
          type="button"
          onClick={() => void handleLogin()}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
      </header>

      {/* Main Split Hero */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-6 md:px-10 py-10 md:py-16 flex flex-col justify-center gap-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-4">
            <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400 tracking-wide mb-4">
              Centralized Project Operations
            </p>
            <h1 className="font-display text-[clamp(2.25rem,3.6vw,3.35rem)] leading-[1.08] font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance] mb-5">
              Plan, coordinate, and deliver projects from one workspace.
            </h1>
            <p className="text-base leading-relaxed text-slate-600 dark:text-slate-400 max-w-lg mb-8">
              WorkSphere brings together project dashboards, task boards, timelines, calendars,
              team communication, shared documents, and client collaboration for distributed teams.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={() => void handleLogin()}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Multi-workspace · Role-based access
              </span>
            </div>

            {error && (
              <p className="mt-4 text-sm text-rose-700 dark:text-rose-400" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 relative min-h-[340px] lg:min-h-[460px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900">
            {!imgFailed ? (
              <img
                src={GENERATED_ASSETS.signinHero}
                alt="Minimalist architectural studio workspace with natural daylight"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-200 via-slate-100 to-indigo-100 dark:from-slate-900 dark:via-slate-800 dark:to-indigo-950 flex items-center justify-center p-10">
                <span className="font-display text-xl font-semibold text-slate-700 dark:text-slate-300">
                  WorkSphere Workspace
                </span>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent flex items-end p-6">
              <p className="text-sm text-white/95 font-medium">
                Built for startups, agencies, and cross-functional teams managing complex delivery schedules.
              </p>
            </div>
          </div>
        </div>

        {/* Full-width 4-column capability strip */}
        <section
          id="capabilities"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pt-8 border-t border-slate-200 dark:border-slate-800"
        >
          <div className="space-y-2">
            <Kanban className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Task Boards & Workflows
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Drag tasks across Backlog, To Do, In Progress, Review, and Done with clear owners and hour tracking.
            </p>
          </div>
          <div id="collaboration" className="space-y-2">
            <CalendarDays className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Timelines & Milestones
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Monitor Gantt schedules, checkpoint gates, and monthly calendars across every active initiative.
            </p>
          </div>
          <div className="space-y-2">
            <Users className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Team & Client Channels
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Coordinate live inside dedicated channels while sharing client-approved deliverables and documents.
            </p>
          </div>
          <div id="reporting" className="space-y-2">
            <ShieldCheck className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Role-Based Access & Reports
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Enforce workspace permissions for owners, managers, members, and clients with live workload reporting.
            </p>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-[1440px] mx-auto px-6 md:px-10 py-6 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>WorkSphere</span>
        <span>All-in-one project management platform</span>
      </footer>
    </div>
  );
}
