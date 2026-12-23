import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Flag, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  fetchThreadMessages,
  reportThreadMessageAction,
  sendThreadMessageAction,
} from '../../lib/platformRepository';
import type { ThreadMessage } from '../../types/platform';
import { Button } from '../Button';

interface MessageThreadProps {
  assignmentId: string;
  senderRole: ThreadMessage['senderRole'];
  senderLabel: string;
}

export function MessageThread({ assignmentId, senderRole, senderLabel }: MessageThreadProps) {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportedId, setReportedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchThreadMessages(assignmentId).then((list) => {
      if (active) setMessages(list);
    });
    return () => {
      active = false;
    };
  }, [assignmentId]);

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    setSending(true);
    setError(null);
    try {
      const created = await sendThreadMessageAction({
        assignmentId,
        senderRole,
        senderLabel,
        body: clean,
      });
      setMessages((prev) => [...prev, created]);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('messaging.sendError'));
    } finally {
      setSending(false);
    }
  }

  async function handleReport(messageId: string) {
    try {
      await reportThreadMessageAction({
        messageId,
        reason: 'Flagged by participant for coordinator review',
      });
      setReportedId(messageId);
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reported: true } : m)),
      );
    } catch {
      setError(t('messaging.reportError'));
    }
  }

  return (
    <section className="rounded-lg border border-hairline bg-white">
      <div className="border-b border-hairline bg-ivory px-4 py-3">
        <h3 className="font-serif text-base font-semibold text-brand">
          {t('messaging.title')}
        </h3>
        <p className="mt-0.5 text-xs text-ink-muted">{t('messaging.privacyNotice')}</p>
      </div>

      <div className="max-h-72 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-muted">{t('messaging.empty')}</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-lg border border-hairline bg-ivory p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-brand">
                  {msg.senderLabel} · {msg.senderRole}
                </span>
                <button
                  type="button"
                  onClick={() => void handleReport(msg.id)}
                  disabled={msg.reported}
                  className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-white px-2 py-1 text-[11px] font-medium text-ink-muted hover:border-danger hover:text-danger disabled:opacity-60 cursor-pointer"
                >
                  <Flag className="h-3 w-3" aria-hidden="true" />
                  <span>{msg.reported ? t('messaging.reported') : t('messaging.report')}</span>
                </button>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">{msg.body}</p>
              {msg.flaggedReasons.length > 0 && (
                <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-warning bg-white px-2.5 py-1 text-[11px] font-medium text-warning">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('messaging.moderationFlag')}</span>
                </p>
              )}
              {reportedId === msg.id && (
                <p className="mt-1 text-[11px] text-success">{t('messaging.reportConfirmed')}</p>
              )}
            </div>
          ))
        )}
      </div>

      <form onSubmit={(e) => void handleSend(e)} className="border-t border-hairline p-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
            placeholder={t('messaging.placeholder')}
            aria-label={t('messaging.placeholder')}
            className="min-w-0 flex-1 rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
          />
          <Button type="submit" variant="brand" size="sm" disabled={sending || !draft.trim()}>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('messaging.send')}</span>
          </Button>
        </div>
        {error && <p className="mt-2 text-xs text-danger">{error}</p>}
      </form>
    </section>
  );
}
