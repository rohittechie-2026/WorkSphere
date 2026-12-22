import type { Timestamp } from 'firebase/firestore';

export type WorkspaceRole = 'owner' | 'admin' | 'manager' | 'member' | 'client';
export type ProjectStatus = 'planning' | 'active' | 'at_risk' | 'completed' | 'archived';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done';
export type MilestoneStatus = 'upcoming' | 'in_progress' | 'completed' | 'missed';
export type DocumentCategory = 'spec' | 'brief' | 'meeting_notes' | 'report' | 'asset_link';
export type MessageChannel = 'general' | 'client' | 'engineering' | 'design';
export type ActivityTargetType = 'workspace' | 'project' | 'task' | 'milestone' | 'document' | 'member' | 'template';
export type NotificationType = 'task_assigned' | 'milestone_due' | 'mention' | 'project_update' | 'client_comment';
export type TemplateCategory = 'product_launch' | 'agency_client' | 'engineering_sprint' | 'marketing_campaign';

export type ActiveView =
  | 'overview'
  | 'projects'
  | 'board'
  | 'timeline'
  | 'calendar'
  | 'team'
  | 'collaboration'
  | 'documents'
  | 'templates'
  | 'reports';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  title?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface UserMembership {
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
  joinedAt?: Timestamp | string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description?: string;
  ownerId: string;
  clientPortalEnabled: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId?: string;
  displayName: string;
  role: WorkspaceRole;
  department: string;
  weeklyCapacityHours: number;
  avatarUrl?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Project {
  id: string;
  workspaceId: string;
  ownerId: string;
  name: string;
  code: string;
  description?: string;
  status: ProjectStatus;
  priority: Priority;
  color: string;
  startDate: string;
  dueDate: string;
  clientVisible: boolean;
  clientName?: string;
  progress: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Task {
  id: string;
  workspaceId: string;
  projectId: string;
  creatorId: string;
  assigneeId?: string;
  assigneeName?: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: Priority;
  startDate: string;
  dueDate: string;
  estimatedHours: number;
  loggedHours: number;
  tags: string[];
  order: number;
  clientVisible: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Milestone {
  id: string;
  workspaceId: string;
  projectId: string;
  ownerId: string;
  title: string;
  description?: string;
  dueDate: string;
  status: MilestoneStatus;
  clientVisible: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface WorkspaceDocument {
  id: string;
  workspaceId: string;
  projectId?: string;
  authorId: string;
  authorName: string;
  title: string;
  category: DocumentCategory;
  content: string;
  externalUrl?: string;
  clientVisible: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Message {
  id: string;
  workspaceId: string;
  projectId?: string;
  authorId: string;
  authorName: string;
  authorRole: WorkspaceRole;
  channel: MessageChannel;
  body: string;
  createdAt?: Timestamp | string;
}

export interface ActivityEvent {
  id: string;
  workspaceId: string;
  projectId?: string;
  actorId: string;
  actorName: string;
  action: string;
  targetType: ActivityTargetType;
  targetTitle: string;
  createdAt?: Timestamp | string;
}

export interface NotificationItem {
  id: string;
  workspaceId: string;
  recipientId: string;
  title: string;
  body: string;
  type: NotificationType;
  read: boolean;
  createdAt?: Timestamp | string;
}

export interface ProjectTemplate {
  id: string;
  workspaceId: string;
  creatorId: string;
  name: string;
  category: TemplateCategory;
  description?: string;
  defaultTasks: string[];
  defaultMilestones: string[];
  estimatedWeeks: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export const FIELD_LIMITS = {
  id: 128,
  workspaceName: 100,
  workspaceSlug: 80,
  workspaceDescription: 500,
  displayName: 100,
  department: 80,
  projectName: 120,
  projectCode: 16,
  projectDescription: 1000,
  taskTitle: 160,
  taskDescription: 2000,
  maxTags: 8,
  milestoneTitle: 140,
  milestoneDescription: 1000,
  docTitle: 160,
  docContent: 15000,
  externalUrl: 500,
  messageBody: 2000,
  templateName: 120,
  templateDescription: 600,
  maxTemplateTasks: 15,
  maxTemplateMilestones: 8,
} as const;

export const TASK_COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'in_review', label: 'In Review' },
  { id: 'done', label: 'Done' },
];

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  manager: 'Manager',
  member: 'Member',
  client: 'Client',
};

export const ROLE_DESCRIPTIONS: Record<WorkspaceRole, string> = {
  owner: 'Full control over workspace settings, billing, roles, and projects.',
  admin: 'Manage team roles, projects, templates, documents, and archive states.',
  manager: 'Create and edit projects, milestones, tasks, schedules, and templates.',
  member: 'Create tasks, update progress, log hours, collaborate, and share docs.',
  client: 'Read client-shared deliverables and message in the Client channel.',
};

export const PROJECT_STATUS_META: Record<ProjectStatus, { label: string; colorClass: string }> = {
  planning: { label: 'Planning', colorClass: 'text-slate-600 dark:text-slate-400' },
  active: { label: 'On Track', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  at_risk: { label: 'At Risk', colorClass: 'text-amber-700 dark:text-amber-400' },
  completed: { label: 'Completed', colorClass: 'text-indigo-700 dark:text-indigo-400' },
  archived: { label: 'Archived', colorClass: 'text-slate-500 dark:text-slate-500' },
};

export const PRIORITY_META: Record<Priority, { label: string; colorClass: string }> = {
  low: { label: 'Low', colorClass: 'text-slate-500 dark:text-slate-400' },
  medium: { label: 'Medium', colorClass: 'text-indigo-700 dark:text-indigo-400' },
  high: { label: 'High', colorClass: 'text-amber-700 dark:text-amber-400' },
  urgent: { label: 'Urgent', colorClass: 'text-rose-700 dark:text-rose-400' },
};

export const MILESTONE_STATUS_META: Record<MilestoneStatus, { label: string; colorClass: string }> = {
  upcoming: { label: 'Upcoming', colorClass: 'text-slate-600 dark:text-slate-400' },
  in_progress: { label: 'In Progress', colorClass: 'text-indigo-700 dark:text-indigo-400' },
  completed: { label: 'Completed', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  missed: { label: 'Overdue', colorClass: 'text-rose-700 dark:text-rose-400' },
};

export const DOC_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  spec: 'Specification',
  brief: 'Project Brief',
  meeting_notes: 'Meeting Notes',
  report: 'Report',
  asset_link: 'Asset Link',
};

export const TEMPLATE_CATEGORY_LABELS: Record<TemplateCategory, string> = {
  product_launch: 'Product Launch',
  agency_client: 'Agency Client',
  engineering_sprint: 'Engineering Sprint',
  marketing_campaign: 'Marketing Campaign',
};

export const CHANNEL_META: Record<MessageChannel, { label: string; description: string }> = {
  general: { label: 'General', description: 'Workspace-wide announcements and team alignment.' },
  client: { label: 'Client Portal', description: 'Shared channel visible to external client collaborators.' },
  engineering: { label: 'Engineering', description: 'Technical specs, releases, and architecture reviews.' },
  design: { label: 'Design', description: 'UI critiques, assets, and design system updates.' },
};

export const GENERATED_ASSETS = {
  signinHero: '/src/assets/images/signin_hero_workspace_1797931518277.jpg',
  avatarLeadPm: '/src/assets/images/avatar_lead_pm_1797931517557.jpg',
  avatarEngDirector: '/src/assets/images/avatar_eng_director_1797931519412.jpg',
  avatarDesignLead: '/src/assets/images/avatar_design_lead_1797931519590.jpg',
  avatarClientExec: '/src/assets/images/avatar_client_exec_1797931519639.jpg',
} as const;
