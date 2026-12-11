import type { PassageChunk, SceneDef } from '../types';

export class VerbatimEngine {
  private passages: PassageChunk[];
  private byId: Map<string, PassageChunk>;
  private indexById: Map<string, number>;
  private scenes: SceneDef[];

  constructor(passages: PassageChunk[], scenes: SceneDef[]) {
    this.passages = passages;
    this.scenes = scenes;
    this.byId = new Map();
    this.indexById = new Map();
    passages.forEach((p, idx) => {
      this.byId.set(p.id, p);
      this.indexById.set(p.id, idx);
    });
  }

  getAllPassages(): PassageChunk[] {
    return this.passages;
  }

  getScenes(): SceneDef[] {
    return this.scenes;
  }

  getScene(sceneId: string): SceneDef | undefined {
    return this.scenes.find((s) => s.id === sceneId);
  }

  getPassage(id: string): PassageChunk | undefined {
    return this.byId.get(id);
  }

  getPassageIndex(id: string): number {
    return this.indexById.get(id) ?? 0;
  }

  getPassagesForScene(sceneId: string): PassageChunk[] {
    const scene = this.getScene(sceneId);
    if (!scene) return [];
    const startIdx = this.indexById.get(scene.startPassageId);
    const endIdx = this.indexById.get(scene.endPassageId);
    if (startIdx === undefined || endIdx === undefined) return [];
    return this.passages.slice(startIdx, endIdx + 1);
  }

  getSceneProgressForPassage(sceneId: string, passageId: string): number {
    const list = this.getPassagesForScene(sceneId);
    if (list.length <= 1) return 0;
    const pos = list.findIndex((p) => p.id === passageId);
    if (pos <= 0) return 0;
    return pos / (list.length - 1);
  }

  getPassageAtSceneProgress(sceneId: string, t: number): PassageChunk | undefined {
    const list = this.getPassagesForScene(sceneId);
    if (list.length === 0) return undefined;
    const clamped = Math.max(0, Math.min(1, t));
    const idx = Math.round(clamped * (list.length - 1));
    return list[idx];
  }

  getSceneForPassage(passageId: string): SceneDef | undefined {
    const idx = this.indexById.get(passageId);
    if (idx === undefined) return undefined;
    return this.scenes.find((s) => {
      const a = this.indexById.get(s.startPassageId);
      const b = this.indexById.get(s.endPassageId);
      return a !== undefined && b !== undefined && idx >= a && idx <= b;
    });
  }

  getTotalProgress(passageId: string): number {
    if (this.passages.length <= 1) return 0;
    const idx = this.getPassageIndex(passageId);
    return idx / (this.passages.length - 1);
  }
}
