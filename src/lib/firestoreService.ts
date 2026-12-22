import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { addDays, format } from 'date-fns';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  FIELD_LIMITS,
  GENERATED_ASSETS,
  type ActivityEvent,
  type ActivityTargetType,
  type DocumentCategory,
  type Message,
  type MessageChannel,
  type Milestone,
  type MilestoneStatus,
  type NotificationItem,
  type NotificationType,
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
} from '../types/worksphere';

export function makeId(prefix: string): string {
  const raw = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || `workspace-${Date.now().toString(36)}`;
}

function sanitizeCode(input: string): string {
  const cleaned = input
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, FIELD_LIMITS.projectCode);
  return cleaned || 'PRJ';
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function trimStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function isoDate(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

function cleanTags(tags: string[]): string[] {
  return tags
    .map((t) => t.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.maxTags);
}

export function formatTimestamp(value: unknown): string {
  if (!value) return 'Just now';
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : format(d, 'MMM d, HH:mm');
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return format((value as { toDate: () => Date }).toDate(), 'MMM d, HH:mm');
  }
  return 'Just now';
}

// ------------------------------------------------------------------
// User Profile & Workspace Memberships
// ------------------------------------------------------------------
export async function syncUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = trimStr(user.displayName || user.email?.split('@')[0] || 'Team Member', FIELD_LIMITS.displayName);
    const email = trimStr(user.email || '', 200);
    const photoURL = trimStr(user.photoURL || '', 500);

    if (!snap.exists()) {
      const payload = {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        title: 'Workspace Member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return { uid: user.uid, displayName, email, photoURL, title: 'Workspace Member' };
    }

    const existing = snap.data() as UserProfile;
    const nextPhoto = photoURL || existing.photoURL || '';
    if (existing.displayName !== displayName || existing.photoURL !== nextPhoto) {
      await updateDoc(ref, {
        displayName,
        photoURL: nextPhoto,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...existing,
      displayName,
      photoURL: nextPhoto,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listUserMemberships(uid: string): Promise<UserMembership[]> {
  const path = `users/${uid}/memberships`;
  try {
    const q = query(collection(db, 'users', uid, 'memberships'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserMembership);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getWorkspace(workspaceId: string): Promise<Workspace | null> {
  const path = `workspaces/${workspaceId}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId));
    return snap.exists() ? (snap.data() as Workspace) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ------------------------------------------------------------------
// Workspace Creation & Sample Workspace Seeding (Explicit User Action)
// ------------------------------------------------------------------
export async function createWorkspace(
  user: User,
  input: { name: string; description?: string; clientPortalEnabled?: boolean },
): Promise<{ workspace: Workspace; membership: UserMembership }> {
  const workspaceId = makeId('ws');
  const name = trimStr(input.name, FIELD_LIMITS.workspaceName) || 'Untitled Workspace';
  const slug = `${slugify(name)}-${workspaceId.slice(-4)}`.slice(0, FIELD_LIMITS.workspaceSlug);
  const description = trimStr(input.description, FIELD_LIMITS.workspaceDescription);
  const clientPortalEnabled = Boolean(input.clientPortalEnabled ?? true);

  const path = `workspaces/${workspaceId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', workspaceId), {
      id: workspaceId,
      name,
      slug,
      description,
      ownerId: user.uid,
      clientPortalEnabled,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const displayName = trimStr(user.displayName || user.email?.split('@')[0] || 'Workspace Owner', FIELD_LIMITS.displayName);
    batch.set(doc(db, 'workspaces', workspaceId, 'members', user.uid), {
      id: user.uid,
      workspaceId,
      userId: user.uid,
      displayName,
      role: 'owner',
      department: 'Leadership',
      weeklyCapacityHours: 40,
      avatarUrl: trimStr(user.photoURL || GENERATED_ASSETS.avatarLeadPm, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', user.uid, 'memberships', workspaceId), {
      workspaceId,
      workspaceName: name,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    const actId = makeId('act');
    batch.set(doc(db, 'workspaces', workspaceId, 'activities', actId), {
      id: actId,
      workspaceId,
      actorId: user.uid,
      actorName: displayName,
      action: 'created workspace',
      targetType: 'workspace',
      targetTitle: name,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      workspace: { id: workspaceId, name, slug, description, ownerId: user.uid, clientPortalEnabled },
      membership: { workspaceId, workspaceName: name, role: 'owner' },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedSampleWorkspace(user: User): Promise<{ workspace: Workspace; membership: UserMembership }> {
  const workspaceId = makeId('ws');
  const name = 'Northstar Product Studio';
  const slug = `northstar-studio-${workspaceId.slice(-4)}`;
  const description = 'Unified workspace for product launches, client delivery sprints, and distributed engineering operations.';
  const displayName = trimStr(user.displayName || user.email?.split('@')[0] || 'Alex Rivera', FIELD_LIMITS.displayName);
  const today = new Date();

  const path = `workspaces/${workspaceId}`;
  try {
    const batch = writeBatch(db);

    // 1. Workspace root
    batch.set(doc(db, 'workspaces', workspaceId), {
      id: workspaceId,
      name,
      slug,
      description,
      ownerId: user.uid,
      clientPortalEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2. Owner membership + user index
    batch.set(doc(db, 'workspaces', workspaceId, 'members', user.uid), {
      id: user.uid,
      workspaceId,
      userId: user.uid,
      displayName,
      role: 'owner',
      department: 'Product & Ops',
      weeklyCapacityHours: 40,
      avatarUrl: trimStr(user.photoURL || GENERATED_ASSETS.avatarLeadPm, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', user.uid, 'memberships', workspaceId), {
      workspaceId,
      workspaceName: name,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });

    // 3. Team roster collaborators
    const teamMembers: { id: string; name: string; role: WorkspaceRole; dept: string; cap: number; avatar: string }[] = [
      { id: 'mem_priya', name: 'Priya Nair', role: 'admin', dept: 'Product', cap: 40, avatar: GENERATED_ASSETS.avatarLeadPm },
      { id: 'mem_kenji', name: 'Kenji Sato', role: 'manager', dept: 'Engineering', cap: 40, avatar: GENERATED_ASSETS.avatarEngDirector },
      { id: 'mem_astrid', name: 'Astrid Lind', role: 'member', dept: 'Design', cap: 35, avatar: GENERATED_ASSETS.avatarDesignLead },
      { id: 'mem_marcus', name: 'Marcus Reid', role: 'client', dept: 'Meridian Health', cap: 15, avatar: GENERATED_ASSETS.avatarClientExec },
    ];
    for (const m of teamMembers) {
      batch.set(doc(db, 'workspaces', workspaceId, 'members', m.id), {
        id: m.id,
        workspaceId,
        userId: '',
        displayName: m.name,
        role: m.role,
        department: m.dept,
        weeklyCapacityHours: m.cap,
        avatarUrl: m.avatar,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 4. Projects
    const p1 = 'proj_platform_v2';
    const p2 = 'proj_meridian_portal';
    const p3 = 'proj_q1_brand';

    const sampleProjects: Omit<Project, 'createdAt' | 'updatedAt'>[] = [
      {
        id: p1,
        workspaceId,
        ownerId: user.uid,
        name: 'Core Platform Refresh',
        code: 'PLT-01',
        description: 'End-to-end redesign of billing workflows, SSO onboarding, and reporting engine performance.',
        status: 'active',
        priority: 'high',
        color: '#4338ca',
        startDate: isoDate(addDays(today, -14)),
        dueDate: isoDate(addDays(today, 28)),
        clientVisible: true,
        clientName: 'Internal',
        progress: 62,
      },
      {
        id: p2,
        workspaceId,
        ownerId: user.uid,
        name: 'Meridian Client Portal',
        code: 'MRD-02',
        description: 'External stakeholder dashboard with live milestones, deliverable approvals, and compliance logs.',
        status: 'at_risk',
        priority: 'urgent',
        color: '#0f766e',
        startDate: isoDate(addDays(today, -10)),
        dueDate: isoDate(addDays(today, 18)),
        clientVisible: true,
        clientName: 'Meridian Health',
        progress: 45,
      },
      {
        id: p3,
        workspaceId,
        ownerId: user.uid,
        name: 'Brand Guidelines & Docs',
        code: 'BRD-03',
        description: 'Updated design token library, component documentation, and marketing launch assets.',
        status: 'planning',
        priority: 'medium',
        color: '#b45309',
        startDate: isoDate(addDays(today, 2)),
        dueDate: isoDate(addDays(today, 42)),
        clientVisible: false,
        clientName: 'Internal',
        progress: 20,
      },
    ];

    for (const p of sampleProjects) {
      batch.set(doc(db, 'workspaces', workspaceId, 'projects', p.id), {
        ...p,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 5. Tasks
    const sampleTasks: {
      id: string; projectId: string; assigneeId: string; assigneeName: string;
      title: string; desc: string; status: TaskStatus; priority: Priority;
      startOff: number; dueOff: number; est: number; log: number; tags: string[]; clientVisible: boolean;
    }[] = [
      { id: 'tsk_1', projectId: p1, assigneeId: 'mem_kenji', assigneeName: 'Kenji Sato', title: 'Audit SSO callback latency', desc: 'Profile OAuth exchange path and eliminate redundant token reads.', status: 'done', priority: 'high', startOff: -12, dueOff: -4, est: 10, log: 9, tags: ['Backend', 'Security'], clientVisible: false },
      { id: 'tsk_2', projectId: p1, assigneeId: 'mem_astrid', assigneeName: 'Astrid Lind', title: 'Finalize invoice table layout', desc: 'Update tabular column spacing and dark theme contrast pairs.', status: 'in_review', priority: 'medium', startOff: -6, dueOff: 3, est: 12, log: 10, tags: ['Design', 'UI'], clientVisible: true },
      { id: 'tsk_3', projectId: p1, assigneeId: 'mem_kenji', assigneeName: 'Kenji Sato', title: 'Build CSV export worker', desc: 'Stream project reporting rows without blocking main thread.', status: 'in_progress', priority: 'high', startOff: -3, dueOff: 6, est: 16, log: 8, tags: ['Reports', 'API'], clientVisible: true },
      { id: 'tsk_4', projectId: p1, assigneeId: user.uid, assigneeName: displayName, title: 'Publish release readiness brief', desc: 'Compile QA sign-off criteria and rollout communication plan.', status: 'todo', priority: 'medium', startOff: 1, dueOff: 9, est: 6, log: 0, tags: ['Ops'], clientVisible: true },
      { id: 'tsk_5', projectId: p2, assigneeId: 'mem_priya', assigneeName: 'Priya Nair', title: 'Confirm client compliance checklist', desc: 'Review data visibility rules with Meridian legal operations.', status: 'in_progress', priority: 'urgent', startOff: -4, dueOff: 2, est: 14, log: 9, tags: ['Compliance', 'Client'], clientVisible: true },
      { id: 'tsk_6', projectId: p2, assigneeId: 'mem_kenji', assigneeName: 'Kenji Sato', title: 'Scope document preview drawer', desc: 'Support inline brief reading and asset link verification.', status: 'in_progress', priority: 'high', startOff: -2, dueOff: 5, est: 18, log: 11, tags: ['Frontend'], clientVisible: true },
      { id: 'tsk_7', projectId: p2, assigneeId: 'mem_astrid', assigneeName: 'Astrid Lind', title: 'Design stakeholder approval flow', desc: 'Clarify sign-off states and revision history presentation.', status: 'todo', priority: 'high', startOff: 2, dueOff: 11, est: 14, log: 2, tags: ['Design', 'Client'], clientVisible: true },
      { id: 'tsk_8', projectId: p2, assigneeId: 'mem_priya', assigneeName: 'Priya Nair', title: 'Schedule executive walkthrough', desc: 'Book Q1 milestone review with Marcus Reid and ops team.', status: 'backlog', priority: 'medium', startOff: 5, dueOff: 14, est: 4, log: 0, tags: ['Meeting'], clientVisible: true },
      { id: 'tsk_9', projectId: p3, assigneeId: 'mem_astrid', assigneeName: 'Astrid Lind', title: 'Consolidate typography scale tokens', desc: 'Document display, body, and tabular numeral sizing standards.', status: 'todo', priority: 'medium', startOff: 2, dueOff: 16, est: 12, log: 0, tags: ['Design System'], clientVisible: false },
      { id: 'tsk_10', projectId: p3, assigneeId: user.uid, assigneeName: displayName, title: 'Draft launch announcement deck', desc: 'Outline product highlights and partner quotes for Q2.', status: 'backlog', priority: 'low', startOff: 8, dueOff: 24, est: 10, log: 0, tags: ['Marketing'], clientVisible: false },
    ];

    sampleTasks.forEach((t, idx) => {
      batch.set(doc(db, 'workspaces', workspaceId, 'tasks', t.id), {
        id: t.id,
        workspaceId,
        projectId: t.projectId,
        creatorId: user.uid,
        assigneeId: t.assigneeId,
        assigneeName: t.assigneeName,
        title: t.title,
        description: t.desc,
        status: t.status,
        priority: t.priority,
        startDate: isoDate(addDays(today, t.startOff)),
        dueDate: isoDate(addDays(today, t.dueOff)),
        estimatedHours: t.est,
        loggedHours: t.log,
        tags: t.tags,
        order: idx,
        clientVisible: t.clientVisible,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    // 6. Milestones
    const sampleMilestones: { id: string; projectId: string; title: string; desc: string; dueOff: number; status: MilestoneStatus; clientVisible: boolean }[] = [
      { id: 'ms_1', projectId: p1, title: 'Architecture & Security Sign-Off', desc: 'Final review of role gates and database schema limits.', dueOff: -2, status: 'completed', clientVisible: true },
      { id: 'ms_2', projectId: p1, title: 'Public Beta Release', desc: 'Deploy refreshed platform experience to pilot customers.', dueOff: 12, status: 'in_progress', clientVisible: true },
      { id: 'ms_3', projectId: p2, title: 'Meridian UAT Gate', desc: 'Client stakeholder acceptance testing on deliverables view.', dueOff: 7, status: 'in_progress', clientVisible: true },
      { id: 'ms_4', projectId: p3, title: 'Design System Freeze', desc: 'Lock color tokens and component specs for engineering.', dueOff: 28, status: 'upcoming', clientVisible: false },
    ];
    for (const ms of sampleMilestones) {
      batch.set(doc(db, 'workspaces', workspaceId, 'milestones', ms.id), {
        id: ms.id,
        workspaceId,
        projectId: ms.projectId,
        ownerId: user.uid,
        title: ms.title,
        description: ms.desc,
        dueDate: isoDate(addDays(today, ms.dueOff)),
        status: ms.status,
        clientVisible: ms.clientVisible,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 7. Documents
    const sampleDocs: { id: string; projectId: string; title: string; category: DocumentCategory; content: string; url: string; clientVisible: boolean }[] = [
      {
        id: 'doc_1',
        projectId: p1,
        title: 'Platform Refresh Technical Spec',
        category: 'spec',
        content: 'Overview\nThis release streamlines workspace navigation, strengthens role-based access enforcement, and consolidates project reporting.\n\nKey Deliverables\n- Unified Kanban, Timeline, and Calendar views\n- Recipient-scoped notifications and immutable activity feed\n- CSV export support for executive reporting reviews',
        url: '',
        clientVisible: true,
      },
      {
        id: 'doc_2',
        projectId: p2,
        title: 'Meridian Discovery Call Notes',
        category: 'meeting_notes',
        content: 'Attendees: Priya Nair, Kenji Sato, Marcus Reid\n\nDecisions\n- External stakeholders view milestones and client-marked briefs only.\n- Weekly Friday checkpoints in the Client Portal channel.\n- Approval sign-off target set for next week.',
        url: '',
        clientVisible: true,
      },
      {
        id: 'doc_3',
        projectId: p3,
        title: 'Brand Identity Token Draft',
        category: 'brief',
        content: 'Typography\n- Display: Plus Jakarta Sans (600/700)\n- Body: DM Sans (400/500)\n- Data & Metrics: JetBrains Mono tabular numerals\n\nPalette\nNeutral cool slates paired with a focused indigo primary action color.',
        url: '',
        clientVisible: false,
      },
    ];
    for (const d of sampleDocs) {
      batch.set(doc(db, 'workspaces', workspaceId, 'documents', d.id), {
        id: d.id,
        workspaceId,
        projectId: d.projectId,
        authorId: user.uid,
        authorName: displayName,
        title: d.title,
        category: d.category,
        content: d.content,
        externalUrl: d.url,
        clientVisible: d.clientVisible,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 8. Messages
    const sampleMsgs: { id: string; channel: MessageChannel; authorName: string; role: WorkspaceRole; body: string }[] = [
      { id: 'msg_1', channel: 'general', authorName: 'Priya Nair', role: 'admin', body: 'Welcome to Northstar Product Studio. Q1 milestones and capacity targets are now loaded across all three active initiatives.' },
      { id: 'msg_2', channel: 'engineering', authorName: 'Kenji Sato', role: 'manager', body: 'SSO latency audit passed QA benchmarks. Moving directly onto the CSV reporting worker this week.' },
      { id: 'msg_3', channel: 'design', authorName: 'Astrid Lind', role: 'member', body: 'Invoice table spacing and dark mode contrast tokens are ready for review in the spec doc.' },
      { id: 'msg_4', channel: 'client', authorName: 'Marcus Reid', role: 'client', body: 'Thanks team—looking forward to walking through the Meridian UAT deliverables on Friday.' },
    ];
    for (const msg of sampleMsgs) {
      batch.set(doc(db, 'workspaces', workspaceId, 'messages', msg.id), {
        id: msg.id,
        workspaceId,
        projectId: msg.channel === 'client' ? p2 : p1,
        authorId: user.uid,
        authorName: msg.authorName,
        authorRole: msg.role,
        channel: msg.channel,
        body: msg.body,
        createdAt: serverTimestamp(),
      });
    }

    // 9. Templates
    const sampleTemplates: { id: string; name: string; category: TemplateCategory; desc: string; weeks: number; tasks: string[]; milestones: string[] }[] = [
      {
        id: 'tpl_1',
        name: 'SaaS Product Launch',
        category: 'product_launch',
        desc: 'Structured launch blueprint from technical readiness through beta rollout and post-launch review.',
        weeks: 6,
        tasks: ['Define launch scope & KPIs', 'Complete QA regression suite', 'Prepare documentation & changelog', 'Brief customer success team', 'Coordinate staged rollout'],
        milestones: ['Feature Freeze', 'Beta Sign-Off', 'General Availability'],
      },
      {
        id: 'tpl_2',
        name: 'Agency Client Onboarding',
        category: 'agency_client',
        desc: 'Standardized kickoff template for client discovery, design approvals, and weekly delivery checkpoints.',
        weeks: 4,
        tasks: ['Host stakeholder kickoff call', 'Audit existing brand & assets', 'Deliver initial wireframes', 'Incorporate client revision round', 'Finalize handoff kit'],
        milestones: ['Discovery Complete', 'Client Approval Gate', 'Final Delivery'],
      },
      {
        id: 'tpl_3',
        name: 'Two-Week Engineering Sprint',
        category: 'engineering_sprint',
        desc: 'Lean sprint workflow covering backlog refinement, code review gates, and release retrospective.',
        weeks: 2,
        tasks: ['Sprint planning & estimation', 'Core API implementation', 'Frontend state integration', 'Security & peer review', 'Deploy & run retrospective'],
        milestones: ['Mid-Sprint Check-in', 'Release Deployed'],
      },
    ];
    for (const tpl of sampleTemplates) {
      batch.set(doc(db, 'workspaces', workspaceId, 'templates', tpl.id), {
        id: tpl.id,
        workspaceId,
        creatorId: user.uid,
        name: tpl.name,
        category: tpl.category,
        description: tpl.desc,
        defaultTasks: tpl.tasks,
        defaultMilestones: tpl.milestones,
        estimatedWeeks: tpl.weeks,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 10. Notifications & Activity
    const sampleNotifs: { id: string; title: string; body: string; type: NotificationType; read: boolean }[] = [
      { id: 'ntf_1', title: 'Meridian UAT Gate approaching', body: 'Acceptance testing checkpoint is scheduled in 7 days.', type: 'milestone_due', read: false },
      { id: 'ntf_2', title: 'Client message posted', body: 'Marcus Reid commented in the Client Portal channel.', type: 'client_comment', read: false },
      { id: 'ntf_3', title: 'Task ready for review', body: 'Astrid Lind moved "Finalize invoice table layout" to In Review.', type: 'task_assigned', read: true },
    ];
    for (const n of sampleNotifs) {
      batch.set(doc(db, 'workspaces', workspaceId, 'notifications', n.id), {
        id: n.id,
        workspaceId,
        recipientId: user.uid,
        title: n.title,
        body: n.body,
        type: n.type,
        read: n.read,
        createdAt: serverTimestamp(),
      });
    }

    const actId = makeId('act');
    batch.set(doc(db, 'workspaces', workspaceId, 'activities', actId), {
      id: actId,
      workspaceId,
      actorId: user.uid,
      actorName: displayName,
      action: 'initialized sample workspace with 3 projects and 10 tasks',
      targetType: 'workspace',
      targetTitle: name,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      workspace: { id: workspaceId, name, slug, description, ownerId: user.uid, clientPortalEnabled: true },
      membership: { workspaceId, workspaceName: name, role: 'owner' },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ------------------------------------------------------------------
// Workspace Settings
// ------------------------------------------------------------------
export async function updateWorkspaceSettings(
  workspaceId: string,
  updates: { name: string; description: string; clientPortalEnabled: boolean },
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    const name = trimStr(updates.name, FIELD_LIMITS.workspaceName);
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      name,
      slug: slugify(name),
      description: trimStr(updates.description, FIELD_LIMITS.workspaceDescription),
      clientPortalEnabled: Boolean(updates.clientPortalEnabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserMembershipName(uid: string, workspaceId: string, workspaceName: string, role: WorkspaceRole): Promise<void> {
  const path = `users/${uid}/memberships/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'memberships', workspaceId), {
      workspaceName: trimStr(workspaceName, FIELD_LIMITS.workspaceName),
      role,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ------------------------------------------------------------------
// Bulk Workspace Loader (Quota-efficient one-time getDocs)
// ------------------------------------------------------------------
export interface WorkspaceBundle {
  members: WorkspaceMember[];
  projects: Project[];
  tasks: Task[];
  milestones: Milestone[];
  documents: WorkspaceDocument[];
  activities: ActivityEvent[];
  templates: ProjectTemplate[];
}

export async function fetchWorkspaceBundle(workspaceId: string, role: WorkspaceRole): Promise<WorkspaceBundle> {
  const isClient = role === 'client';
  try {
    const [membersSnap, projectsSnap, tasksSnap, milestonesSnap, docsSnap, actSnap, tplSnap] = await Promise.all([
      getDocs(query(collection(db, 'workspaces', workspaceId, 'members'), limit(100))),
      getDocs(
        isClient
          ? query(collection(db, 'workspaces', workspaceId, 'projects'), where('clientVisible', '==', true), limit(100))
          : query(collection(db, 'workspaces', workspaceId, 'projects'), limit(100)),
      ),
      getDocs(
        isClient
          ? query(collection(db, 'workspaces', workspaceId, 'tasks'), where('clientVisible', '==', true), limit(200))
          : query(collection(db, 'workspaces', workspaceId, 'tasks'), limit(200)),
      ),
      getDocs(
        isClient
          ? query(collection(db, 'workspaces', workspaceId, 'milestones'), where('clientVisible', '==', true), limit(100))
          : query(collection(db, 'workspaces', workspaceId, 'milestones'), limit(100)),
      ),
      getDocs(
        isClient
          ? query(collection(db, 'workspaces', workspaceId, 'documents'), where('clientVisible', '==', true), limit(100))
          : query(collection(db, 'workspaces', workspaceId, 'documents'), limit(100)),
      ),
      isClient
        ? Promise.resolve(null)
        : getDocs(query(collection(db, 'workspaces', workspaceId, 'activities'), orderBy('createdAt', 'desc'), limit(40))),
      isClient
        ? Promise.resolve(null)
        : getDocs(query(collection(db, 'workspaces', workspaceId, 'templates'), limit(50))),
    ]);

    return {
      members: membersSnap.docs.map((d) => d.data() as WorkspaceMember),
      projects: projectsSnap.docs.map((d) => d.data() as Project),
      tasks: (tasksSnap.docs.map((d) => d.data() as Task)).sort((a, b) => a.order - b.order),
      milestones: (milestonesSnap.docs.map((d) => d.data() as Milestone)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
      documents: docsSnap.docs.map((d) => d.data() as WorkspaceDocument),
      activities: actSnap ? actSnap.docs.map((d) => d.data() as ActivityEvent) : [],
      templates: tplSnap ? tplSnap.docs.map((d) => d.data() as ProjectTemplate) : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}`);
  }
}

// ------------------------------------------------------------------
// Real-time Listeners (Messages & Notifications only)
// ------------------------------------------------------------------
export function subscribeMessages(
  workspaceId: string,
  role: WorkspaceRole,
  onData: (messages: Message[]) => void,
): Unsubscribe {
  const path = `workspaces/${workspaceId}/messages`;
  const isClient = role === 'client';
  const q = isClient
    ? query(collection(db, 'workspaces', workspaceId, 'messages'), where('channel', '==', 'client'), orderBy('createdAt', 'asc'), limit(100))
    : query(collection(db, 'workspaces', workspaceId, 'messages'), orderBy('createdAt', 'asc'), limit(100));

  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Message));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

export function subscribeNotifications(
  workspaceId: string,
  uid: string,
  onData: (items: NotificationItem[]) => void,
): Unsubscribe {
  const path = `workspaces/${workspaceId}/notifications`;
  const q = query(
    collection(db, 'workspaces', workspaceId, 'notifications'),
    where('recipientId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as NotificationItem));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    },
  );
}

// ------------------------------------------------------------------
// Activity Helper
// ------------------------------------------------------------------
export async function logActivity(
  workspaceId: string,
  actor: { uid: string; name: string },
  action: string,
  targetType: ActivityTargetType,
  targetTitle: string,
  projectId?: string,
): Promise<ActivityEvent | null> {
  const id = makeId('act');
  const path = `workspaces/${workspaceId}/activities/${id}`;
  try {
    const payload = {
      id,
      workspaceId,
      projectId: trimStr(projectId, 128),
      actorId: actor.uid,
      actorName: trimStr(actor.name, FIELD_LIMITS.displayName) || 'Member',
      action: trimStr(action, 160),
      targetType,
      targetTitle: trimStr(targetTitle, 160) || 'Item',
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'workspaces', workspaceId, 'activities', id), payload);
    return { ...payload, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ------------------------------------------------------------------
// Projects CRUD
// ------------------------------------------------------------------
export async function createProject(
  workspaceId: string,
  userId: string,
  input: {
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
  },
): Promise<Project> {
  const id = makeId('proj');
  const path = `workspaces/${workspaceId}/projects/${id}`;
  const data = {
    id,
    workspaceId,
    ownerId: userId,
    name: trimStr(input.name, FIELD_LIMITS.projectName),
    code: sanitizeCode(input.code),
    description: trimStr(input.description, FIELD_LIMITS.projectDescription),
    status: input.status,
    priority: input.priority,
    color: trimStr(input.color || '#4338ca', 20),
    startDate: input.startDate || isoDate(new Date()),
    dueDate: input.dueDate || isoDate(addDays(new Date(), 30)),
    clientVisible: Boolean(input.clientVisible),
    clientName: trimStr(input.clientName || 'Internal', 100),
    progress: input.status === 'completed' ? 100 : 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'projects', id), data);
    return { ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProject(
  workspaceId: string,
  projectId: string,
  updates: Partial<Pick<Project, 'name' | 'code' | 'description' | 'status' | 'priority' | 'color' | 'startDate' | 'dueDate' | 'clientVisible' | 'clientName' | 'progress'>>,
  isAdmin: boolean,
): Promise<void> {
  const path = `workspaces/${workspaceId}/projects/${projectId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = trimStr(updates.name, FIELD_LIMITS.projectName);
  if (isAdmin && updates.code !== undefined) payload.code = sanitizeCode(updates.code);
  if (updates.description !== undefined) payload.description = trimStr(updates.description, FIELD_LIMITS.projectDescription);
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.color !== undefined) payload.color = trimStr(updates.color, 20);
  if (updates.startDate !== undefined) payload.startDate = updates.startDate;
  if (updates.dueDate !== undefined) payload.dueDate = updates.dueDate;
  if (updates.clientVisible !== undefined) payload.clientVisible = Boolean(updates.clientVisible);
  if (updates.clientName !== undefined) payload.clientName = trimStr(updates.clientName, 100);
  if (updates.progress !== undefined) payload.progress = clamp(Math.round(updates.progress), 0, 100);
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'projects', projectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProject(workspaceId: string, projectId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Tasks CRUD
// ------------------------------------------------------------------
export async function createTask(
  workspaceId: string,
  userId: string,
  input: {
    projectId: string;
    assigneeId?: string;
    assigneeName?: string;
    title: string;
    description?: string;
    status: TaskStatus;
    priority: Priority;
    startDate: string;
    dueDate: string;
    estimatedHours: number;
    loggedHours?: number;
    tags?: string[];
    order?: number;
    clientVisible?: boolean;
  },
): Promise<Task> {
  const id = makeId('tsk');
  const path = `workspaces/${workspaceId}/tasks/${id}`;
  const data = {
    id,
    workspaceId,
    projectId: input.projectId,
    creatorId: userId,
    assigneeId: trimStr(input.assigneeId, 128),
    assigneeName: trimStr(input.assigneeName, 100),
    title: trimStr(input.title, FIELD_LIMITS.taskTitle),
    description: trimStr(input.description, FIELD_LIMITS.taskDescription),
    status: input.status,
    priority: input.priority,
    startDate: input.startDate || isoDate(new Date()),
    dueDate: input.dueDate || isoDate(addDays(new Date(), 7)),
    estimatedHours: clamp(Number(input.estimatedHours) || 0, 0, 500),
    loggedHours: clamp(Number(input.loggedHours) || 0, 0, 500),
    tags: cleanTags(input.tags ?? []),
    order: Number.isFinite(input.order) ? (input.order as number) : Date.now(),
    clientVisible: Boolean(input.clientVisible ?? false),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'tasks', id), data);
    return { ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTask(
  workspaceId: string,
  taskId: string,
  updates: Partial<Pick<Task, 'projectId' | 'assigneeId' | 'assigneeName' | 'title' | 'description' | 'status' | 'priority' | 'startDate' | 'dueDate' | 'estimatedHours' | 'loggedHours' | 'tags' | 'order' | 'clientVisible'>>,
): Promise<void> {
  const path = `workspaces/${workspaceId}/tasks/${taskId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.projectId !== undefined) payload.projectId = updates.projectId;
  if (updates.assigneeId !== undefined) payload.assigneeId = trimStr(updates.assigneeId, 128);
  if (updates.assigneeName !== undefined) payload.assigneeName = trimStr(updates.assigneeName, 100);
  if (updates.title !== undefined) payload.title = trimStr(updates.title, FIELD_LIMITS.taskTitle);
  if (updates.description !== undefined) payload.description = trimStr(updates.description, FIELD_LIMITS.taskDescription);
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.priority !== undefined) payload.priority = updates.priority;
  if (updates.startDate !== undefined) payload.startDate = updates.startDate;
  if (updates.dueDate !== undefined) payload.dueDate = updates.dueDate;
  if (updates.estimatedHours !== undefined) payload.estimatedHours = clamp(Number(updates.estimatedHours) || 0, 0, 500);
  if (updates.loggedHours !== undefined) payload.loggedHours = clamp(Number(updates.loggedHours) || 0, 0, 500);
  if (updates.tags !== undefined) payload.tags = cleanTags(updates.tags);
  if (updates.order !== undefined) payload.order = updates.order;
  if (updates.clientVisible !== undefined) payload.clientVisible = Boolean(updates.clientVisible);

  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'tasks', taskId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTask(workspaceId: string, taskId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Milestones CRUD
// ------------------------------------------------------------------
export async function createMilestone(
  workspaceId: string,
  userId: string,
  input: {
    projectId: string;
    title: string;
    description?: string;
    dueDate: string;
    status: MilestoneStatus;
    clientVisible: boolean;
  },
): Promise<Milestone> {
  const id = makeId('ms');
  const path = `workspaces/${workspaceId}/milestones/${id}`;
  const data = {
    id,
    workspaceId,
    projectId: input.projectId,
    ownerId: userId,
    title: trimStr(input.title, FIELD_LIMITS.milestoneTitle),
    description: trimStr(input.description, FIELD_LIMITS.milestoneDescription),
    dueDate: input.dueDate || isoDate(addDays(new Date(), 14)),
    status: input.status,
    clientVisible: Boolean(input.clientVisible),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'milestones', id), data);
    return { ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMilestone(
  workspaceId: string,
  milestoneId: string,
  updates: Partial<Pick<Milestone, 'title' | 'description' | 'dueDate' | 'status' | 'clientVisible'>>,
): Promise<void> {
  const path = `workspaces/${workspaceId}/milestones/${milestoneId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = trimStr(updates.title, FIELD_LIMITS.milestoneTitle);
  if (updates.description !== undefined) payload.description = trimStr(updates.description, FIELD_LIMITS.milestoneDescription);
  if (updates.dueDate !== undefined) payload.dueDate = updates.dueDate;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.clientVisible !== undefined) payload.clientVisible = Boolean(updates.clientVisible);
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'milestones', milestoneId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMilestone(workspaceId: string, milestoneId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/milestones/${milestoneId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'milestones', milestoneId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Members CRUD
// ------------------------------------------------------------------
export async function createMember(
  workspaceId: string,
  input: {
    displayName: string;
    role: WorkspaceRole;
    department: string;
    weeklyCapacityHours: number;
    avatarUrl?: string;
  },
): Promise<WorkspaceMember> {
  const id = makeId('mem');
  const path = `workspaces/${workspaceId}/members/${id}`;
  const data = {
    id,
    workspaceId,
    userId: '',
    displayName: trimStr(input.displayName, FIELD_LIMITS.displayName),
    role: input.role === 'owner' ? 'admin' : input.role,
    department: trimStr(input.department || 'General', FIELD_LIMITS.department),
    weeklyCapacityHours: clamp(Number(input.weeklyCapacityHours) || 40, 1, 60),
    avatarUrl: trimStr(input.avatarUrl || '', 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'members', id), data);
    return { ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMember(
  workspaceId: string,
  memberId: string,
  updates: Partial<Pick<WorkspaceMember, 'displayName' | 'role' | 'department' | 'weeklyCapacityHours' | 'avatarUrl'>>,
): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${memberId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.displayName !== undefined) payload.displayName = trimStr(updates.displayName, FIELD_LIMITS.displayName);
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.department !== undefined) payload.department = trimStr(updates.department, FIELD_LIMITS.department);
  if (updates.weeklyCapacityHours !== undefined) payload.weeklyCapacityHours = clamp(Number(updates.weeklyCapacityHours) || 40, 1, 60);
  if (updates.avatarUrl !== undefined) payload.avatarUrl = trimStr(updates.avatarUrl, 500);
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'members', memberId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMember(workspaceId: string, memberId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/members/${memberId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Documents CRUD
// ------------------------------------------------------------------
export async function createDocument(
  workspaceId: string,
  actor: { uid: string; name: string },
  input: {
    projectId?: string;
    title: string;
    category: DocumentCategory;
    content: string;
    externalUrl?: string;
    clientVisible: boolean;
  },
): Promise<WorkspaceDocument> {
  const id = makeId('doc');
  const path = `workspaces/${workspaceId}/documents/${id}`;
  const data = {
    id,
    workspaceId,
    projectId: trimStr(input.projectId, 128),
    authorId: actor.uid,
    authorName: trimStr(actor.name, FIELD_LIMITS.displayName),
    title: trimStr(input.title, FIELD_LIMITS.docTitle),
    category: input.category,
    content: trimStr(input.content, FIELD_LIMITS.docContent),
    externalUrl: trimStr(input.externalUrl, FIELD_LIMITS.externalUrl),
    clientVisible: Boolean(input.clientVisible),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'documents', id), data);
    return { ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDocument(
  workspaceId: string,
  docId: string,
  updates: Partial<Pick<WorkspaceDocument, 'projectId' | 'title' | 'category' | 'content' | 'externalUrl' | 'clientVisible'>>,
): Promise<void> {
  const path = `workspaces/${workspaceId}/documents/${docId}`;
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.projectId !== undefined) payload.projectId = trimStr(updates.projectId, 128);
  if (updates.title !== undefined) payload.title = trimStr(updates.title, FIELD_LIMITS.docTitle);
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.content !== undefined) payload.content = trimStr(updates.content, FIELD_LIMITS.docContent);
  if (updates.externalUrl !== undefined) payload.externalUrl = trimStr(updates.externalUrl, FIELD_LIMITS.externalUrl);
  if (updates.clientVisible !== undefined) payload.clientVisible = Boolean(updates.clientVisible);
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'documents', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDocument(workspaceId: string, docId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/documents/${docId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'documents', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Messages CRUD
// ------------------------------------------------------------------
export async function sendMessage(
  workspaceId: string,
  actor: { uid: string; name: string; role: WorkspaceRole },
  input: { channel: MessageChannel; body: string; projectId?: string },
): Promise<void> {
  const id = makeId('msg');
  const path = `workspaces/${workspaceId}/messages/${id}`;
  const data = {
    id,
    workspaceId,
    projectId: trimStr(input.projectId, 128),
    authorId: actor.uid,
    authorName: trimStr(actor.name, FIELD_LIMITS.displayName),
    authorRole: actor.role,
    channel: input.channel,
    body: trimStr(input.body, FIELD_LIMITS.messageBody),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'messages', id), data);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMessage(workspaceId: string, messageId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/messages/${messageId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'messages', messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Notifications CRUD
// ------------------------------------------------------------------
export async function markNotificationRead(workspaceId: string, notificationId: string, read: boolean): Promise<void> {
  const path = `workspaces/${workspaceId}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'notifications', notificationId), { read });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createNotification(
  workspaceId: string,
  recipientId: string,
  title: string,
  body: string,
  type: NotificationType,
): Promise<void> {
  const id = makeId('ntf');
  const path = `workspaces/${workspaceId}/notifications/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'notifications', id), {
      id,
      workspaceId,
      recipientId,
      title: trimStr(title, 140),
      body: trimStr(body, 500),
      type,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ------------------------------------------------------------------
// Templates CRUD & Atomic Launch
// ------------------------------------------------------------------
export async function createTemplate(
  workspaceId: string,
  userId: string,
  input: {
    name: string;
    category: TemplateCategory;
    description?: string;
    defaultTasks: string[];
    defaultMilestones: string[];
    estimatedWeeks: number;
  },
): Promise<ProjectTemplate> {
  const id = makeId('tpl');
  const path = `workspaces/${workspaceId}/templates/${id}`;
  const defaultTasks = input.defaultTasks.map((t) => t.trim().slice(0, 140)).filter(Boolean).slice(0, FIELD_LIMITS.maxTemplateTasks);
  const defaultMilestones = input.defaultMilestones.map((m) => m.trim().slice(0, 140)).filter(Boolean).slice(0, FIELD_LIMITS.maxTemplateMilestones);
  const data = {
    id,
    workspaceId,
    creatorId: userId,
    name: trimStr(input.name, FIELD_LIMITS.templateName),
    category: input.category,
    description: trimStr(input.description, FIELD_LIMITS.templateDescription),
    defaultTasks,
    defaultMilestones,
    estimatedWeeks: clamp(Math.round(input.estimatedWeeks) || 4, 1, 104),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'templates', id), data);
    return { ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTemplate(workspaceId: string, templateId: string): Promise<void> {
  const path = `workspaces/${workspaceId}/templates/${templateId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'templates', templateId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function launchProjectFromTemplate(
  workspaceId: string,
  userId: string,
  actorName: string,
  template: ProjectTemplate,
  input: { projectName: string; code: string; startDate: string; clientName?: string; clientVisible: boolean },
): Promise<{ project: Project; tasks: Task[]; milestones: Milestone[] }> {
  const projectId = makeId('proj');
  const start = input.startDate ? new Date(`${input.startDate}T00:00:00`) : new Date();
  const totalDays = Math.max(7, template.estimatedWeeks * 7);
  const end = addDays(start, totalDays);

  const projectData = {
    id: projectId,
    workspaceId,
    ownerId: userId,
    name: trimStr(input.projectName, FIELD_LIMITS.projectName),
    code: sanitizeCode(input.code),
    description: trimStr(template.description, FIELD_LIMITS.projectDescription),
    status: 'planning' as ProjectStatus,
    priority: 'medium' as Priority,
    color: '#4338ca',
    startDate: isoDate(start),
    dueDate: isoDate(end),
    clientVisible: Boolean(input.clientVisible),
    clientName: trimStr(input.clientName || 'Internal', 100),
    progress: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const createdTasks: Task[] = [];
  const createdMilestones: Milestone[] = [];
  const path = `workspaces/${workspaceId}/projects/${projectId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', workspaceId, 'projects', projectId), projectData);

    template.defaultTasks.forEach((taskTitle, index) => {
      const taskId = makeId('tsk');
      const offsetStart = Math.floor((index / Math.max(1, template.defaultTasks.length)) * totalDays * 0.75);
      const taskPayload = {
        id: taskId,
        workspaceId,
        projectId,
        creatorId: userId,
        assigneeId: '',
        assigneeName: '',
        title: trimStr(taskTitle, FIELD_LIMITS.taskTitle),
        description: `Generated from template: ${template.name}`,
        status: index === 0 ? ('todo' as TaskStatus) : ('backlog' as TaskStatus),
        priority: 'medium' as Priority,
        startDate: isoDate(addDays(start, offsetStart)),
        dueDate: isoDate(addDays(start, Math.min(totalDays, offsetStart + 5))),
        estimatedHours: 8,
        loggedHours: 0,
        tags: ['Template'],
        order: index,
        clientVisible: Boolean(input.clientVisible),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'workspaces', workspaceId, 'tasks', taskId), taskPayload);
      createdTasks.push({ ...taskPayload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    });

    template.defaultMilestones.forEach((msTitle, index) => {
      const msId = makeId('ms');
      const offset = Math.round(((index + 1) / Math.max(1, template.defaultMilestones.length)) * totalDays);
      const msPayload = {
        id: msId,
        workspaceId,
        projectId,
        ownerId: userId,
        title: trimStr(msTitle, FIELD_LIMITS.milestoneTitle),
        description: `Template milestone (${template.name})`,
        dueDate: isoDate(addDays(start, offset)),
        status: 'upcoming' as MilestoneStatus,
        clientVisible: Boolean(input.clientVisible),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'workspaces', workspaceId, 'milestones', msId), msPayload);
      createdMilestones.push({ ...msPayload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    });

    const actId = makeId('act');
    batch.set(doc(db, 'workspaces', workspaceId, 'activities', actId), {
      id: actId,
      workspaceId,
      projectId,
      actorId: userId,
      actorName: trimStr(actorName, FIELD_LIMITS.displayName),
      action: `launched project from template "${template.name}"`,
      targetType: 'project',
      targetTitle: projectData.name,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      project: { ...projectData, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      tasks: createdTasks,
      milestones: createdMilestones,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
