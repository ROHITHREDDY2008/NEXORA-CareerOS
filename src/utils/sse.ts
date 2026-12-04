import { parseJsonApiResponse } from './apiResponse';

const HTML_RESPONSE_REGEX = /^\s*(?:<!doctype\b|<html\b|<head\b|<body\b)/i;

export interface SSEEvent {
  type: 'chunk' | 'done' | 'error';
  text?: string;
  analysis?: any;
  error?: string;
  cached?: boolean;
}

export interface StreamPostOptions {
  url: string;
  fallbackUrl?: string;
  body: Record<string, any>;
  signal?: AbortSignal;
  onChunk?: (text: string, event: SSEEvent) => void;
  onDone?: (event: SSEEvent) => void;
}

async function parseErrorResponse(res: Response, defaultMessage: string): Promise<string> {
  try {
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      return `API routing error: Received an HTML page instead of JSON (HTTP ${res.status}). Check that backend /api/* routes are configured and not falling through to index.html.`;
    }
    if (contentType.includes('application/json')) {
      const data = await res.json();
      if (data?.error) return data.error;
    } else {
      const text = await res.text();
      if (HTML_RESPONSE_REGEX.test(text)) {
        return `API routing error: Received an HTML page instead of JSON (HTTP ${res.status}). Check that backend /api/* routes are configured and not falling through to index.html.`;
      }
      if (text.trim()) return text.trim().slice(0, 240);
    }
  } catch {
    // ignore parse failure
  }
  return defaultMessage;
}

export async function streamSSEPost({
  url,
  fallbackUrl,
  body,
  signal,
  onChunk,
  onDone,
}: StreamPostOptions): Promise<SSEEvent> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    if ((res.status === 404 || res.status === 405) && fallbackUrl) {
      return executeFallbackPost(fallbackUrl, body, signal, onDone);
    }
    const errMsg = await parseErrorResponse(res, `Request failed with status ${res.status}.`);
    throw new Error(errMsg);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) {
    if (fallbackUrl) {
      return executeFallbackPost(fallbackUrl, body, signal, onDone);
    }
    throw new Error(
      `API routing error: Received an HTML page instead of an AI stream (HTTP ${res.status}). Check that backend /api/* routes are configured and not falling through to index.html.`
    );
  }

  if (contentType.includes('application/json')) {
    const data = await parseJsonApiResponse(res, 'Request failed.');
    if (data?.error) throw new Error(data.error);
    const syntheticDone: SSEEvent = {
      type: 'done',
      text: data.text,
      analysis: data.analysis,
    };
    onDone?.(syntheticDone);
    return syntheticDone;
  }

  if (!res.body) {
    if (fallbackUrl) {
      return executeFallbackPost(fallbackUrl, body, signal, onDone);
    }
    throw new Error('Streaming response body is unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let receivedDone: SSEEvent | null = null;

  const processFrame = (frame: string) => {
    const lines = frame.split(/\r?\n/);
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) {
      if (HTML_RESPONSE_REGEX.test(frame)) {
        throw new Error(
          `API routing error: Received an HTML page instead of an AI stream (HTTP ${res.status}). Check that backend /api/* routes are configured and not falling through to index.html.`
        );
      }
      return;
    }

    const rawData = dataLines.join('\n').trim();
    if (!rawData) return;

    let parsed: SSEEvent;
    try {
      parsed = JSON.parse(rawData);
    } catch {
      throw new Error('Received malformed streaming frame from AI server.');
    }

    if (parsed.type === 'error') {
      throw new Error(parsed.error || 'An error occurred during AI streaming.');
    } else if (parsed.type === 'chunk') {
      onChunk?.(parsed.text || '', parsed);
    } else if (parsed.type === 'done') {
      receivedDone = parsed;
      onDone?.(parsed);
    }
  };

  const makeAbortError = () => {
    const abortErr = new Error('Generation cancelled by user.');
    abortErr.name = 'AbortError';
    return abortErr;
  };

  let abortReject: ((err: Error) => void) | null = null;
  const abortPromise = signal
    ? new Promise<never>((_resolve, reject) => {
        abortReject = reject;
      })
    : null;

  const onAbort = () => {
    reader.cancel().catch(() => {});
    abortReject?.(makeAbortError());
  };

  if (signal) {
    if (signal.aborted) {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
      throw makeAbortError();
    }
    signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw makeAbortError();
      }

      const { done, value } = abortPromise
        ? await Promise.race([reader.read(), abortPromise])
        : await reader.read();
      if (done) {
        buffer += decoder.decode();
        break;
      }

      buffer += decoder.decode(value, { stream: true });
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        if (frame.trim()) {
          processFrame(frame);
        }
      }
    }

    if (buffer.trim()) {
      processFrame(buffer);
    }

    if (!receivedDone) {
      throw new Error('AI stream ended unexpectedly before completing.');
    }

    return receivedDone;
  } finally {
    signal?.removeEventListener('abort', onAbort);
    try {
      reader.releaseLock();
    } catch {
      // ignore if stream already closed/cancelled
    }
  }
}

async function executeFallbackPost(
  fallbackUrl: string,
  body: Record<string, any>,
  signal: AbortSignal | undefined,
  onDone?: (event: SSEEvent) => void
): Promise<SSEEvent> {
  const res = await fetch(fallbackUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const data = await parseJsonApiResponse(res, `Request failed with status ${res.status}.`);
  if (data?.error) {
    throw new Error(data.error);
  }

  const doneEvent: SSEEvent = {
    type: 'done',
    text: data.text,
    analysis: data.analysis,
  };
  onDone?.(doneEvent);
  return doneEvent;
}
