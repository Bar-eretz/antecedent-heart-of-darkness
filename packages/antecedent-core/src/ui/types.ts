import type { AudioSettings, ReaderSettings, SceneDef } from '../types';

export interface BookNavBarProps {
  title: string;
  imprint?: string;
  bookViewLabel?: string;
  scenes: SceneDef[];
  currentScene: SceneDef;
  totalProgress: number;
  discoveredMarginaliaCount: number;
  reader: ReaderSettings;
  audio: AudioSettings;
  unlockedFull: boolean;
  onOpenChapterSkip: () => void;
  onOpenMarginalia: () => void;
  onToggleAutoRead: () => void;
  onChangeWpm: (wpm: number) => void;
  onToggleAutoPilot: () => void;
  onTogglePureBookView: () => void;
  onUpdateReader: (patch: Partial<ReaderSettings>) => void;
  onUpdateAudio: (patch: Partial<AudioSettings>) => void;
  onExportSave: () => void;
  onImportSave: (file: File) => void;
  onResetProgress: () => void;
  onOpenUnlockModal: () => void;
}
