import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, MessageSquare, Minus, Send } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { STRINGS } from '@/lib/constants/strings';
import { useAuthStore } from '@/stores/auth.store';

const copy = STRINGS.assistant;
const periods = ['7', '30', '90'] as const;
type Period = typeof periods[number];

interface Reply {
  paragraphs: string[];
  periodDays: number | null;
  dataUpdatedAt: string | null;
}

interface Exchange {
  question: string;
  reply: Reply;
}

interface StoreAlert {
  id: string;
  title: string;
  message: string;
  level: 'info' | 'warning';
}

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function readSeen(key: string): string[] {
  try {
    const values: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : [];
  } catch {
    return [];
  }
}

function Conversation({ tenantId, userId }: { tenantId: string; userId: string }) {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(pathname === '/assistente');
  const seenKey = `stockboard-assistant-seen:${tenantId}:${userId}`;
  const [seen, setSeen] = useState(() => readSeen(seenKey));
  const alertsQuery = useQuery({
    queryKey: ['assistant-alerts', tenantId, userId],
    queryFn: async ({ signal }) => (await api.get<{ data: StoreAlert[] }>('/assistant/alerts', { signal })).data.data,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
  const alerts = alertsQuery.data ?? [];
  const unread = alerts.filter(alert => !seen.includes(alert.id)).length;
  const [period, setPeriod] = useState<Period>('30');
  const [draft, setDraft] = useState('');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    const log = transcript.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [exchanges, pending]);

  useEffect(() => {
    if (open) title.current?.focus();
  }, [open]);

  function toggle() {
    if (alertsQuery.data) {
      const current = alerts.map(alert => alert.id);
      setSeen(current);
      try {
        localStorage.setItem(seenKey, JSON.stringify(current));
      } catch {
        // Keep acknowledgement in memory if browser storage is unavailable.
      }
    }
    if (open) trigger.current?.focus();
    setOpen(!open);
  }

  async function send(question: string) {
    const message = question.trim();
    if (!message || request.current) return;

    const controller = new AbortController();
    request.current = controller;
    setPending(message);
    setDraft(message);
    setFailed(false);
    try {
      const { data } = await api.post<{ data: Reply }>(
        '/assistant/messages',
        { message, period },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setExchanges(previous => [...previous, { question: message, reply: data.data }]);
      setDraft('');
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 top-[calc(var(--app-topbar-height)+0.75rem)] z-40 flex flex-col items-end justify-end gap-3 sm:bottom-6 sm:right-6">
      <section id="assistant-panel" aria-labelledby="assistant-title"
        onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); toggle(); } }}
        className={`pointer-events-auto max-h-168 min-h-0 w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border/60 bg-background/15 shadow-2xl backdrop-blur-xl ${open ? 'flex' : 'hidden'}`}>
        <header className="flex shrink-0 items-center gap-3 border-b border-border/50 px-4 py-2.5">
          <span className="rounded-xl bg-primary/10 p-2 text-primary">
            <MessageSquare className="size-4" aria-hidden="true" />
          </span>
          <h2 ref={title} tabIndex={-1} id="assistant-title" className="flex-1 text-sm font-semibold outline-hidden">{copy.title}</h2>
          <Button type="button" variant="ghost" size="icon" onClick={toggle} aria-label={copy.close} className="size-8">
            <Minus aria-hidden="true" />
          </Button>
        </header>

        <div ref={transcript} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <section aria-label={copy.alerts} className="space-y-2 border-b border-border/50 px-3 py-3 sm:px-4">
            <h3 className="text-xs font-semibold">{copy.alerts}</h3>
            {alertsQuery.isError && <p className="text-xs text-muted-foreground">{copy.alertsUnavailable}</p>}
            {alertsQuery.isPending && <p className="text-xs text-muted-foreground">{copy.alertsLoading}</p>}
            {alertsQuery.isSuccess && alerts.length === 0 && <p className="text-xs text-muted-foreground">{copy.noAlerts}</p>}
            {alerts.map(alert => (
              <article key={alert.id} className="flex gap-2.5 rounded-xl border border-border/50 bg-card/95 p-2.5">
                {alert.level === 'warning' ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  : <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />}
                <div>
                  <h4 className="text-xs font-semibold">{alert.title}</h4>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{alert.message}</p>
                </div>
              </article>
            ))}
          </section>

          <div role="log" aria-label={copy.conversation} className="space-y-3 px-3 py-3 sm:px-4">
            <p className="mr-auto w-fit max-w-[90%] rounded-2xl bg-card/95 px-3 py-2 text-sm">{copy.welcome}</p>
            {exchanges.map(({ question, reply }, index) => (
              <div key={index} className="space-y-3">
                <p className="ml-auto w-fit max-w-[85%] wrap-break-word rounded-2xl bg-primary px-4 py-3 text-sm text-primary-foreground">
                  <span className="sr-only">{copy.senderUser} </span>{question}
                </p>
                <div className="mr-auto w-fit max-w-[90%] space-y-2 rounded-2xl bg-card/95 px-4 py-3 text-sm">
                  <span className="sr-only">{copy.senderAssistant} </span>
                  {reply.paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
                  {reply.periodDays !== null && (
                    <p className="text-xs text-muted-foreground">
                      {copy.sourcePeriod} · {reply.periodDays} dias
                      {reply.dataUpdatedAt && ` · ${copy.sourceUpdate} ${dateTime.format(new Date(reply.dataUpdatedAt))}`}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {pending && (
              <>
                <p className="ml-auto w-fit max-w-[85%] wrap-break-word rounded-2xl bg-primary px-4 py-3 text-sm text-primary-foreground">
                  <span className="sr-only">{copy.senderUser} </span>{pending}
                </p>
                <p className="text-xs text-muted-foreground">{copy.loading}</p>
              </>
            )}
          </div>
        </div>

        <div className="shrink-0 space-y-2 border-t border-border/50 p-3 sm:px-4">
          <div role="group" aria-label={copy.suggestionLabel} className="flex gap-1.5 overflow-x-auto py-1">
            {copy.suggestions.map(question => (
              <Button key={question} type="button" variant="outline" size="sm" disabled={pending !== null}
                className="h-7 shrink-0 rounded-full bg-transparent px-2.5 text-xs"
                onClick={() => void send(question)}>
                {question}
              </Button>
            ))}
          </div>
          <fieldset className="flex items-center gap-1">
            <legend className="sr-only">{copy.period}</legend>
            <span aria-hidden="true" className="mr-auto text-xs text-muted-foreground">{copy.period}</span>
            {periods.map(value => (
              <Button key={value} type="button" size="sm" aria-label={`${value} dias`} aria-pressed={period === value}
                className="h-6 px-2 text-xs"
                variant={period === value ? 'secondary' : 'ghost'} onClick={() => setPeriod(value)}>
                {value}d
              </Button>
            ))}
          </fieldset>
          {failed && <p role="alert" className="text-sm text-destructive">{copy.error}</p>}
          <form onSubmit={submit} className="flex gap-2">
            <Input aria-label={copy.inputLabel} placeholder={copy.inputPlaceholder} maxLength={300}
              className="bg-transparent" value={draft} onChange={event => setDraft(event.target.value)} readOnly={pending !== null} />
            <Button type="submit" size="icon" aria-label={copy.send} disabled={!draft.trim() || pending !== null} className="shrink-0">
              <Send aria-hidden="true" />
            </Button>
          </form>
        </div>
      </section>
      <Button ref={trigger} type="button" size="icon" onClick={toggle}
        aria-controls="assistant-panel" aria-expanded={open}
        aria-label={open ? copy.close : copy.open}
        aria-description={!open && unread > 0 ? copy.newAlerts : undefined}
        className="pointer-events-auto relative size-14 shrink-0 rounded-full border border-primary/20 bg-primary/90 shadow-lg backdrop-blur-md">
        <MessageSquare className="size-6!" aria-hidden="true" />
        {!open && unread > 0 && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center">
            <span className="absolute size-full rounded-full bg-amber-400/75 motion-safe:animate-ping" aria-hidden="true" />
            <span className="relative size-3 rounded-full bg-amber-400 ring-2 ring-background" aria-hidden="true" />
          </span>
        )}
      </Button>
    </div>
  );
}

export function AssistantWidget() {
  const user = useAuthStore(state => state.user);
  return user && <Conversation key={`${user.tenantId}:${user.id}`} tenantId={user.tenantId} userId={user.id} />;
}
