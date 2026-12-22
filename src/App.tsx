import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckCheck,
  CopyCheck,
  FileText,
  FolderKanban,
  GanttChartSquare,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  createDocument,
  createMember,
  createMilestone,
  createNotification,
  createProject,
  createTask,
  createTemplate,
  createWorkspace,
  deleteDocument,
  deleteMember,
  deleteMessage,
  deleteMilestone,
  deleteProject,
  deleteTask,
  deleteTemplate,
  fetchWorkspaceBundle,
  formatTimestamp,
  getWorkspace,
  launchProjectFromTemplate,
  listUserMemberships,
  logActivity,
  markNotificationRead,
  seedSampleWorkspace,
  sendMessage,
  subscribeMessages,
  subscribeNotifications,
  syncUserProfile,
  updateDocument,
  updateMember,
  updateMilestone,
  updateProject,
  updateTask,
  updateUserMembershipName,
  updateWorkspaceSettings,
} from './lib/firestoreService';
import {
  ROLE_LABELS,
  type ActiveView,
  type ActivityEvent,
  type DocumentCategory,
  type Message,
  type MessageChannel,
  type Milestone,
  type MilestoneStatus,
  type NotificationItem,
  type Priority,
  type Project,
  type ProjectStatus,
  type ProjectTemplate,
  type Task,
  type TaskStatus,
  type TemplateCategory,
  type UserMembership,
  type UserProfile,
  type Workspace,
  type WorkspaceDocument,
  type WorkspaceMember,
  type WorkspaceRole,
} from './types/worksphere';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { WorkspaceOnboarding } from './components/WorkspaceOnboarding';
import { Avatar } from './components/ui/Avatar';
import { TaskModal } from './components/TaskModal';
import { ProjectModal } from './components/ProjectModal';
import { SettingsModal } from './components/SettingsModal';
import { OverviewView } from './components/views/OverviewView';
import { ProjectsView } from './components/views/ProjectsView';
import { BoardView } from './components/views/BoardView';
import { TimelineView } from './components/views/TimelineView';
import { CalendarView } from './components/views/CalendarView';
import { TeamWorkloadView } from './components/views/TeamWorkloadView';
import { CollaborationView } from './components/views/CollaborationView';
import { DocumentsView } from './components/views/DocumentsView';
import { TemplatesView } from './components/views/TemplatesView';
import { ReportsView } from './components/views/ReportsView';

const NAV_ITEMS: { id: ActiveView; label: string; icon: typeof LayoutDashboard; hideForClient?: boolean }[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'board', label: 'Task Board', icon: Kanban },
  { id: 'timeline', label: 'Timeline', icon: GanttChartSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'collaboration', label: 'Channels', icon: MessageSquare },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'team', label: 'Team & Workload', icon: Users, hideForClient: true },
  { id: 'templates', label: 'Templates', icon: CopyCheck, hideForClient: true },
  { id: 'reports', label: 'Reports', icon: BarChart3, hideForClient: true },
];

const VIEW_TITLES: Record<ActiveView, string> = {
  overview: 'Dashboard',
  projects: 'Projects',
  board: 'Task Board',
  timeline: 'Timeline & Milestones',
  calendar: 'Calendar',
  team: 'Team & Workload',
  collaboration: 'Team Channels',
  documents: 'Documents',
  templates: 'Templates',
  reports: 'Performance Reports',
};

function WorkSphereApp() {
  // Theme
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('ws_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('ws_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  // Auth & workspace state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Domain records
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [documents, setDocuments] = useState<WorkspaceDocument[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // UI state
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [boardProjectFilter, setBoardProjectFilter] = useState<string>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultTaskStatus, setDefaultTaskStatus] = useState<TaskStatus>('todo');
  const [defaultTaskDueDate, setDefaultTaskDueDate] = useState<string | undefined>(undefined);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((curr) => (curr === message ? null : curr)), 3200);
  }, []);

  const currentRole: WorkspaceRole = useMemo(() => {
    const m = memberships.find((x) => x.workspaceId === activeWorkspaceId);
    if (m) return m.role;
    if (workspace && user && workspace.ownerId === user.uid) return 'owner';
    return 'member';
  }, [memberships, activeWorkspaceId, workspace, user]);

  const actorName = profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Member';
  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  // Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setMemberships([]);
        setActiveWorkspaceId(null);
        setWorkspace(null);
        setAuthReady(true);
        return;
      }
      try {
        const [prof, mems] = await Promise.all([
          syncUserProfile(nextUser),
          listUserMemberships(nextUser.uid),
        ]);
        setProfile(prof);
        setMemberships(mems);
        const savedWs = (() => {
          try {
            return window.localStorage.getItem('ws_active_workspace');
          } catch {
            return null;
          }
        })();
        const initialId =
          mems.find((m) => m.workspaceId === savedWs)?.workspaceId ?? mems[0]?.workspaceId ?? null;
        setActiveWorkspaceId(initialId);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load workspace profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Load active workspace bundle
  useEffect(() => {
    if (!authReady || !user || !activeWorkspaceId) return;
    let cancelled = false;
    const roleForQuery = memberships.find((m) => m.workspaceId === activeWorkspaceId)?.role ?? 'owner';
    setLoadingWorkspace(true);
    try {
      window.localStorage.setItem('ws_active_workspace', activeWorkspaceId);
    } catch {
      // ignore
    }

    Promise.all([getWorkspace(activeWorkspaceId), fetchWorkspaceBundle(activeWorkspaceId, roleForQuery)])
      .then(([ws, bundle]) => {
        if (cancelled) return;
        setWorkspace(ws);
        setMembers(bundle.members);
        setProjects(bundle.projects);
        setTasks(bundle.tasks);
        setMilestones(bundle.milestones);
        setDocuments(bundle.documents);
        setActivities(bundle.activities);
        setTemplates(bundle.templates);
      })
      .finally(() => {
        if (!cancelled) setLoadingWorkspace(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user, activeWorkspaceId, memberships]);

  // Real-time listeners for live messages & notifications
  useEffect(() => {
    if (!authReady || !user || !activeWorkspaceId) return;
    const unsubMsgs = subscribeMessages(activeWorkspaceId, currentRole, setMessages);
    const unsubNotifs = subscribeNotifications(activeWorkspaceId, user.uid, setNotifications);
    return () => {
      unsubMsgs();
      unsubNotifs();
    };
  }, [authReady, user, activeWorkspaceId, currentRole]);

  // Auth handlers
  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // Workspace creation / seeding
  const handleCreateWorkspace = async (input: { name: string; description: string; clientPortalEnabled: boolean }) => {
    if (!user) return;
    const res = await createWorkspace(user, input);
    setMemberships((prev) => [...prev, res.membership]);
    setWorkspace(res.workspace);
    setActiveWorkspaceId(res.workspace.id);
    setActiveView('overview');
    showToast(`Created workspace "${res.workspace.name}"`);
  };

  const handleSeedSample = async () => {
    if (!user) return;
    const res = await seedSampleWorkspace(user);
    setMemberships((prev) => [...prev, res.membership]);
    setWorkspace(res.workspace);
    setActiveWorkspaceId(res.workspace.id);
    setActiveView('overview');
    showToast('Sample workspace loaded');
  };

  const handleSaveWorkspaceSettings = async (updates: {
    name: string;
    description: string;
    clientPortalEnabled: boolean;
  }) => {
    if (!activeWorkspaceId || !user) return;
    await updateWorkspaceSettings(activeWorkspaceId, updates);
    await updateUserMembershipName(user.uid, activeWorkspaceId, updates.name, currentRole);
    setWorkspace((prev) => (prev ? { ...prev, ...updates } : prev));
    setMemberships((prev) =>
      prev.map((m) => (m.workspaceId === activeWorkspaceId ? { ...m, workspaceName: updates.name } : m)),
    );
    showToast('Workspace settings saved');
  };

  // Helper to push activity record cleanly
  const recordActivity = async (
    action: string,
    targetType: ActivityEvent['targetType'],
    targetTitle: string,
    projectId?: string,
  ) => {
    if (!activeWorkspaceId || !user || currentRole === 'client') return;
    const ev = await logActivity(activeWorkspaceId, { uid: user.uid, name: actorName }, action, targetType, targetTitle, projectId);
    if (ev) setActivities((prev) => [ev, ...prev].slice(0, 40));
  };

  // Projects handlers
  const handleSaveProject = async (payload: {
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
  }) => {
    if (!activeWorkspaceId || !user) return;
    const isAdmin = currentRole === 'owner' || currentRole === 'admin';
    if (payload.id) {
      await updateProject(activeWorkspaceId, payload.id, payload, isAdmin);
      setProjects((prev) => prev.map((p) => (p.id === payload.id ? { ...p, ...payload } : p)));
      await recordActivity('updated project', 'project', payload.name, payload.id);
      showToast('Project updated');
    } else {
      const created = await createProject(activeWorkspaceId, user.uid, payload);
      setProjects((prev) => [...prev, created]);
      await recordActivity('created project', 'project', created.name, created.id);
      showToast('Project created');
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!activeWorkspaceId) return;
    const target = projects.find((p) => p.id === projectId);
    await deleteProject(activeWorkspaceId, projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (target) await recordActivity('deleted project', 'project', target.name);
    showToast('Project deleted');
  };

  // Tasks handlers
  const handleSaveTask = async (payload: {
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
  }) => {
    if (!activeWorkspaceId || !user) return;
    if (payload.id) {
      await updateTask(activeWorkspaceId, payload.id, payload);
      setTasks((prev) => prev.map((t) => (t.id === payload.id ? { ...t, ...payload } : t)));
      await recordActivity('updated task', 'task', payload.title, payload.projectId);
      showToast('Task saved');
    } else {
      const created = await createTask(activeWorkspaceId, user.uid, payload);
      setTasks((prev) => [...prev, created]);
      await recordActivity('created task', 'task', created.title, created.projectId);
      if (created.assigneeId === user.uid) {
        await createNotification(activeWorkspaceId, user.uid, 'Task assigned to you', created.title, 'task_assigned');
      }
      showToast('Task created');
    }
  };

  const handleMoveTask = async (taskId: string, nextStatus: TaskStatus) => {
    if (!activeWorkspaceId) return;
    const prevTasks = tasks;
    const target = tasks.find((t) => t.id === taskId);
    setTasks((curr) => curr.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));
    try {
      await updateTask(activeWorkspaceId, taskId, { status: nextStatus });
      if (target) {
        await recordActivity(`moved task to ${nextStatus.replace('_', ' ')}`, 'task', target.title, target.projectId);
      }
    } catch {
      setTasks(prevTasks);
      showToast('Could not update task status');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!activeWorkspaceId) return;
    const target = tasks.find((t) => t.id === taskId);
    await deleteTask(activeWorkspaceId, taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (target) await recordActivity('deleted task', 'task', target.title, target.projectId);
    showToast('Task deleted');
  };

  // Milestones handlers
  const handleCreateMilestone = async (input: {
    projectId: string;
    title: string;
    description: string;
    dueDate: string;
    status: MilestoneStatus;
    clientVisible: boolean;
  }) => {
    if (!activeWorkspaceId || !user) return;
    const created = await createMilestone(activeWorkspaceId, user.uid, input);
    setMilestones((prev) => [...prev, created].sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
    await recordActivity('added milestone', 'milestone', created.title, created.projectId);
    showToast('Milestone added');
  };

  const handleUpdateMilestoneStatus = async (milestoneId: string, status: MilestoneStatus) => {
    if (!activeWorkspaceId) return;
    await updateMilestone(activeWorkspaceId, milestoneId, { status });
    setMilestones((prev) => prev.map((m) => (m.id === milestoneId ? { ...m, status } : m)));
    showToast('Milestone updated');
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    if (!activeWorkspaceId) return;
    await deleteMilestone(activeWorkspaceId, milestoneId);
    setMilestones((prev) => prev.filter((m) => m.id !== milestoneId));
    showToast('Milestone removed');
  };

  // Members handlers
  const handleAddMember = async (input: {
    displayName: string;
    role: WorkspaceRole;
    department: string;
    weeklyCapacityHours: number;
  }) => {
    if (!activeWorkspaceId) return;
    const created = await createMember(activeWorkspaceId, input);
    setMembers((prev) => [...prev, created]);
    await recordActivity('added collaborator', 'member', created.displayName);
    showToast(`Added ${created.displayName}`);
  };

  const handleUpdateMemberRole = async (memberId: string, nextRole: WorkspaceRole) => {
    if (!activeWorkspaceId) return;
    await updateMember(activeWorkspaceId, memberId, { role: nextRole });
    setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role: nextRole } : m)));
    showToast('Role updated');
  };

  const handleDeleteMember = async (memberId: string) => {
    if (!activeWorkspaceId) return;
    await deleteMember(activeWorkspaceId, memberId);
    setMembers((prev) => prev.filter((m) => m.id !== memberId));
    showToast('Member removed');
  };

  // Documents handlers
  const handleSaveDocument = async (payload: {
    id?: string;
    projectId: string;
    title: string;
    category: DocumentCategory;
    content: string;
    externalUrl: string;
    clientVisible: boolean;
  }) => {
    if (!activeWorkspaceId || !user) return;
    if (payload.id) {
      await updateDocument(activeWorkspaceId, payload.id, payload);
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === payload.id ? { ...d, ...payload, updatedAt: new Date().toISOString() } : d,
        ),
      );
      await recordActivity('updated document', 'document', payload.title, payload.projectId);
      showToast('Document updated');
    } else {
      const created = await createDocument(activeWorkspaceId, { uid: user.uid, name: actorName }, payload);
      setDocuments((prev) => [created, ...prev]);
      await recordActivity('shared document', 'document', created.title, created.projectId);
      showToast('Document created');
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!activeWorkspaceId) return;
    await deleteDocument(activeWorkspaceId, docId);
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    showToast('Document deleted');
  };

  // Messages handlers
  const handleSendMessage = async (input: { channel: MessageChannel; body: string; projectId?: string }) => {
    if (!activeWorkspaceId || !user) return;
    await sendMessage(
      activeWorkspaceId,
      { uid: user.uid, name: actorName, role: currentRole },
      input,
    );
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeWorkspaceId) return;
    await deleteMessage(activeWorkspaceId, messageId);
  };

  // Templates handlers
  const handleCreateTemplate = async (input: {
    name: string;
    category: TemplateCategory;
    description: string;
    defaultTasks: string[];
    defaultMilestones: string[];
    estimatedWeeks: number;
  }) => {
    if (!activeWorkspaceId || !user) return;
    const created = await createTemplate(activeWorkspaceId, user.uid, input);
    setTemplates((prev) => [created, ...prev]);
    await recordActivity('created template', 'template', created.name);
    showToast('Template saved');
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!activeWorkspaceId) return;
    await deleteTemplate(activeWorkspaceId, templateId);
    setTemplates((prev) => prev.filter((t) => t.id !== templateId));
    showToast('Template removed');
  };

  const handleLaunchTemplate = async (
    template: ProjectTemplate,
    input: { projectName: string; code: string; startDate: string; clientName: string; clientVisible: boolean },
  ) => {
    if (!activeWorkspaceId || !user) return;
    const res = await launchProjectFromTemplate(activeWorkspaceId, user.uid, actorName, template, input);
    setProjects((prev) => [...prev, res.project]);
    setTasks((prev) => [...prev, ...res.tasks]);
    setMilestones((prev) => [...prev, ...res.milestones].sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
    setActiveView('board');
    setBoardProjectFilter(res.project.id);
    showToast(`Launched "${res.project.name}" with ${res.tasks.length} tasks`);
  };

  const handleMarkAllRead = async () => {
    if (!activeWorkspaceId) return;
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(unread.map((n) => markNotificationRead(activeWorkspaceId, n.id, true)));
  };

  // Render gates
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm text-slate-500 dark:text-slate-400">Loading WorkSphere...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignIn={handleSignIn} error={authError} />;
  }

  if (!activeWorkspaceId) {
    return (
      <WorkspaceOnboarding
        userName={actorName}
        onCreateWorkspace={handleCreateWorkspace}
        onSeedSample={handleSeedSample}
        onSignOut={handleSignOut}
      />
    );
  }

  const navItems = NAV_ITEMS.filter((item) => !(currentRole === 'client' && item.hideForClient));

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="flex flex-col min-h-0">
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveView('overview');
              setMobileMenuOpen(false);
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap"
          >
            WorkSphere
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Switcher */}
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80">
          <label htmlFor="ws-switch" className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            Workspace
          </label>
          <select
            id="ws-switch"
            value={activeWorkspaceId}
            onChange={(e) => {
              setActiveWorkspaceId(e.target.value);
              setBoardProjectFilter('all');
            }}
            className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 truncate"
          >
            {memberships.map((m) => (
              <option key={m.workspaceId} value={m.workspaceId}>
                {m.workspaceName}
              </option>
            ))}
          </select>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto ws-scroll px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveView(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Account & Settings */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            setMobileMenuOpen(false);
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg transition-colors"
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span>Workspace settings</span>
        </button>

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={actorName} src={profile?.photoURL || user.photoURL || undefined} size="sm" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {actorName}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {ROLE_LABELS[currentRole]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            aria-label="Sign out"
            className="p-1.5 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                {workspace?.name || 'Workspace'}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Toggle notifications"
                className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-indigo-700 text-white text-[10px] font-mono tabular-nums flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Notifications
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAllRead()}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700 dark:text-indigo-400 hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto ws-scroll divide-y divide-slate-100 dark:divide-slate-800/80">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-xs text-center text-slate-500 dark:text-slate-400">
                        You are all caught up.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.read && activeWorkspaceId) {
                              void markNotificationRead(activeWorkspaceId, n.id, true);
                            }
                          }}
                          className={`w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                            n.read ? 'opacity-70' : 'bg-indigo-50/40 dark:bg-indigo-950/20'
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{n.body}</p>
                          <p className="text-[10px] font-mono tabular-nums text-slate-400 mt-1">
                            {formatTimestamp(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Primary Action */}
            {currentRole !== 'client' && (
              <button
                type="button"
                onClick={() => {
                  if (activeView === 'projects') {
                    setEditingProject(null);
                    setProjectModalOpen(true);
                  } else {
                    setEditingTask(null);
                    setDefaultTaskStatus('todo');
                    setDefaultTaskDueDate(undefined);
                    setTaskModalOpen(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{activeView === 'projects' ? 'New project' : 'New task'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
          {loadingWorkspace ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/50 animate-pulse" />
                ))}
              </div>
              <div className="h-72 rounded-xl bg-slate-200/70 dark:bg-slate-800/50 animate-pulse" />
            </div>
          ) : (
            <>
              {activeView === 'overview' && (
                <OverviewView
                  role={currentRole}
                  projects={projects}
                  tasks={tasks}
                  milestones={milestones}
                  activities={activities}
                  members={members}
                  onNavigate={setActiveView}
                  onOpenProject={(p) => {
                    setBoardProjectFilter(p.id);
                    setActiveView('board');
                  }}
                  onNewProject={() => {
                    setEditingProject(null);
                    setProjectModalOpen(true);
                  }}
                  onOpenTask={(t) => {
                    setEditingTask(t);
                    setTaskModalOpen(true);
                  }}
                />
              )}

              {activeView === 'projects' && (
                <ProjectsView
                  role={currentRole}
                  projects={projects}
                  tasks={tasks}
                  onNewProject={() => {
                    setEditingProject(null);
                    setProjectModalOpen(true);
                  }}
                  onEditProject={(p) => {
                    setEditingProject(p);
                    setProjectModalOpen(true);
                  }}
                  onSelectProjectBoard={(id) => {
                    setBoardProjectFilter(id);
                    setActiveView('board');
                  }}
                />
              )}

              {activeView === 'board' && (
                <BoardView
                  role={currentRole}
                  projects={projects}
                  tasks={tasks}
                  members={members}
                  projectFilter={boardProjectFilter}
                  onProjectFilterChange={setBoardProjectFilter}
                  onNewTask={(status) => {
                    setEditingTask(null);
                    setDefaultTaskStatus(status || 'todo');
                    setDefaultTaskDueDate(undefined);
                    setTaskModalOpen(true);
                  }}
                  onEditTask={(t) => {
                    setEditingTask(t);
                    setTaskModalOpen(true);
                  }}
                  onMoveTask={handleMoveTask}
                />
              )}

              {activeView === 'timeline' && (
                <TimelineView
                  role={currentRole}
                  projects={projects}
                  tasks={tasks}
                  milestones={milestones}
                  onOpenTask={(t) => {
                    setEditingTask(t);
                    setTaskModalOpen(true);
                  }}
                  onCreateMilestone={handleCreateMilestone}
                  onUpdateMilestoneStatus={handleUpdateMilestoneStatus}
                  onDeleteMilestone={handleDeleteMilestone}
                />
              )}

              {activeView === 'calendar' && (
                <CalendarView
                  role={currentRole}
                  projects={projects}
                  tasks={tasks}
                  milestones={milestones}
                  onOpenTask={(t) => {
                    setEditingTask(t);
                    setTaskModalOpen(true);
                  }}
                  onNewTaskOnDate={(dueDate) => {
                    setEditingTask(null);
                    setDefaultTaskStatus('todo');
                    setDefaultTaskDueDate(dueDate);
                    setTaskModalOpen(true);
                  }}
                />
              )}

              {activeView === 'collaboration' && (
                <CollaborationView
                  currentUserId={user.uid}
                  role={currentRole}
                  messages={messages}
                  projects={projects}
                  members={members}
                  onSendMessage={handleSendMessage}
                  onDeleteMessage={handleDeleteMessage}
                />
              )}

              {activeView === 'documents' && (
                <DocumentsView
                  role={currentRole}
                  currentUserId={user.uid}
                  documents={documents}
                  projects={projects}
                  onSaveDocument={handleSaveDocument}
                  onDeleteDocument={handleDeleteDocument}
                />
              )}

              {activeView === 'team' && (
                <TeamWorkloadView
                  role={currentRole}
                  members={members}
                  tasks={tasks}
                  onAddMember={handleAddMember}
                  onUpdateMemberRole={handleUpdateMemberRole}
                  onDeleteMember={handleDeleteMember}
                />
              )}

              {activeView === 'templates' && (
                <TemplatesView
                  role={currentRole}
                  templates={templates}
                  onCreateTemplate={handleCreateTemplate}
                  onDeleteTemplate={handleDeleteTemplate}
                  onLaunchTemplate={handleLaunchTemplate}
                />
              )}

              {activeView === 'reports' && (
                <ReportsView
                  workspaceName={workspace?.name || 'WorkSphere'}
                  projects={projects}
                  tasks={tasks}
                  milestones={milestones}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <TaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        task={editingTask}
        projects={projects}
        members={members}
        defaultProjectId={boardProjectFilter !== 'all' ? boardProjectFilter : projects[0]?.id}
        defaultStatus={defaultTaskStatus}
        defaultDueDate={defaultTaskDueDate}
        canDelete={currentRole !== 'client'}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      <ProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        project={editingProject}
        canDelete={currentRole === 'owner' || currentRole === 'admin'}
        onSave={handleSaveProject}
        onDelete={handleDeleteProject}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        workspace={workspace}
        canEdit={currentRole === 'owner' || currentRole === 'admin'}
        onSave={handleSaveWorkspaceSettings}
        onCreateNewWorkspace={handleCreateWorkspace}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 dark:bg-indigo-700 rounded-lg shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkSphereApp />
    </ErrorBoundary>
  );
}
