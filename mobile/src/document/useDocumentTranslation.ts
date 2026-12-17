import { useEffect, useRef, useState } from 'react';

import { ApiError, extractDocument, translateParagraphs } from '@/src/api/client';
import type { UploadFile } from '@/src/api/types';
import { deleteTempFile } from '@/src/photo/tempFiles';
import { getSettings } from '@/src/storage/settings';
import { hasReachedDailyLimit, recordTranslation } from '@/src/storage/usage';

import { buildChunks, joinTranslations, type Unit } from './chunking';
import { clearExportedDocuments, pickDocument, type PickedDocument } from './documentFiles';

export type Phase =
  | 'idle'
  | 'extracting'
  | 'translating'
  // Cancelled part-way; can resume.
  | 'stopped'
  | 'done'
  | 'error'
  | 'limit-reached';

export type LoadedDocument = {
  name: string;
  paragraphs: string[];
  truncated: boolean;
  ocrUsed: boolean;
};

export type TranslationJob = {
  target: string;
  chunks: Unit[][];
  // One per unit, in order, for the chunks finished so far.
  translations: string[];
  // Number of chunks finished.
  done: number;
};

export type ResultParagraph = { original: string; translation: string };

function messageFrom(err: unknown, fallback: string): string {
  return err instanceof ApiError || err instanceof Error ? err.message : fallback;
}

/** Choosing, reading and translating a document, chunk by chunk, with cancel and resume. */
export function useDocumentTranslation() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [doc, setDoc] = useState<LoadedDocument | null>(null);
  const [job, setJob] = useState<TranslationJob | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Which step a Retry should repeat.
  const [failedStep, setFailedStep] = useState<'extract' | 'translate' | null>(null);

  // The picker's cache copy, kept only until it has been read (or for a retry).
  const pendingFile = useRef<UploadFile | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      controller.current?.abort();
      deleteTempFile(pendingFile.current?.uri);
      clearExportedDocuments();
    };
  }, []);

  function fail(step: 'extract' | 'translate', text: string) {
    setFailedStep(step);
    setMessage(text);
    setPhase('error');
  }

  async function runChunks(start: TranslationJob) {
    const ctrl = new AbortController();
    controller.current = ctrl;
    setMessage(null);
    setFailedStep(null);
    setPhase('translating');
    setJob(start);
    const { backendUrlOverride } = await getSettings();
    let current = start;
    while (current.done < current.chunks.length) {
      // An already-aborted signal wouldn't stop a new request, so check first.
      if (ctrl.signal.aborted) return;
      const chunk = current.chunks[current.done];
      try {
        const translated = await translateParagraphs(
          chunk.map((unit) => unit.text),
          current.target,
          backendUrlOverride,
          ctrl.signal
        );
        if (ctrl.signal.aborted) return;
        if (translated.length !== chunk.length) {
          throw new ApiError('The server sent back an incomplete translation. Please try again.');
        }
        current = {
          ...current,
          translations: [...current.translations, ...translated],
          done: current.done + 1,
        };
        setJob(current);
      } catch (err) {
        // Cancel already updated the screen.
        if (ctrl.signal.aborted) return;
        fail('translate', messageFrom(err, 'Translation failed. Please try again.'));
        return;
      }
    }
    controller.current = null;
    setPhase('done');
    // A whole document counts as one translation towards the daily limit.
    await recordTranslation(1);
  }

  async function startTranslation(document: LoadedDocument, target: string) {
    if (await hasReachedDailyLimit(1)) {
      setPhase('limit-reached');
      return;
    }
    await runChunks({ target, chunks: buildChunks(document.paragraphs), translations: [], done: 0 });
  }

  async function readDocument(file: UploadFile, target: string) {
    const ctrl = new AbortController();
    controller.current = ctrl;
    setMessage(null);
    setFailedStep(null);
    setPhase('extracting');
    try {
      const { backendUrlOverride } = await getSettings();
      if (ctrl.signal.aborted) return;
      const extracted = await extractDocument(file, backendUrlOverride, ctrl.signal);
      if (ctrl.signal.aborted) return;
      // Read: the upload copy is no longer needed.
      deleteTempFile(file.uri);
      pendingFile.current = null;
      const paragraphs = extracted.paragraphs.map((p) => p.trim()).filter(Boolean);
      if (paragraphs.length === 0) {
        setPhase('idle');
        setMessage('No text was found in that document.');
        return;
      }
      const loaded: LoadedDocument = {
        name: file.name,
        paragraphs,
        truncated: extracted.truncated,
        ocrUsed: extracted.ocr_used,
      };
      setDoc(loaded);
      await startTranslation(loaded, target);
    } catch (err) {
      if (ctrl.signal.aborted) return;
      fail('extract', messageFrom(err, "Couldn't read that document. Please try again."));
    }
  }

  /** Opens the file picker, then reads and translates the chosen document. */
  async function chooseDocument(target: string) {
    setMessage(null);
    if (await hasReachedDailyLimit(1)) {
      setPhase('limit-reached');
      return;
    }
    let picked: PickedDocument;
    try {
      picked = await pickDocument();
    } catch {
      setMessage("Couldn't open the file picker. Please try again.");
      return;
    }
    if (picked.status === 'canceled') return;
    if (picked.status === 'rejected') {
      setMessage(picked.message);
      return;
    }
    deleteTempFile(pendingFile.current?.uri);
    pendingFile.current = picked.file;
    setDoc(null);
    setJob(null);
    await readDocument(picked.file, target);
  }

  /** Stops the request in flight. Reading is abandoned; translating can resume. */
  function cancel() {
    controller.current?.abort();
    controller.current = null;
    if (phase === 'extracting') {
      deleteTempFile(pendingFile.current?.uri);
      pendingFile.current = null;
      setPhase('idle');
      setMessage('Cancelled.');
    } else {
      setPhase('stopped');
    }
  }

  /** Repeats the failed step, or continues a stopped translation where it left off. */
  async function retry(target: string) {
    if (failedStep === 'extract' && pendingFile.current) {
      await readDocument(pendingFile.current, target);
    } else if (job && job.target === target && job.done < job.chunks.length) {
      await runChunks(job);
    } else if (doc) {
      await startTranslation(doc, target);
    } else {
      setPhase('idle');
      setMessage(null);
    }
  }

  /** Translates the already-read document into another language. */
  async function translateInto(target: string) {
    if (doc) await startTranslation(doc, target);
  }

  const results: ResultParagraph[] = [];
  if (doc && job) {
    const joined = joinTranslations(
      doc.paragraphs.length,
      job.chunks.flat(),
      job.translations,
      job.target
    );
    joined.forEach((translation, i) => {
      if (translation !== null) results.push({ original: doc.paragraphs[i], translation });
    });
  }

  return {
    phase,
    doc,
    job,
    message,
    results,
    chooseDocument,
    cancel,
    retry,
    translateInto,
  };
}
