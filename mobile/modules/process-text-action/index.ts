import { NativeModule, requireNativeModule } from 'expo';

/** Initial props Android passes to the "Translate with Mixora" sheet. */
export type ProcessTextProps = {
  text: string;
  /** False when the user selected text they were editing (e.g. typing a message). */
  readOnly: boolean;
  /** Opened from the "Translate copied text" tile: read the clipboard instead. */
  fromClipboard?: boolean;
};

declare class NativeProcessTextAction extends NativeModule {
  replaceText(text: string): boolean;
  closeProcessText(): boolean;
  setSystemBarsDark?(dark: boolean): boolean;
}

const ProcessTextAction = requireNativeModule<NativeProcessTextAction>('ProcessTextAction');

/** Replaces the selection in the other app with `text` and closes the sheet. */
export function replaceText(text: string): boolean {
  return ProcessTextAction.replaceText(text);
}

/**
 * Matches the system bars to the app's theme. A no-op on builds made before
 * this native function existed.
 */
export function setSystemBarsDark(dark: boolean): void {
  ProcessTextAction.setSystemBarsDark?.(dark);
}

/** Closes the sheet without changing anything in the other app. */
export function closeProcessText(): boolean {
  return ProcessTextAction.closeProcessText();
}
