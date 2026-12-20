import type { ChatMessage, Settings } from './types';

export class ApiError extends Error {
  status?: number;
  detail?: string;

  constructor(message: string, status?: number, detail?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

export interface StreamResult {
  content: string;
  reasoning: string;
}

function base(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '');
}

async function readDetail(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 500);
  } catch {
    return '';
  }
}

function authHeaders(apiKey: string): Record<string, string> {
  return apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
}

export async function fetchModels(baseUrl: string, apiKey = ''): Promise<string[]> {
  const response = await fetch(`${base(baseUrl)}/models`, { headers: authHeaders(apiKey) });
  if (!response.ok) {
    throw new ApiError(`Model list request failed (${response.status})`, response.status, await readDetail(response));
  }
  const payload = (await response.json()) as { data?: Array<string | { id: string }> } | Array<string | { id: string }>;
  const list = Array.isArray(payload) ? payload : payload.data;
  if (!Array.isArray(list)) throw new ApiError('Unexpected model list response');
  return list
    .map((entry) => (typeof entry === 'string' ? entry : entry?.id))
    .filter((id): id is string => Boolean(id));
}

function parseComplete(text: string): StreamResult {
  try {
    const json = JSON.parse(text) as {
      choices?: Array<{
        message?: { content?: string; reasoning_content?: string };
        text?: string;
      }>;
    };
    const choice = json.choices?.[0];
    const content = choice?.message?.content ?? choice?.text ?? '';
    const reasoning = choice?.message?.reasoning_content ?? '';
    return {
      content: typeof content === 'string' ? content : '',
      reasoning: typeof reasoning === 'string' ? reasoning : '',
    };
  } catch {
    return { content: text.trim() ? text : '', reasoning: '' };
  }
}

export async function streamChat(
  settings: Settings,
  history: ChatMessage[],
  onDelta: (delta: string) => void,
  onReasoning: (delta: string) => void,
  signal: AbortSignal,
  timeoutMs = 30000,
): Promise<StreamResult> {
  const timeoutController = new AbortController();
  const timeout = setTimeout(() => timeoutController.abort(), timeoutMs);

  // Abort the fetch when either the caller's signal or our timeout fires.
  let unlistenCaller: (() => void) | null = null;
  let unlistenTimeout: (() => void) | null = null;
  const abortAll = () => timeoutController.abort();
  if (!signal.aborted) {
    signal.addEventListener('abort', abortAll, { once: true });
    unlistenCaller = () => signal.removeEventListener('abort', abortAll);
  }
  timeoutController.signal.addEventListener('abort', abortAll, { once: true });
  unlistenTimeout = () => timeoutController.signal.removeEventListener('abort', abortAll);

  try {
    const response = await fetch(`${base(settings.baseUrl)}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders(settings.apiKey),
      },
      body: JSON.stringify({
        model: settings.model,
        messages: [
          { role: 'system', content: 'You are KKQM Shadow, a helpful conversational assistant. Reply naturally.' },
          ...history
            .filter((message) => message.role === 'user' || message.role === 'assistant')
            .map((message) => ({ role: message.role, content: message.content })),
        ],
        temperature: settings.temperature,
        max_tokens: settings.maxTokens,
        stream: true,
      }),
      signal: timeoutController.signal,
    });

    if (!response.ok) {
      throw new ApiError(`Request failed (${response.status})`, response.status, await readDetail(response));
    }

    if (!response.body) {
      const result = parseComplete(await response.text());
      onDelta(result.content);
      onReasoning(result.reasoning);
      return result;
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('text/event-stream')) {
      const result = parseComplete(await response.text());
      onDelta(result.content);
      onReasoning(result.reasoning);
      return result;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let content = '';
    let reasoning = '';
    let done = false;

    try {
      while (!done) {
        if (timeoutController.signal.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }
        const read = await reader.read();
        if (read.done) break;
        buffer += decoder.decode(read.value, { stream: true });

        let newlineIndex = buffer.indexOf('\n');
        while (newlineIndex >= 0 && !done) {
          let line = buffer.slice(0, newlineIndex);
          buffer = buffer.slice(newlineIndex + 1);
          if (line.endsWith('\r')) line = line.slice(0, -1);
          if (!line.startsWith('data:')) continue;

          const payload = line.slice(5).trim();
          if (payload === '[DONE]') {
            done = true;
            break;
          }
          if (!payload) continue;

          try {
            const json = JSON.parse(payload) as {
              choices?: Array<{
                delta?: {
                  content?: string;
                  text?: string;
                  reasoning?: string;
                  reasoning_content?: string;
                  thinking?: string;
                };
              }>;
            };
            const delta = json.choices?.[0]?.delta ?? {};
            const piece = delta.content ?? delta.text ?? '';
            if (typeof piece === 'string' && piece) {
              content += piece;
              onDelta(piece);
            }
            const thought = delta.reasoning_content ?? delta.reasoning ?? delta.thinking ?? '';
            if (typeof thought === 'string' && thought) {
              reasoning += thought;
              onReasoning(thought);
            }
          } catch {
            // Keep-alive or malformed chunk; ignore.
          }
        }
      }

      return { content, reasoning };
    } finally {
      try { reader.releaseLock(); } catch { /* reader may be locked or closed */ }
    }
  } finally {
    clearTimeout(timeout);
    unlistenCaller?.();
    unlistenTimeout?.();
  }
}
