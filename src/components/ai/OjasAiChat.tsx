import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Check,
  Copy,
  Maximize2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SafeMarkdown, stripFollowUpSection } from './SafeMarkdown';
import {
  getSpeechLocale,
  getSpeechRecognitionConstructor,
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../../utils/speech';

const STORAGE_KEY = 'ojas360_ai_messages';
const MAX_LOCAL_HISTORY = 20;
const MAX_MESSAGE_LENGTH = 1000;

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  followUps?: string[];
  errorCode?: 'generic' | 'network' | 'offline' | 'rate_limit';
}

interface OjasAiChatProps {
  mode: 'widget' | 'page';
  onClose?: () => void;
}

function loadSessionMessages(): ChatMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          m &&
          typeof m.id === 'string' &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string',
      )
      .slice(-MAX_LOCAL_HISTORY);
  } catch {
    return [];
  }
}

function saveSessionMessages(messages: ChatMessage[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (messages.length === 0) {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(messages.slice(-MAX_LOCAL_HISTORY)),
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

function derivePageContext(pathname: string): { pageSlug: string; destinationSlug?: string } {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const destMatch = clean.match(/^\/discover\/([^/]+)$/);
  if (destMatch) {
    return { pageSlug: 'discover-detail', destinationSlug: decodeURIComponent(destMatch[1]) };
  }
  return { pageSlug: clean === '/' ? 'home' : clean.replace(/^\//, '') };
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function OjasAiChat({ mode, onClose }: OjasAiChatProps) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const activeLanguage = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSessionMessages());
  const [inputValue, setInputValue] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [deletedNotice, setDeletedNotice] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const speechInputSupported = useMemo(() => getSpeechRecognitionConstructor() !== null, []);
  const speechOutputSupported = useMemo(() => isSpeechSynthesisSupported(), []);

  const suggestions = useMemo(() => {
    const raw = t('ai.suggestions', { returnObjects: true });
    return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : [];
  }, [t]);

  useEffect(() => {
    saveSessionMessages(messages);
  }, [messages]);

  useEffect(() => {
    let active = true;
    fetch('/api/ojas-ai/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { demo?: boolean } | null) => {
        if (active && data && typeof data.demo === 'boolean') {
          setIsDemo(data.demo);
        }
      })
      .catch(() => {
        // Leave status unchanged if status probe cannot reach server
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (messages.length === 0) {
      el.scrollTop = 0;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const sendMessage = useCallback(
    async (rawText: string, options?: { isRetry?: boolean }) => {
      const trimmed = rawText.trim();
      setDeletedNotice(false);
      setVoiceError(null);

      if (!trimmed) {
        setInputError(t('ai.errorEmpty'));
        return;
      }
      if (trimmed.length > MAX_MESSAGE_LENGTH) {
        setInputError(t('ai.errorTooLong'));
        return;
      }
      setInputError(null);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOffline(true);
        setLastFailedPrompt(trimmed);
        setMessages((prev) => [
          ...prev,
          ...(options?.isRetry
            ? []
            : [{ id: createId(), role: 'user' as const, content: trimmed }]),
          {
            id: createId(),
            role: 'assistant',
            content: '',
            errorCode: 'offline',
          },
        ]);
        return;
      }

      if (isStreaming) return;

      const userMessage: ChatMessage = {
        id: createId(),
        role: 'user',
        content: trimmed,
      };
      const assistantId = createId();

      const priorCleanHistory = messages
        .filter((m) => !m.errorCode && m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      const baseMessages = options?.isRetry
        ? messages.filter((m) => !m.errorCode)
        : [...messages.filter((m) => !m.errorCode), userMessage];

      const requestHistory = options?.isRetry
        ? priorCleanHistory.slice(-MAX_LOCAL_HISTORY)
        : [...priorCleanHistory, { role: 'user' as const, content: trimmed }].slice(
            -MAX_LOCAL_HISTORY,
          );

      setMessages([
        ...baseMessages,
        { id: assistantId, role: 'assistant', content: '' },
      ]);
      if (!options?.isRetry) {
        setInputValue('');
      }
      setLastFailedPrompt(null);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch('/api/ojas-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: requestHistory,
            language: activeLanguage,
            context: derivePageContext(location.pathname),
          }),
          signal: controller.signal,
        });

        if (res.status === 429) {
          setLastFailedPrompt(trimmed);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, errorCode: 'rate_limit' } : m,
            ),
          );
          return;
        }

        if (!res.ok || !res.body) {
          setLastFailedPrompt(trimmed);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, errorCode: 'generic' } : m,
            ),
          );
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const parts = buffer.split('\n\n');
          buffer = parts.pop() ?? '';

          for (const part of parts) {
            const line = part
              .split('\n')
              .find((l) => l.startsWith('data:'));
            if (!line) continue;
            const jsonStr = line.slice(5).trim();
            if (!jsonStr) continue;

            let event: {
              type?: string;
              demo?: boolean;
              text?: string;
              followUps?: string[];
            };
            try {
              event = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            if (event.type === 'meta' && typeof event.demo === 'boolean') {
              setIsDemo(event.demo);
            } else if (event.type === 'delta' && typeof event.text === 'string') {
              const deltaText = event.text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: m.content + deltaText } : m,
                ),
              );
            } else if (event.type === 'done' && Array.isArray(event.followUps)) {
              const nextFollowUps = event.followUps.filter(
                (f): f is string => typeof f === 'string' && f.trim().length > 0,
              );
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, followUps: nextFollowUps } : m,
                ),
              );
            } else if (event.type === 'error') {
              setLastFailedPrompt(trimmed);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, errorCode: m.content.trim() ? undefined : 'generic' }
                    : m,
                ),
              );
            }
          }
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          // User intentionally pressed Stop; keep streamed text so far
          setMessages((prev) =>
            prev.filter((m) => m.id !== assistantId || m.content.trim().length > 0),
          );
          return;
        }
        setLastFailedPrompt(trimmed);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, errorCode: navigator.onLine ? 'network' : 'offline' }
              : m,
          ),
        );
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [activeLanguage, isStreaming, location.pathname, messages, t],
  );

  const handleResetConversation = useCallback((showNotice: boolean) => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
    setSpeakingId(null);
    setIsStreaming(false);
    setMessages([]);
    setLastFailedPrompt(null);
    setInputError(null);
    setVoiceError(null);
    saveSessionMessages([]);
    if (showNotice) {
      setDeletedNotice(true);
    }
    textareaRef.current?.focus();
  }, []);

  const handleCopy = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  }, []);

  const handleToggleSpeak = useCallback(
    (id: string, text: string) => {
      if (speakingId === id) {
        stopSpeaking();
        setSpeakingId(null);
        return;
      }
      const started = speakText(text, activeLanguage, () => {
        setSpeakingId((current) => (current === id ? null : current));
      });
      if (started) {
        setSpeakingId(id);
      }
    },
    [activeLanguage, speakingId],
  );

  const handleToggleVoiceInput = useCallback(() => {
    setVoiceError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) return;
    try {
      const recognition = new RecognitionCtor();
      recognition.lang = getSpeechLocale(activeLanguage);
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInputValue((prev) => (prev ? `${prev} ${transcript}` : transcript).slice(0, MAX_MESSAGE_LENGTH));
        }
      };
      recognition.onerror = () => {
        setVoiceError(t('ai.voiceError'));
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setVoiceError(t('ai.voiceError'));
      setIsListening(false);
    }
  }, [activeLanguage, isListening, t]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(inputValue);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(inputValue);
    }
  };

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  }, [messages]);

  const renderErrorText = (code: NonNullable<ChatMessage['errorCode']>): string => {
    if (code === 'rate_limit') return t('ai.errorRateLimit');
    if (code === 'offline') return t('ai.errorOffline');
    if (code === 'network') return t('ai.errorNetwork');
    return t('ai.errorGeneric');
  };

  return (
    <div
      className={`flex flex-col overflow-hidden bg-white ${
        mode === 'page'
          ? 'min-h-[490px] max-h-[calc(100dvh-18rem)] rounded-2xl border border-hairline shadow-sm'
          : 'h-full rounded-2xl border border-hairline shadow-2xl'
      }`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-hairline bg-brand-deep px-4 py-3 text-white sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-gold-light"
          >
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate font-serif text-base font-medium leading-tight text-white">
              {t('ai.panelTitle')}
            </p>
            {isDemo && (
              <p className="mt-0.5 truncate text-[11px] font-medium tracking-wide text-gold-light">
                {t('ai.demoBadge')}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {messages.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => handleResetConversation(false)}
                title={t('ai.newConversation')}
                aria-label={t('ai.newConversation')}
                className="rounded-lg p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => handleResetConversation(true)}
                title={t('ai.deleteConversation')}
                aria-label={t('ai.deleteConversation')}
                className="rounded-lg p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
          {mode === 'widget' && (
            <Link
              to="/ai"
              onClick={onClose}
              title={t('ai.openFullPage')}
              aria-label={t('ai.openFullPage')}
              className="rounded-lg p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </Link>
          )}
          {mode === 'widget' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('ai.closeWidget')}
              className="rounded-lg p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Demo mode banner */}
      {isDemo && (
        <div
          role="status"
          className="border-b border-gold/40 bg-ivory-warm px-4 py-2 text-xs font-medium text-brand-deep sm:px-5"
        >
          {t('ai.demoBanner')}
        </div>
      )}

      {/* Offline notice */}
      {isOffline && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-saffron/30 bg-saffron/10 px-4 py-2 text-xs font-medium text-ink sm:px-5"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-saffron" />
          <span>{t('ai.errorOffline')}</span>
        </div>
      )}

      {/* Messages area */}
      <div
        ref={scrollContainerRef}
        className={`flex-1 space-y-4 overflow-y-auto bg-ivory/60 px-4 py-5 sm:px-6 ${
          mode === 'page' ? 'min-h-[280px]' : 'min-h-0'
        }`}
        aria-live="polite"
        aria-relevant="additions text"
      >
        {deletedNotice && messages.length === 0 && (
          <div
            role="status"
            className="rounded-lg border border-hairline bg-white px-4 py-2.5 text-center text-xs text-ink-muted"
          >
            {t('ai.deletedNotice')}
          </div>
        )}

        {messages.length === 0 ? (
          <div className="mx-auto flex max-w-xl flex-col items-center py-6 text-center">
            <span
              aria-hidden="true"
              className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand-deep"
            >
              <Sparkles className="h-6 w-6" />
            </span>
            <h2 className="font-serif text-xl font-medium text-brand-deep">
              {t('ai.welcomeTitle')}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
              {t('ai.welcomeBody')}
            </p>

            {suggestions.length > 0 && (
              <div className="mt-6 w-full">
                <p className="mb-2.5 text-[11px] font-medium tracking-[0.14em] uppercase text-ink-subtle">
                  {t('ai.suggestionsTitle')}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={isStreaming}
                      onClick={() => void sendMessage(suggestion)}
                      className="rounded-xl border border-hairline bg-white px-3.5 py-2.5 text-left text-xs leading-snug text-ink transition-colors hover:border-gold hover:bg-ivory-warm disabled:opacity-50 sm:text-[13px]"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          messages.map((message) => {
            if (message.role === 'user') {
              return (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-deep px-4 py-3 text-sm leading-relaxed text-white shadow-xs">
                    <span className="sr-only">{t('ai.youLabel')}: </span>
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                  </div>
                </div>
              );
            }

            const { cleanText, followUps: parsedFollowUps } = stripFollowUpSection(
              message.content,
            );
            const activeFollowUps =
              message.followUps && message.followUps.length > 0
                ? message.followUps
                : parsedFollowUps;
            const showTyping = isStreaming && message.id === lastAssistantId && !cleanText;
            const showFollowUps =
              !isStreaming &&
              !message.errorCode &&
              message.id === lastAssistantId &&
              activeFollowUps.length > 0;

            return (
              <div key={message.id} className="flex flex-col items-start gap-2">
                <div className="w-full max-w-[92%] rounded-2xl rounded-bl-sm border border-hairline bg-white px-4 py-3 shadow-xs">
                  <span className="sr-only">{t('ai.assistantLabel')}: </span>

                  {message.errorCode ? (
                    <div className="flex flex-col gap-2.5 text-sm text-ink">
                      <div className="flex items-start gap-2 text-saffron-hover">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>{renderErrorText(message.errorCode)}</p>
                      </div>
                      {lastFailedPrompt && (
                        <div>
                          <button
                            type="button"
                            onClick={() => void sendMessage(lastFailedPrompt, { isRetry: true })}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-ivory px-3 py-1.5 text-xs font-medium text-brand-deep transition-colors hover:border-gold hover:bg-ivory-warm"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{t('ai.retry')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : showTyping ? (
                    <div className="flex items-center gap-2 py-1 text-xs text-ink-muted">
                      <span className="flex gap-1" aria-hidden="true">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold [animation-delay:-0.2s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold [animation-delay:-0.1s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-gold" />
                      </span>
                      <span>{t('ai.typing')}</span>
                    </div>
                  ) : (
                    <>
                      <SafeMarkdown content={cleanText} />
                      {cleanText && (
                        <div className="mt-3 flex items-center gap-1 border-t border-hairline/70 pt-2">
                          <button
                            type="button"
                            onClick={() => void handleCopy(message.id, cleanText)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-ivory-warm hover:text-brand-deep"
                          >
                            {copiedId === message.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-brand" />
                                <span>{t('ai.copied')}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>{t('ai.copyMessage')}</span>
                              </>
                            )}
                          </button>
                          {speechOutputSupported && (
                            <button
                              type="button"
                              onClick={() => handleToggleSpeak(message.id, cleanText)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-ivory-warm hover:text-brand-deep"
                            >
                              {speakingId === message.id ? (
                                <>
                                  <VolumeX className="h-3.5 w-3.5 text-saffron" />
                                  <span>{t('ai.stopReading')}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-3.5 w-3.5" />
                                  <span>{t('ai.readAloud')}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {showFollowUps && (
                  <div className="w-full max-w-[92%] space-y-1.5">
                    <p className="text-[11px] font-medium tracking-[0.08em] uppercase text-ink-subtle">
                      {t('ai.followUpsTitle')}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeFollowUps.map((followUp) => (
                        <button
                          key={followUp}
                          type="button"
                          onClick={() => void sendMessage(followUp)}
                          className="rounded-xl border border-gold/50 bg-white px-3 py-1.5 text-left text-xs text-brand-deep transition-colors hover:bg-ivory-warm"
                        >
                          {followUp}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-hairline bg-white px-4 py-3 sm:px-5">
        {inputError && (
          <p role="alert" className="mb-2 text-xs text-saffron-hover">
            {inputError}
          </p>
        )}
        {voiceError && (
          <p role="alert" className="mb-2 text-xs text-saffron-hover">
            {voiceError}
          </p>
        )}

        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <div className="relative flex-1">
            <label htmlFor={`ojas-ai-input-${mode}`} className="sr-only">
              {t('ai.inputLabel')}
            </label>
            <textarea
              ref={textareaRef}
              id={`ojas-ai-input-${mode}`}
              rows={mode === 'widget' ? 2 : 1}
              value={inputValue}
              maxLength={MAX_MESSAGE_LENGTH}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (inputError) setInputError(null);
              }}
              onKeyDown={handleKeyDown}
              placeholder={t('ai.inputPlaceholder')}
              className={`max-h-28 w-full resize-none rounded-xl border border-hairline bg-ivory/60 px-3.5 text-ink placeholder:text-ink-subtle focus:border-brand focus:bg-white focus:outline-none ${
                mode === 'widget'
                  ? 'min-h-[54px] py-2 text-xs leading-[1.4]'
                  : 'min-h-[44px] py-2.5 text-sm leading-snug'
              }`}
            />
          </div>

          {speechInputSupported && (
            <button
              type="button"
              onClick={handleToggleVoiceInput}
              disabled={isStreaming}
              aria-label={isListening ? t('ai.stopListening') : t('ai.listen')}
              title={isListening ? t('ai.stopListening') : t('ai.listen')}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                isListening
                  ? 'border-saffron bg-saffron/10 text-saffron'
                  : 'border-hairline bg-ivory text-brand-deep hover:border-gold hover:bg-ivory-warm'
              } disabled:opacity-50`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}

          {isStreaming ? (
            <button
              type="button"
              onClick={handleStop}
              aria-label={t('ai.stop')}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-saffron px-4 text-xs font-medium text-white transition-colors hover:bg-saffron-hover"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>{t('ai.stop')}</span>
            </button>
          ) : (
            <button
              type="submit"
              aria-label={t('ai.send')}
              disabled={!inputValue.trim()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-brand-deep px-4 text-xs font-medium text-white transition-colors hover:bg-brand disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('ai.send')}</span>
            </button>
          )}
        </form>

        <p className="mt-2.5 text-[11px] leading-snug text-ink-subtle">
          {t('ai.disclaimer')}{' '}
          <Link
            to="/safety"
            onClick={onClose}
            className="underline decoration-gold/60 underline-offset-2 hover:text-brand-deep"
          >
            {t('ai.safetyLinkLabel')}
          </Link>
        </p>
      </div>
    </div>
  );
}
