import { GoogleGenAI } from '@google/genai';
import { config } from '../config/config.js';

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export function getAiClient(): GoogleGenAI {
  const apiKey = config.geminiApiKey;
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export const ai = new Proxy({} as GoogleGenAI, {
  get(_target, prop) {
    const client = getAiClient() as any;
    const value = client[prop];
    return typeof value === 'function' ? value.bind(client) : value;
  },
});

const TRANSIENT_ERROR_REGEX =
  /503|429|500|502|504|UNAVAILABLE|RESOURCE_EXHAUSTED|rate limit|overloaded|temporarily unavailable/i;

export function sanitizeGeminiError(error: any, fallback = 'AI service error.'): string {
  const raw = typeof error === 'string' ? error : error?.message ? String(error.message) : '';
  if (!raw.trim()) return fallback;

  // Reject internal runtime crash errors or multi-line stack traces outright
  if (/\n\s*at\s+/i.test(raw) || /\b(?:TypeError|ReferenceError|SyntaxError|RangeError):/i.test(raw)) {
    return fallback;
  }

  let cleaned = raw
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, '[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:key|api_key|apiKey|token|secret)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(?:\/[A-Za-z0-9._-]+){2,}(?::\d+(?::\d+)?)?/g, '[INTERNAL_PATH]')
    .replace(/[A-Za-z]:\\(?:[^\\\s]+\\)+[^\\\s]*/g, '[INTERNAL_PATH]')
    .replace(/\s+/g, ' ')
    .trim();

  if (config.geminiApiKey && config.geminiApiKey.length >= 8 && cleaned.includes(config.geminiApiKey)) {
    cleaned = cleaned.split(config.geminiApiKey).join('[REDACTED]');
  }

  if (!cleaned || cleaned.length > 240) {
    return fallback;
  }

  return cleaned;
}

function createAbortError(): Error {
  const err = new Error('Request aborted');
  err.name = 'AbortError';
  return err;
}

export async function generateWithRetry(callFn: () => Promise<any>, retries = 2, delay = 1000): Promise<any> {
  try {
    return await callFn();
  } catch (err: any) {
    const errStr = String(err?.message || err || '');
    const isTransient = TRANSIENT_ERROR_REGEX.test(errStr);

    if (retries > 0 && isTransient) {
      console.warn(`Transient Gemini error encountered (${sanitizeGeminiError(err)}). Retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise((resolve) => setTimeout(resolve, delay));
      return generateWithRetry(callFn, retries - 1, delay * 2);
    }
    throw err;
  }
}

export async function generateContentStreamWithRetry(
  params: any,
  signal?: AbortSignal,
  retries = 2,
  delay = 1000
): Promise<AsyncIterable<any>> {
  if (signal?.aborted) {
    throw createAbortError();
  }

  try {
    const requestParams = {
      ...params,
      config: {
        ...(params?.config || {}),
        ...(signal ? { abortSignal: signal } : {}),
      },
    };
    return await getAiClient().models.generateContentStream(requestParams);
  } catch (err: any) {
    if (signal?.aborted || err?.name === 'AbortError') {
      throw createAbortError();
    }

    const errStr = String(err?.message || err || '');
    const isTransient = TRANSIENT_ERROR_REGEX.test(errStr);

    if (retries > 0 && isTransient) {
      console.warn(`Transient Gemini stream error encountered (${sanitizeGeminiError(err)}). Retrying in ${delay}ms... (${retries} retries left)`);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        }, delay);
        const onAbort = () => {
          clearTimeout(timer);
          reject(createAbortError());
        };
        signal?.addEventListener('abort', onAbort, { once: true });
      });
      return generateContentStreamWithRetry(params, signal, retries - 1, delay * 2);
    }
    throw err;
  }
}
