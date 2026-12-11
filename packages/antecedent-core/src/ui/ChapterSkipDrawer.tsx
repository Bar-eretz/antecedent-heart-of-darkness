import type { SceneDef } from '../types';

export interface ChapterSkipDrawerProps {
  open: boolean;
  scenes: SceneDef[];
  currentSceneId: string;
  unlockedFull: boolean;
  onSelectScene: (sceneId: string) => void;
  onRequestUnlock: () => void;
  onClose: () => void;
}

export function ChapterSkipDrawer(props: ChapterSkipDrawerProps) {
  if (!props.open) return null;

  const parts: Array<1 | 2 | 3> = [1, 2, 3];
  const partTitles: Record<1 | 2 | 3, string> = {
    1: 'Part I — Thames, Brussels & The Stations (Free Preview)',
    2: 'Part II — Going Up That River',
    3: 'Part III — The Inner Station & The Thames Coda',
  };

  return (
    <div class="aw-drawer-backdrop" onClick={props.onClose}>
      <aside
        class="aw-drawer aw-drawer-left"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Chapter & Passage Navigator"
      >
        <div class="aw-drawer-head">
          <div>
            <div class="aw-eyebrow">FOLIO INDEX</div>
            <h2>Chapters &amp; River Passages</h2>
          </div>
          <button type="button" class="aw-close-btn" onClick={props.onClose}>
            ✕
          </button>
        </div>
        <p class="aw-drawer-intro">
          Skip freely to any station or river passage at your own pace.
        </p>

        <div class="aw-drawer-body">
          {parts.map((partNum) => {
            const list = props.scenes.filter((s) => s.part === partNum);
            return (
              <section key={partNum} class="aw-part-group">
                <h3 class="aw-part-heading">{partTitles[partNum]}</h3>
                <ul class="aw-scene-list">
                  {list.map((scene) => {
                    const locked = Boolean(scene.locked && !props.unlockedFull);
                    const active = scene.id === props.currentSceneId;
                    return (
                      <li key={scene.id}>
                        <button
                          type="button"
                          class={`aw-scene-item ${active ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
                          onClick={() => {
                            if (locked) {
                              props.onRequestUnlock();
                            } else {
                              props.onSelectScene(scene.id);
                              props.onClose();
                            }
                          }}
                        >
                          <div class="aw-scene-item-top">
                            <span class="aw-mono">{scene.id}</span>
                            <span class={`aw-mode-pill ${scene.mode === 'river' ? 'is-river' : ''}`}>
                              {scene.mode === 'river' ? '3D RIVER' : '3D FOLIO'}
                            </span>
                          </div>
                          <div class="aw-scene-item-title">{scene.title}</div>
                          <div class="aw-scene-item-sub">
                            {locked ? 'Unlocks with Full Edition (Parts II–III)' : scene.subtitle}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
