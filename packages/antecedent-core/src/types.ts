export type SceneMode = 'folio' | 'river';

export interface PassageChunk {
  id: string;
  part: number;
  index: number;
  html: string;
  plainText: string;
  wordCount: number;
}

export interface VantageAnchor {
  id: string;
  label: string;
  subtitle: string;
  triggerPassageId: string;
  position: [number, number, number];
  lookAt: [number, number, number];
  fov?: number;
  darkness: number;
  accentStrength?: number;
  loupeHint?: string;
}

export interface CharacterCue {
  id: string;
  characterId: string;
  name: string;
  role: string;
  side: 'left' | 'right';
  startPassageId: string;
  endPassageId: string;
  portraitSrc: string;
  caption?: string;
}

export interface ContradictionThread {
  id: string;
  passageId: string;
  phrase: string;
  exhibitTitle: string;
  exhibitText: string;
  exhibitSource: string;
}

export interface MarginaliaNote {
  id: string;
  code: string;
  sceneId: string;
  passageId: string;
  title: string;
  body: string;
  sourceNote: string;
}

export interface SceneDef {
  id: string;
  part: 1 | 2 | 3;
  order: number;
  title: string;
  subtitle: string;
  mode: SceneMode;
  startPassageId: string;
  endPassageId: string;
  darknessStart: number;
  darknessEnd: number;
  audioRegion: string;
  locked?: boolean;
  anchors?: VantageAnchor[];
  characterCues?: CharacterCue[];
  contradictions?: ContradictionThread[];
  marginaliaIds?: string[];
  mapStage?: 1 | 2 | 3 | 4;
}

export interface ReaderSettings {
  fontSizePx: number;
  dyslexiaFont: boolean;
  highContrastProse: boolean;
  pureBookView: boolean;
  autoReadEnabled: boolean;
  autoReadWpm: number;
  autoPilotEnabled: boolean;
}

export interface AudioSettings {
  masterVolume: number;
  muted: boolean;
  quietReadingMode: boolean;
}

export interface SaveState {
  version: number;
  currentSceneId: string;
  currentPassageId: string;
  riverLegT: number;
  discoveredMarginalia: string[];
  discoveredThreads: string[];
  discoveredLandmarks: string[];
  unlockedFull: boolean;
  reader: ReaderSettings;
  audio: AudioSettings;
  updatedAt: string;
}
