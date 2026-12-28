import { getApiBaseUrl } from '../../lib/api';
import { useAuthStore } from '../../stores/authStore';

/**
 * Client for the read-only assistant. It works without any AI key.
 *
 * The answer arrives as server-sent events so the chat can show each
 * "reading <collection>…" step while the server works. Every number in the
 * answer comes with the queries that produced it, which the UI shows under
 * "How I got this".
 */

export interface AssistantQueryTrace {
  collection: string;
  /** Heading for people, in the language of the question. */
  label?: string;
  /** Used to work out the answer, but not worth a table of its own. */
  hidden?: boolean;
  purpose?: string;
  pipeline: unknown;
  rowCount: number;
  truncated: boolean;
  error?: string;
  columns?: string[];
  rows?: Record<string, unknown>[];
}

export interface AssistantAnswer {
  answer: string;
  queries: AssistantQueryTrace[];
  followUps: string[];
  model: string;
  steps: number;
}

export type AssistantEvent =
  | { type: 'step'; label: string }
  | ({ type: 'answer' } & AssistantAnswer)
  | { type: 'error'; message: string };

export interface AssistantStatus {
  configured: boolean;
  model: string | null;
  suggestions: string[];
  suggestionsAm: string[];
}

const endpoint = (path: string) => `${getApiBaseUrl()}/assistant${path}`;

const authHeaders = (): Record<string, string> => {
  const token = useAuthStore.getState().token;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export async function fetchAssistantStatus(): Promise<AssistantStatus> {
  const response = await fetch(endpoint('/status'), { headers: authHeaders() });
  if (!response.ok) {
    throw new Error(
      response.status === 403
        ? 'Your account does not have access to the assistant.'
        : 'Could not load the assistant status.',
    );
  }
  const payload = await response.json();
  const data = payload?.data ?? {};
  return {
    configured: Boolean(data.configured),
    model: typeof data.model === 'string' ? data.model : null,
    suggestions: Array.isArray(data.suggestions) ? (data.suggestions as string[]) : [],
    suggestionsAm: Array.isArray(data.suggestionsAm) ? (data.suggestionsAm as string[]) : [],
  };
}

export async function askAssistantStream(
  question: string,
  language: 'en' | 'am',
  /** The question before this one, so "and last month?" can be understood. */
  previous: string | undefined,
  onEvent: (event: AssistantEvent) => void,
): Promise<void> {
  const response = await fetch(endpoint('/ask'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ question, language, previous, stream: true }),
  });

  if (!response.ok) {
    let message = 'The assistant could not answer that.';
    try {
      const payload = await response.json();
      if (payload?.message) message = String(payload.message);
    } catch {
      /* keep the default message */
    }
    throw new Error(message);
  }

  if (!response.body) {
    const payload = await response.json();
    if (payload?.data) onEvent({ type: 'answer', ...(payload.data as AssistantAnswer) });
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';
    for (const chunk of chunks) {
      const dataLine = chunk.split('\n').find((line) => line.startsWith('data: '));
      if (!dataLine) continue;
      try {
        onEvent(JSON.parse(dataLine.slice(6)) as AssistantEvent);
      } catch {
        /* ignore a malformed event rather than breaking the chat */
      }
    }
  }
}
