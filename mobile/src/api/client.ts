import { File } from 'expo-file-system';

import type {
  Alternative,
  Capabilities,
  ExplainResult,
  ExtractedDocument,
  ImageTextResult,
  Language,
  MultiTranslateResult,
  Tone,
  TranscribeResult,
  TranslateResult,
  UploadFile,
  WordInfo,
} from './types';

const REQUEST_TIMEOUT_MS = 65_000;
// Several targets run one detect call, then the rest in parallel: allow
// for two slow (free-tier) model calls back to back.
const MULTI_TARGET_TIMEOUT_MS = 130_000;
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

export function resolveBaseUrl(baseUrl?: string | null): string {
  const trimmed = baseUrl?.trim();
  return trimmed ? trimmed.replace(/\/+$/, '') : DEFAULT_BASE_URL;
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  form?: FormData;
  baseUrl?: string | null;
  signal?: AbortSignal;
  responseType?: 'json' | 'arraybuffer';
  timeoutMs?: number;
};

async function request<T>(path: string, options: RequestOptions): Promise<T> {
  const url = `${resolveBaseUrl(options.baseUrl)}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  // A caller's cancel (e.g. the document Cancel button) also aborts.
  const onCallerAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onCallerAbort);

  const headers: Record<string, string> = APP_KEY ? { 'X-App-Key': APP_KEY } : {};
  let body: BodyInit | undefined;
  if (options.form) {
    // Let fetch set the multipart boundary itself.
    body = options.form;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: controller.signal,
    });
  } catch (err) {
    if (__DEV__) console.warn(`[api] ${options.method ?? 'GET'} ${path} failed:`, String(err));
    if (options.signal?.aborted) throw new ApiError('Cancelled.');
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('The server took too long to respond. Please try again.');
    }
    throw new ApiError(
      'Could not reach the server. Check your internet connection and the backend URL in Settings.'
    );
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', onCallerAbort);
  }

  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status);
  }

  if (options.responseType === 'arraybuffer') {
    return (await response.arrayBuffer()) as T;
  }
  return (await response.json()) as T;
}

async function errorMessage(response: Response): Promise<string> {
  // New endpoints return a friendly `detail`; prefer it when it's plain text.
  try {
    const data = (await response.json()) as { detail?: unknown };
    if (typeof data.detail === 'string' && response.status !== 500) return data.detail;
  } catch {
    // Not JSON -- fall through to the generic message.
  }
  return friendlyErrorMessage(response.status);
}

function friendlyErrorMessage(status: number): string {
  if (status === 413) return 'That file is too large.';
  if (status === 415) return "That file type isn't supported.";
  if (status === 422) return 'That text or language is not valid.';
  if (status === 502) return 'The translation service had a problem. Please try again.';
  if (status === 503) return "This feature isn't available on the server right now.";
  if (status === 504) return 'The translation took too long. Please try again.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'The server ran into an error. Please try again.';
  return 'Something went wrong. Please try again.';
}

function fileField(form: FormData, file: UploadFile) {
  // The global fetch is Expo's (expo/fetch), which can't send React Native's
  // { uri, name, type } file parts. It reads a part through bytes(), and
  // takes the filename and content type from name and type.
  const source = new File(file.uri);
  const part = {
    name: file.name,
    type: file.mimeType,
    bytes: async () => new Uint8Array(await source.arrayBuffer()),
  };
  form.append('file', part as unknown as Blob);
}

export function getLanguages(baseUrl?: string | null): Promise<Language[]> {
  return request<Language[]>('/languages', { baseUrl });
}

export function getCapabilities(baseUrl?: string | null): Promise<Capabilities> {
  return request<Capabilities>('/capabilities', { baseUrl });
}

export type TranslateOptions = { tone?: Tone; romanize?: boolean };

export function translate(
  text: string,
  targetLanguage: string,
  baseUrl?: string | null,
  options: TranslateOptions = {}
): Promise<TranslateResult> {
  return request<TranslateResult>('/translate', {
    method: 'POST',
    body: { text, target_language: targetLanguage, ...options },
    baseUrl,
  });
}

export function translateMulti(
  text: string,
  targetLanguages: string[],
  baseUrl?: string | null,
  options: TranslateOptions = {}
): Promise<MultiTranslateResult> {
  return request<MultiTranslateResult>('/translate', {
    method: 'POST',
    body: { text, target_languages: targetLanguages, ...options },
    baseUrl,
    timeoutMs: MULTI_TARGET_TIMEOUT_MS,
  });
}

export async function romanize(
  texts: string[],
  language: string,
  baseUrl?: string | null
): Promise<string[]> {
  const result = await request<{ romanized: string[] }>('/romanize', {
    method: 'POST',
    body: { texts, language },
    baseUrl,
  });
  return result.romanized;
}

export async function getAlternatives(
  payload: { sentence: string; target_language: string; current_translation: string; tone?: Tone },
  baseUrl?: string | null
): Promise<Alternative[]> {
  const result = await request<{ alternatives: Alternative[] }>('/alternatives', {
    method: 'POST',
    body: payload,
    baseUrl,
  });
  return result.alternatives;
}

export async function getWords(
  payload: { sentence: string; language: string; explanation_language: string },
  baseUrl?: string | null
): Promise<WordInfo[]> {
  const result = await request<{ words: WordInfo[] }>('/words', {
    method: 'POST',
    body: payload,
    baseUrl,
  });
  return result.words;
}

export function explainSentence(
  payload: { sentence: string; language: string; explanation_language: string },
  baseUrl?: string | null
): Promise<ExplainResult> {
  return request<ExplainResult>('/explain', { method: 'POST', body: payload, baseUrl });
}

export function extractImageText(
  file: UploadFile,
  targetLanguage: string,
  baseUrl?: string | null
): Promise<ImageTextResult> {
  const form = new FormData();
  fileField(form, file);
  form.append('target_language', targetLanguage);
  form.append('translate', 'false');
  return request<ImageTextResult>('/translate-image', { method: 'POST', form, baseUrl });
}

export function transcribeAudio(
  file: UploadFile,
  baseUrl?: string | null
): Promise<TranscribeResult> {
  const form = new FormData();
  fileField(form, file);
  return request<TranscribeResult>('/transcribe', { method: 'POST', form, baseUrl });
}

export function extractDocument(
  file: UploadFile,
  baseUrl?: string | null,
  signal?: AbortSignal
): Promise<ExtractedDocument> {
  const form = new FormData();
  fileField(form, file);
  return request<ExtractedDocument>('/extract-document', {
    method: 'POST',
    form,
    baseUrl,
    signal,
  });
}

export async function translateParagraphs(
  paragraphs: string[],
  targetLanguage: string,
  baseUrl?: string | null,
  signal?: AbortSignal
): Promise<string[]> {
  const result = await request<{ translations: string[] }>('/translate-paragraphs', {
    method: 'POST',
    body: { paragraphs, target_language: targetLanguage },
    baseUrl,
    signal,
  });
  return result.translations;
}

export function buildDocx(
  payload: { title: string; paragraphs: { original: string; translation: string }[] },
  baseUrl?: string | null
): Promise<ArrayBuffer> {
  return request<ArrayBuffer>('/document-docx', {
    method: 'POST',
    body: payload,
    baseUrl,
    responseType: 'arraybuffer',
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
