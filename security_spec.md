# WorkSphere Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Multi-Tenant Workspace Gate**: No document in any `/workspaces/{workspaceId}/*` subcollection can be read or written unless the authenticated user (`email_verified == true` for writes) is either the workspace owner or holds an active member document at `/workspaces/{workspaceId}/members/{request.auth.uid}`.
2. **PII Isolation**: User email addresses are stored exclusively inside `/users/{userId}` and can only be read or updated by `request.auth.uid == userId` or a verified bootstrapped admin. Shared `/workspaces/{workspaceId}/members/{memberId}` records contain only display metadata (name, role, department, capacity, avatarUrl).
3. **Atomic Workspace Creation**: Creating `/workspaces/{workspaceId}` requires simultaneous creation of the owner membership record at `/workspaces/{workspaceId}/members/{request.auth.uid}` with `role == 'owner'`.
4. **Immutable Ownership & Parent Keys**: Fields `id`, `workspaceId`, `ownerId`, `creatorId`, `authorId`, `actorId`, `recipientId`, and `createdAt` cannot be modified after creation.
5. **Server Timestamps**: All `createdAt` fields must equal `request.time` on creation, and all `updatedAt` fields must equal `request.time` on creation and update.
6. **Bounded Arrays & Strict String Lengths**: Every string field enforces `.size() <= MAX`. Arrays (`tags`, `defaultTasks`, `defaultMilestones`) enforce both max length and first-element type validation when non-empty.
7. **Tiered RBAC**:
   - `owner` / `admin`: manage workspace settings, member roles, projects, tasks, milestones, documents, templates, messages.
   - `manager`: manage projects, tasks, milestones, documents, templates, messages.
   - `member`: create and update tasks (limited fields if not creator), documents, messages, activities.
   - `client`: read only `clientVisible == true` items and post messages in the `client` channel.
8. **Terminal State Protection**: Archived projects (`status == 'archived'`) reject modifications except by workspace owners/admins or bootstrapped admins.
9. **Immutable Activity Feed**: `/activities/{activityId}` documents are append-only (no client updates or deletes).
10. **Recipient-Scoped Notifications**: Notifications may only be read, listed, or marked read by their `recipientId` (or workspace admin).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get /workspaces/ws-a/projects/proj-1` without membership. -> Expect `PERMISSION_DENIED`.
2. **Owner Spoofing**: User B creates `/workspaces/ws-x` with `ownerId: "user-a"`. -> Expect `PERMISSION_DENIED`.
3. **Orphan Workspace Creation**: User A creates `/workspaces/ws-orphan` without creating `/members/{uid}` in the same batch. -> Expect `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A adds `isVerified: true` or `superAdmin: true` to a `Project` or `Task`. -> Expect `PERMISSION_DENIED`.
5. **ID Poisoning**: User A writes to `/workspaces/ws-a/tasks/${"a".repeat(200)}`. -> Expect `PERMISSION_DENIED`.
6. **Client Escalation**: A member with `role: 'client'` attempts to create a `Project` or update a `WorkspaceMember`'s `role` to `'admin'`. -> Expect `PERMISSION_DENIED`.
7. **PII Leak Attempt**: User B reads `/users/user-a`. -> Expect `PERMISSION_DENIED`.
8. **Unverified Admin Spoof**: Caller claims `email: 'rsairohit2026@gmail.com'` with `email_verified: false`. -> Expect `PERMISSION_DENIED`.
9. **Forged Timestamp**: Client sends `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`. -> Expect `PERMISSION_DENIED`.
10. **Tag Array Flood**: Client writes 25 items into `Task.tags` (exceeds max 8). -> Expect `PERMISSION_DENIED`.
11. **Activity Log Tampering**: User A updates or deletes an entry in `/activities/{activityId}`. -> Expect `PERMISSION_DENIED`.
12. **Cross-Recipient Notification Read**: User B reads or marks read a notification where `recipientId == "user-a"`. -> Expect `PERMISSION_DENIED`.

## 3. Red Team Audit Focus
- Every `allow update` begins with `isSignedIn() && isVerified() && isValidId(...) && isValid[Entity](incoming())`.
- Every `allow list` verifies `resource.data` or parent workspace membership directly in the rule.
- All `affectedKeys().hasOnly(...)` allowlists are strictly exhaustive.
