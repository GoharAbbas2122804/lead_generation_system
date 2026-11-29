'use client';

import { useEffect, useState } from 'react';
import { Key, Loader2, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import type { EmailListRecord } from '@/lib/store';

export interface EmailSettingsPanelProps {
  lists: EmailListRecord[];
  gmailConnected: boolean;
  gmailEmail: string;
  gmailModalOpen: boolean;
  onGmailModalOpenChange: (open: boolean) => void;
  onRefresh: () => void | Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error') => void;
  onListCreated?: (listId: string) => void;
  onListDeleted?: (listId: string) => void;
}

const FOCUS_RING_CLASS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--signal-emerald)]';

export function EmailSettingsPanel({
  lists,
  gmailConnected,
  gmailEmail,
  gmailModalOpen,
  onGmailModalOpenChange,
  onRefresh,
  onNotify,
  onListCreated,
  onListDeleted,
}: EmailSettingsPanelProps) {
  const [inboxForm, setInboxForm] = useState({
    email: '',
    appPassword: '',
    displayName: '',
    dailyQuota: 30,
    provider: 'gmail',
  });
  const [inboxTesting, setInboxTesting] = useState(false);
  const [inboxStatusMsg, setInboxStatusMsg] = useState('');

  const [gmailForm, setGmailForm] = useState({ email: '', appPassword: '' });
  const [gmailTesting, setGmailTesting] = useState(false);
  const [gmailStatusMsg, setGmailStatusMsg] = useState('');

  const [newListModalOpen, setNewListModalOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');

  useEffect(() => {
    if (!gmailModalOpen && !newListModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onGmailModalOpenChange(false);
        setNewListModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gmailModalOpen, newListModalOpen, onGmailModalOpenChange]);

  const handleAddInbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inboxForm.email || !inboxForm.appPassword) {
      onNotify('Email and App Password are required.', 'error');
      return;
    }

    setInboxTesting(true);
    setInboxStatusMsg('');
    try {
      const res = await fetch('/api/email-engine/inboxes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inboxForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to verify and add inbox.');

      onNotify(`Inbox "${inboxForm.email}" verified and added to pool.`);
      setInboxForm({ email: '', appPassword: '', displayName: '', dailyQuota: 30, provider: 'gmail' });
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP verification error';
      setInboxStatusMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setInboxTesting(false);
    }
  };

  const handleConnectGmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailForm.email.includes('@') || gmailForm.appPassword.length < 8) {
      onNotify('Provide a valid Gmail address and App Password.', 'error');
      return;
    }
    setGmailTesting(true);
    setGmailStatusMsg('Verifying credentials via Google SMTP...');
    try {
      const res = await fetch('/api/email-engine/gmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gmailForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to verify Gmail connection');
      }
      onGmailModalOpenChange(false);
      setGmailForm({ email: '', appPassword: '' });
      setGmailStatusMsg('');
      onNotify('Gmail account connected.');
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP connection error';
      setGmailStatusMsg(msg);
      onNotify(msg, 'error');
    } finally {
      setGmailTesting(false);
    }
  };

  const handleDisconnectGmail = async () => {
    if (!confirm('Disconnect legacy Gmail account?')) return;
    try {
      const res = await fetch('/api/email-engine/gmail', { method: 'DELETE' });
      if (res.ok) {
        onNotify('Gmail account disconnected.');
        await onRefresh();
      }
    } catch {
      onNotify('Failed to disconnect Gmail', 'error');
    }
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    try {
      const res = await fetch('/api/email-engine/lists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newListName.trim(), description: newListDesc.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create list');
      onNotify(`Lead list "${newListName}" created.`);
      setNewListName('');
      setNewListDesc('');
      setNewListModalOpen(false);
      await onRefresh();
      if (data.list?.id && onListCreated) onListCreated(data.list.id);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error creating list', 'error');
    }
  };

  const handleDeleteList = async (id: string, name: string) => {
    if (!confirm(`Delete list "${name}"? Leads remain in CRM.`)) return;
    try {
      const res = await fetch(`/api/email-engine/lists/${id}`, { method: 'DELETE' });
      if (res.ok) {
        onNotify(`List "${name}" deleted.`);
        if (onListDeleted) onListDeleted(id);
        await onRefresh();
      }
    } catch {
      onNotify('Failed to delete list', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      {/* Add Inbox to Pool & Legacy Gmail */}
      <section
        id="connect-inbox-section"
        aria-label="Connect sending inbox"
        className="rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] text-[var(--signal-emerald)]">
              <ShieldCheck size={17} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-[var(--ink-primary)]">
                Connect Sending Inbox
              </h3>
              <p className="text-xs text-[var(--ink-secondary)]">
                Verify credentials via SMTP handshake to add to round-robin rotation.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleAddInbox} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="inbox-email" className="block text-xs text-[var(--ink-secondary)] mb-1">
                Email Address
              </label>
              <input
                id="inbox-email"
                type="email"
                required
                value={inboxForm.email}
                onChange={(e) => setInboxForm({ ...inboxForm, email: e.target.value })}
                placeholder="rep@company.com"
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
              />
            </div>
            <div>
              <label htmlFor="inbox-name" className="block text-xs text-[var(--ink-secondary)] mb-1">
                Display Name
              </label>
              <input
                id="inbox-name"
                type="text"
                value={inboxForm.displayName}
                onChange={(e) => setInboxForm({ ...inboxForm, displayName: e.target.value })}
                placeholder="Sender Name"
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="inbox-pass" className="block text-xs text-[var(--ink-secondary)] mb-1">
                Google App Password
              </label>
              <input
                id="inbox-pass"
                type="password"
                required
                value={inboxForm.appPassword}
                onChange={(e) => setInboxForm({ ...inboxForm, appPassword: e.target.value })}
                placeholder="16-character password"
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs font-mono text-[var(--ink-primary)] placeholder:text-[var(--ink-tertiary)] ${FOCUS_RING_CLASS}`}
              />
            </div>
            <div>
              <label htmlFor="inbox-quota" className="block text-xs text-[var(--ink-secondary)] mb-1">
                Daily Cap
              </label>
              <input
                id="inbox-quota"
                type="number"
                min={5}
                max={200}
                value={inboxForm.dailyQuota}
                onChange={(e) => setInboxForm({ ...inboxForm, dailyQuota: Number(e.target.value) })}
                className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs font-mono text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
              />
            </div>
          </div>

          {inboxStatusMsg && <p className="text-xs text-[var(--signal-amber)]">{inboxStatusMsg}</p>}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="submit"
              disabled={inboxTesting}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--signal-emerald)] px-4 text-xs font-semibold text-[var(--signal-emerald-ink)] hover:opacity-90 disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
            >
              {inboxTesting ? (
                <Loader2 size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <Plus size={13} aria-hidden="true" />
              )}
              <span>{inboxTesting ? 'Verifying...' : 'Verify & Add Inbox'}</span>
            </button>

            <div className="flex items-center gap-2 text-xs">
              {gmailConnected ? (
                <button
                  type="button"
                  onClick={() => void handleDisconnectGmail()}
                  className={`rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 py-1.5 text-[var(--ink-secondary)] hover:text-[var(--signal-crimson)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  Disconnect {gmailEmail}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onGmailModalOpenChange(true)}
                  className={`inline-flex items-center gap-1 rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-3 py-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  <Key size={12} aria-hidden="true" />
                  <span>Legacy Single Gmail</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </section>

      {/* Lead Lists & Segments */}
      <section
        aria-label="Lead lists and segments"
        className="rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-3">
          <div>
            <h3 className="text-sm font-medium text-[var(--ink-primary)]">
              Lead Lists &amp; Segments
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Curate targeted batches for sequence enrollment.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNewListModalOpen(true)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[var(--signal-emerald)] px-3.5 text-xs font-semibold text-[var(--signal-emerald-ink)] hover:opacity-90 cursor-pointer ${FOCUS_RING_CLASS}`}
          >
            <Plus size={13} aria-hidden="true" />
            <span>New List</span>
          </button>
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto">
          {lists.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[var(--surface-hairline)] bg-[var(--surface-void)] p-6 text-center text-xs text-[var(--ink-secondary)]">
              No saved lead lists yet.
            </div>
          ) : (
            lists.map((list) => (
              <div
                key={list.id}
                className="flex items-center justify-between rounded-[14px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] p-3"
              >
                <div className="min-w-0">
                  <h4 className="truncate text-xs font-medium text-[var(--ink-primary)]">
                    {list.name}
                  </h4>
                  <span className="font-mono text-[11px] text-[var(--ink-secondary)]">
                    {list.leadCount} leads
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteList(list.id, list.name)}
                  aria-label={`Delete list ${list.name}`}
                  className={`rounded-full p-1.5 text-[var(--ink-tertiary)] hover:text-[var(--signal-crimson)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* New List Modal */}
      {newListModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setNewListModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-list-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-3">
              <h3 id="new-list-modal-title" className="text-base font-medium text-[var(--ink-primary)]">
                Create Lead Segment
              </h3>
              <button
                type="button"
                onClick={() => setNewListModalOpen(false)}
                aria-label="Close modal"
                className={`text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleCreateList} className="space-y-3">
              <div>
                <label htmlFor="new-list-name" className="block text-xs text-[var(--ink-secondary)] mb-1">
                  List Name
                </label>
                <input
                  id="new-list-name"
                  type="text"
                  required
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="e.g. NYC Dental Clinics"
                  className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
                />
              </div>
              <div>
                <label htmlFor="new-list-desc" className="block text-xs text-[var(--ink-secondary)] mb-1">
                  Description
                </label>
                <input
                  id="new-list-desc"
                  type="text"
                  value={newListDesc}
                  onChange={(e) => setNewListDesc(e.target.value)}
                  placeholder="Short summary"
                  className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewListModalOpen(false)}
                  className={`min-h-[36px] rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 text-xs text-[var(--ink-secondary)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`min-h-[36px] rounded-full bg-[var(--signal-emerald)] px-4 text-xs font-semibold text-[var(--signal-emerald-ink)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  Create List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Legacy Gmail Modal */}
      {gmailModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => onGmailModalOpenChange(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gmail-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[24px] border border-[var(--surface-hairline)] bg-[var(--surface-carbon)] p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--surface-hairline)] pb-3">
              <h3 id="gmail-modal-title" className="text-base font-medium text-[var(--ink-primary)]">
                Connect Legacy Gmail SMTP
              </h3>
              <button
                type="button"
                onClick={() => onGmailModalOpenChange(false)}
                aria-label="Close modal"
                className={`text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer ${FOCUS_RING_CLASS}`}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleConnectGmail} className="space-y-3">
              <div>
                <label htmlFor="gmail-email" className="block text-xs text-[var(--ink-secondary)] mb-1">
                  Gmail Address
                </label>
                <input
                  id="gmail-email"
                  type="email"
                  required
                  value={gmailForm.email}
                  onChange={(e) => setGmailForm({ ...gmailForm, email: e.target.value })}
                  placeholder="you@gmail.com"
                  className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
                />
              </div>
              <div>
                <label htmlFor="gmail-pass" className="block text-xs text-[var(--ink-secondary)] mb-1">
                  Google App Password
                </label>
                <input
                  id="gmail-pass"
                  type="password"
                  required
                  value={gmailForm.appPassword}
                  onChange={(e) => setGmailForm({ ...gmailForm, appPassword: e.target.value })}
                  placeholder="16-character App Password"
                  className={`w-full rounded-[12px] border border-[var(--surface-hairline)] bg-[var(--surface-void)] px-3 py-2 text-xs font-mono text-[var(--ink-primary)] ${FOCUS_RING_CLASS}`}
                />
              </div>
              {gmailStatusMsg && <p className="text-xs text-[var(--signal-amber)]">{gmailStatusMsg}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onGmailModalOpenChange(false)}
                  className={`min-h-[36px] rounded-full border border-[var(--surface-hairline)] bg-[var(--surface-obsidian)] px-4 text-xs text-[var(--ink-secondary)] cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={gmailTesting}
                  className={`min-h-[36px] rounded-full bg-[var(--signal-emerald)] px-4 text-xs font-semibold text-[var(--signal-emerald-ink)] disabled:opacity-50 cursor-pointer ${FOCUS_RING_CLASS}`}
                >
                  {gmailTesting ? 'Connecting...' : 'Connect Gmail'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
