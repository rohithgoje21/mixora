import type { Language, TranslateResult } from './types';

const REQUEST_TIMEOUT_MS = 65_000;
const DEFAULT_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';
const APP_KEY = process.env.EXPO_PUBLIC_APP_KEY;

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function resolveBaseUrl(baseUrl?: string | null): string {
  const trimmed = baseUrl?.trim();
  return trimmed ? trimmed.replace(/\/+$/, '') : DEFAULT_BASE_URL;
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; baseUrl?: string | null }
): Promise<T> {
  const url = `${resolveBaseUrl(options.baseUrl)}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(APP_KEY ? { 'X-App-Key': APP_KEY } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('The server took too long to respond. Please try again.');
    }
    throw new ApiError(
      'Could not reach the server. Check your internet connection and the backend URL in Settings.'
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new ApiError(friendlyErrorMessage(response.status), response.status);
  }

  return (await response.json()) as T;
}

function friendlyErrorMessage(status: number): string {
  if (status === 422) return 'That text or language is not valid.';
  if (status === 502) return 'The translation service had a problem. Please try again.';
  if (status === 504) return 'The translation took too long. Please try again.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'The server ran into an error. Please try again.';
  return 'Something went wrong. Please try again.';
}

export function getLanguages(baseUrl?: string | null): Promise<Language[]> {
  return request<Language[]>('/languages', { baseUrl });
}

export function translate(
  text: string,
  targetLanguage: string,
  baseUrl?: string | null
): Promise<TranslateResult> {
  return request<TranslateResult>('/translate', {
    method: 'POST',
    body: { text, target_language: targetLanguage },
    baseUrl,
  });
}

export async function checkHealth(baseUrl?: string | null): Promise<boolean> {
  const result = await request<{ status: string }>('/health', { baseUrl });
  return result.status === 'ok';
}

export function reportTranslation(
  payload: { original_text: string; target_language: string; translation: string; reason?: string },
  baseUrl?: string | null
): Promise<void> {
  return request<void>('/report', { method: 'POST', body: payload, baseUrl });
}
