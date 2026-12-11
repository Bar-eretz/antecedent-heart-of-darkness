import type { SaveState } from '../types';

export const DEFAULT_SAVE_STATE = (
  initialSceneId: string,
  initialPassageId: string
): SaveState => ({
  version: 1,
  currentSceneId: initialSceneId,
  currentPassageId: initialPassageId,
  riverLegT: 0,
  discoveredMarginalia: [],
  discoveredThreads: [],
  discoveredLandmarks: [],
  unlockedFull: false,
  reader: {
    fontSizePx: 19,
    dyslexiaFont: false,
    highContrastProse: false,
    pureBookView: false,
    autoReadEnabled: false,
    autoReadWpm: 200,
    autoPilotEnabled: true,
  },
  audio: {
    masterVolume: 0.72,
    muted: false,
    quietReadingMode: false,
  },
  updatedAt: new Date().toISOString(),
});

export class SaveManager {
  private storageKey: string;
  private saveTimer: number | null = null;

  constructor(storageKey: string) {
    this.storageKey = storageKey;
  }

  load(initialSceneId: string, initialPassageId: string): SaveState {
    const fallback = DEFAULT_SAVE_STATE(initialSceneId, initialPassageId);
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      return {
        ...fallback,
        ...parsed,
        reader: { ...fallback.reader, ...(parsed.reader ?? {}) },
        audio: { ...fallback.audio, ...(parsed.audio ?? {}) },
      };
    } catch {
      return fallback;
    }
  }

  saveImmediate(state: SaveState): void {
    try {
      const payload: SaveState = {
        ...state,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // Ignore quota/storage issues in restricted modes
    }
  }

  saveDebounced(state: SaveState, delayMs = 350): void {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
    }
    this.saveTimer = window.setTimeout(() => {
      this.saveImmediate(state);
      this.saveTimer = null;
    }, delayMs);
  }

  exportJson(state: SaveState, filename = 'antecedent-save.json'): void {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async importJsonFile(file: File, fallbackSceneId: string, fallbackPassageId: string): Promise<SaveState> {
    const text = await file.text();
    const parsed = JSON.parse(text) as Partial<SaveState>;
    const fallback = DEFAULT_SAVE_STATE(fallbackSceneId, fallbackPassageId);
    return {
      ...fallback,
      ...parsed,
      reader: { ...fallback.reader, ...(parsed.reader ?? {}) },
      audio: { ...fallback.audio, ...(parsed.audio ?? {}) },
    };
  }

  clear(): void {
    try {
      window.localStorage.removeItem(this.storageKey);
    } catch {
      // ignore
    }
  }
}
