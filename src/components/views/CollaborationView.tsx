import { useMemo, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { formatTimestamp } from '../../lib/firestoreService';
import {
  CHANNEL_META,
  ROLE_LABELS,
  type Message,
  type MessageChannel,
  type Project,
  type WorkspaceMember,
  type WorkspaceRole,
} from '../../types/worksphere';
import { Avatar } from '../ui/Avatar';

interface CollaborationViewProps {
  currentUserId: string;
  role: WorkspaceRole;
  messages: Message[];
  projects: Project[];
  members: WorkspaceMember[];
  onSendMessage: (input: { channel: MessageChannel; body: string; projectId?: string }) => Promise<void>;
  onDeleteMessage: (messageId: string) => Promise<void>;
}

const ALL_CHANNELS: MessageChannel[] = ['general', 'client', 'engineering', 'design'];

export function CollaborationView({
  currentUserId,
  role,
  messages,
  projects,
  members,
  onSendMessage,
  onDeleteMessage,
}: CollaborationViewProps) {
  const allowedChannels = role === 'client' ? (['client'] as MessageChannel[]) : ALL_CHANNELS;
  const [activeChannel, setActiveChannel] = useState<MessageChannel>(allowedChannels[0]);
  const [projectId, setProjectId] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const channelMessages = useMemo(
    () => messages.filter((m) => m.channel === activeChannel),
    [messages, activeChannel],
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      await onSendMessage({ channel: activeChannel, body: draft.trim(), projectId: projectId || undefined });
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch min-h-[580px]">
      {/* Channels sidebar */}
      <aside className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
        <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2 pb-2">
          Channels
        </h2>
        {allowedChannels.map((ch) => {
          const count = messages.filter((m) => m.channel === ch).length;
          const active = activeChannel === ch;
          return (
            <button
              key={ch}
              type="button"
              onClick={() => setActiveChannel(ch)}
              className={`w-full px-3 py-2.5 rounded-lg text-left transition-colors ${
                active
                  ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between text-sm font-medium">
                <span>{CHANNEL_META[ch].label}</span>
                <span className="text-xs font-mono tabular-nums text-slate-400">{count}</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                {CHANNEL_META[ch].description}
              </p>
            </button>
          );
        })}
      </aside>

      {/* Live message feed */}
      <section className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
        <header className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {CHANNEL_META[activeChannel].label}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {CHANNEL_META[activeChannel].description}
            </p>
          </div>
          {activeChannel === 'client' && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              Shared with external clients
            </span>
          )}
        </header>

        <div className="flex-1 p-6 space-y-5 overflow-y-auto ws-scroll max-h-[440px]">
          {channelMessages.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              No messages in {CHANNEL_META[activeChannel].label} yet. Start the conversation below.
            </div>
          ) : (
            channelMessages.map((msg) => {
              const member = members.find((m) => m.displayName === msg.authorName || m.userId === msg.authorId);
              const project = projects.find((p) => p.id === msg.projectId);
              const canDelete = role === 'owner' || role === 'admin' || msg.authorId === currentUserId;
              return (
                <div key={msg.id} className="group flex items-start gap-3.5">
                  <Avatar name={msg.authorName} src={member?.avatarUrl} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {msg.authorName}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {ROLE_LABELS[msg.authorRole]}
                        </span>
                        {project && (
                          <>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-mono text-indigo-700 dark:text-indigo-400">{project.code}</span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {formatTimestamp(msg.createdAt)}
                        </span>
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void onDeleteMessage(msg.id)}
                          aria-label="Delete message"
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-opacity"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap break-words">
                      {msg.body}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={(e) => void handleSend(e)} className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-2">
            <select
              aria-label="Tag project context"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
            >
              <option value="">No project tag</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2.5">
            <textarea
              rows={2}
              maxLength={2000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend(e);
                }
              }}
              placeholder={`Message ${CHANNEL_META[activeChannel].label}...`}
              className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 resize-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sending}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
