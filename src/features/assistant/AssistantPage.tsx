import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  Send,
  Copy,
  Check,
  ChevronDown,
  Database,
  Loader2,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { useT, useLang } from '../../i18n';
import { useAuthStore, can } from '../../stores/authStore';
import { DateText } from '../../components/ui/CalendarDate';
import {
  askAssistantStream,
  fetchAssistantStatus,
  AssistantQueryTrace,
} from './assistantApi';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  queries?: AssistantQueryTrace[];
  followUps?: string[];
  error?: boolean;
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const formatCell = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'number') return value.toLocaleString('en-US');
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
  return JSON.stringify(value);
};

function ResultTable({ trace }: { trace: AssistantQueryTrace }) {
  const t = useT();
  if (trace.error) {
    return <p className="text-xs text-red-600 dark:text-red-400">{trace.error}</p>;
  }
  const rows = trace.rows ?? [];
  if (!rows.length) {
    return <p className="text-xs text-muted">{t('assistantNoRows')}</p>;
  }
  const columns = (trace.columns ?? Object.keys(rows[0])).slice(0, 8);
  return (
    <div className="overflow-auto max-h-80 rounded-lg border border-line">
      <table className="min-w-full text-xs">
        <thead>
          <tr className="sticky top-0 bg-subtle">
            {columns.map((column) => (
              <th key={column} className="text-left px-3 py-2 font-semibold text-muted whitespace-nowrap">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className="border-t border-line">
              {columns.map((column) => (
                <td key={column} className="px-3 py-1.5 text-ink whitespace-nowrap">
                  {typeof row[column] === 'string' && ISO_DATE.test(row[column] as string) ? (
                    <DateText value={row[column] as string} />
                  ) : (
                    formatCell(row[column])
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AssistantPage() {
  const t = useT();
  const lang = useLang();
  const { user } = useAuthStore();
  const allowed = can(user?.permissions, 'assistant.use');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState('');
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [statusError, setStatusError] = useState('');
  const [suggestions, setSuggestions] = useState<{ en: string[]; am: string[] }>({ en: [], am: [] });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef<HTMLDivElement>(null);
  const lastQuestion = useRef<string | undefined>(undefined);
  const shownSuggestions = lang === 'am' && suggestions.am.length ? suggestions.am : suggestions.en;

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    fetchAssistantStatus()
      .then((status) => {
        if (cancelled) return;
        setConfigured(status.configured);
        setSuggestions({ en: status.suggestions, am: status.suggestionsAm });
      })
      .catch((error: Error) => {
        if (!cancelled) setStatusError(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [allowed]);

  useEffect(() => {
    // Keep the question box in view; a long answer is shown from its beginning instead.
    const last = lastRef.current;
    const tall = !!last && last.offsetHeight > window.innerHeight * 0.55;
    (tall ? last : endRef.current)?.scrollIntoView({ behavior: 'smooth', block: tall ? 'start' : 'end' });
  }, [messages, busy]);

  const submit = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || busy) return;

      const assistantId = newId();
      const earlier = lastQuestion.current;
      lastQuestion.current = question;
      setMessages((previous) => [
        ...previous,
        { id: newId(), role: 'user', text: question },
        { id: assistantId, role: 'assistant', text: '' },
      ]);
      setInput('');
      setBusy(true);
      setStep(t('assistantThinking'));

      let answered = false;
      try {
        await askAssistantStream(question, lang === 'am' ? 'am' : 'en', earlier, (event) => {
          if (event.type === 'step') {
            setStep(event.label);
            return;
          }
          if (event.type === 'error') {
            answered = true;
            setMessages((previous) =>
              previous.map((message) =>
                message.id === assistantId
                  ? { ...message, text: event.message, error: true }
                  : message,
              ),
            );
            return;
          }
          if (event.type === 'answer') {
            answered = true;
            setMessages((previous) =>
              previous.map((message) =>
                message.id === assistantId
                  ? {
                      ...message,
                      text: event.answer,
                      queries: event.queries,
                      followUps: event.followUps,
                    }
                  : message,
              ),
            );
          }
        });
      } catch (error) {
        answered = true;
        setMessages((previous) =>
          previous.map((message) =>
            message.id === assistantId
              ? { ...message, text: (error as Error).message, error: true }
              : message,
          ),
        );
      } finally {
        if (!answered) {
          setMessages((previous) =>
            previous.map((message) =>
              message.id === assistantId
                ? { ...message, text: t('assistantError'), error: true }
                : message,
            ),
          );
        }
        setBusy(false);
        setStep('');
      }
    },
    [busy, lang, t],
  );

  const copyAnswer = async (message: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopiedId(message.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      /* clipboard may be blocked; the answer is still on screen */
    }
  };

  if (!allowed) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <ShieldCheck className="w-8 h-8 mx-auto text-muted" />
          <p className="mt-3 text-sm text-ink">{t('assistantNoAccess')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-navy-800 text-white flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-ink">{t('assistantTitle')}</h1>
            <p className="text-sm text-muted">{t('assistantSubtitle')}</p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-muted">
              <ShieldCheck className="w-3.5 h-3.5" />
              {t('assistantReadOnly')}
            </p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            onClick={() => {
              setMessages([]);
              lastQuestion.current = undefined;
              setInput('');
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-line bg-surface text-xs font-medium text-muted hover:text-ink"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('assistantNewChat')}
          </button>
        )}
      </div>

      {configured === false && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 p-4">
          <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
            {t('assistantNotConfigured')}
          </p>
          <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
            {t('assistantNotConfiguredHint')}
          </p>
        </div>
      )}

      {statusError && (
        <div className="mt-5 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 dark:border-red-900 p-4 text-sm text-red-700 dark:text-red-300">
          {statusError}
        </div>
      )}

      <div className="mt-5 space-y-4">
        {messages.length === 0 && (
          <div className="rounded-2xl border border-line bg-surface p-6">
            <p className="text-sm font-medium text-ink">{t('assistantEmptyTitle')}</p>
            <p className="mt-1 text-xs text-muted">{t('assistantEmptyBody')}</p>
            {shownSuggestions.length > 0 && (
              <>
                <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {t('assistantSuggestions')}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {shownSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => submit(suggestion)}
                      disabled={busy || configured === false}
                      className="px-3 py-1.5 rounded-full border border-line bg-subtle/50 text-xs text-ink hover:border-primary-400 disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {messages.map((message, position) =>
          message.role === 'user' ? (
            <div key={message.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-slate-900 dark:bg-primary-600 text-white px-4 py-2.5 text-sm whitespace-pre-wrap">
                {message.text}
              </div>
            </div>
          ) : (
            <div
              key={message.id}
              ref={position === messages.length - 1 ? lastRef : undefined}
              className="flex justify-start scroll-mt-20"
            >
              <div className="w-full max-w-[92%] rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3">
                {!message.text && busy ? (
                  <p className="inline-flex items-center gap-2 text-sm text-muted">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {step || t('assistantThinking')}
                  </p>
                ) : (
                  <>
                    <p
                      className={`text-sm whitespace-pre-wrap ${
                        message.error ? 'text-red-600 dark:text-red-400' : 'text-ink'
                      }`}
                    >
                      {message.text}
                    </p>

                    {!!message.queries?.length && (
                      <div className="mt-3 space-y-3">
                        {message.queries.filter((trace) => !trace.hidden).map((trace, index) => (
                          <div key={`${message.id}-${index}`}>
                            <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] text-muted">
                              <Database className="w-3.5 h-3.5" />
                              {trace.label ?? trace.collection}
                              <span className="text-muted/70">
                                · {trace.rowCount} {t(trace.rowCount === 1 ? 'assistantRow' : 'assistantRows')}
                                {trace.truncated ? ' (truncated)' : ''}
                              </span>
                            </p>
                            <ResultTable trace={trace} />
                          </div>
                        ))}

                        <details className="group">
                          <summary className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-medium text-muted hover:text-ink">
                            <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
                            {t('assistantHow')}
                          </summary>
                          <div className="mt-2 space-y-2">
                            {message.queries.filter((trace) => !Array.isArray(trace.pipeline) || trace.pipeline.length > 0).map((trace, index) => (
                              <pre
                                key={`${message.id}-q-${index}`}
                                className="overflow-x-auto rounded-lg bg-subtle/60 border border-line p-3 text-[11px] text-ink"
                              >
{`${trace.collection}${trace.purpose ? ` — ${trace.purpose}` : ''}\n${JSON.stringify(trace.pipeline, null, 2)}`}
                              </pre>
                            ))}
                          </div>
                        </details>
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-3">
                      {!!message.text && !message.error && (
                        <button
                          onClick={() => copyAnswer(message)}
                          className="inline-flex items-center gap-1.5 text-[11px] text-muted hover:text-ink"
                        >
                          {copiedId === message.id ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === message.id ? t('assistantCopied') : t('assistantCopy')}
                        </button>
                      )}
                    </div>

                    {!!message.followUps?.length && (
                      <div className="mt-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                          {t('assistantFollowUps')}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-2">
                          {message.followUps.map((followUp) => (
                            <button
                              key={followUp}
                              onClick={() => submit(followUp)}
                              disabled={busy}
                              className="px-2.5 py-1 rounded-full border border-line bg-subtle/40 text-[11px] text-ink hover:border-primary-400 disabled:opacity-50"
                            >
                              {followUp}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          ),
        )}
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit(input);
        }}
        className="sticky bottom-4 mt-5 mr-14 xl:mr-0 rounded-2xl border border-line bg-surface p-2 shadow-sm"
      >
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit(input);
              }
            }}
            rows={2}
            maxLength={600}
            placeholder={t('assistantPlaceholder')}
            className="flex-1 resize-none bg-transparent px-3 py-2 text-sm text-ink placeholder-muted focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !input.trim() || configured === false}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-slate-900 dark:bg-primary-600 text-white text-sm font-medium disabled:opacity-40"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {t('assistantAsk')}
          </button>
        </div>
      </form>
      <div ref={endRef} className="h-4" />
    </div>
  );
}
