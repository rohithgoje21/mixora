// Hands text from other apps to the Translate screen: text shared into
// Mixora, and "Open in Mixora" from the text-selection sheet. Kept in memory
// rather than in route params so long messages and line breaks arrive intact.

export type IncomingText = {
  text: string;
  // Target language to translate into; the default target language if absent.
  target?: string;
};

type Listener = (incoming: IncomingText) => void;

const listeners = new Set<Listener>();
let pending: IncomingText | null = null;

export function deliverIncomingText(incoming: IncomingText) {
  if (listeners.size === 0) {
    // Translate screen not mounted yet (cold start): keep it for later.
    pending = incoming;
    return;
  }
  listeners.forEach((listener) => listener(incoming));
}

export function subscribeToIncomingText(listener: Listener) {
  listeners.add(listener);
  if (pending !== null) {
    const incoming = pending;
    pending = null;
    listener(incoming);
  }
  return () => {
    listeners.delete(listener);
  };
}
