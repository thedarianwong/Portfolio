// Sound on or off (FR-21). Like the mode, the choice lives in sessionStorage: kept for the tab, gone on close.
// The site starts muted; only an explicit unmute is stored as '0'.

export const MUTE_KEY = 'hall:muted';

type StoreRead = Pick<Storage, 'getItem'>;
type StoreWrite = Pick<Storage, 'setItem'>;

function safeSession(): Storage | undefined {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
}

/** Muted unless the visitor unmuted in this tab. Storage can throw; then the default holds. */
export function readMuted(storage: StoreRead | undefined = safeSession()): boolean {
  try {
    return storage?.getItem(MUTE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function storeMuted(muted: boolean, storage: StoreWrite | undefined = safeSession()): void {
  try {
    storage?.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Not remembered; the visit still works.
  }
}
