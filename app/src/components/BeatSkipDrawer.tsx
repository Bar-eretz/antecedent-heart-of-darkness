import type { LockedPartRoadmap, StoryBeat } from '../content/part1-beats';

export interface BeatSkipDrawerProps {
  open: boolean;
  beats: StoryBeat[];
  lockedRoadmap: LockedPartRoadmap[];
  currentBeatId: string;
  unlockedFull: boolean;
  onSelectBeat: (beatId: string) => void;
  onRequestUnlock: () => void;
  onClose: () => void;
}

export function BeatSkipDrawer(props: BeatSkipDrawerProps) {
  if (!props.open) return null;

  return (
    <div class="aw-drawer-backdrop" onClick={props.onClose}>
      <aside
        class="aw-drawer aw-drawer-left"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Scene & Beat Navigator"
      >
        <div class="aw-drawer-head">
          <div>
            <div class="aw-eyebrow">EXPEDITION ATLAS · 20 PART I BEATS</div>
            <h2>Scenes &amp; River Passages</h2>
          </div>
          <button type="button" class="aw-close-btn" onClick={props.onClose}>
            ✕
          </button>
        </div>
        <p class="aw-drawer-intro">
          Jump freely to any woodcut tableau or 3D river passage at your own pace.
        </p>

        <div class="aw-drawer-body">
          <section class="aw-part-group">
            <h3 class="aw-part-heading">Part I — Thames to Central Station (Free)</h3>
            <ul class="aw-scene-list">
              {props.beats.map((b) => {
                const active = b.id === props.currentBeatId;
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      class={`aw-scene-item ${active ? 'is-active' : ''}`}
                      onClick={() => {
                        props.onSelectBeat(b.id);
                        props.onClose();
                      }}
                    >
                      <div class="aw-scene-item-top">
                        <span class="aw-mono">BEAT {String(b.order).padStart(2, '0')}</span>
                        <span class={`aw-mode-pill ${b.mode === 'river' ? 'is-river' : ''}`}>
                          {b.mode === 'river' ? '3D RIVER' : 'WOODCUT 3D'}
                        </span>
                      </div>
                      <div class="aw-scene-item-title">{b.title}</div>
                      <div class="aw-scene-item-sub">{b.subtitle}</div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section class="aw-part-group">
            <h3 class="aw-part-heading">Parts II &amp; III — Upriver &amp; Inner Station</h3>
            <ul class="aw-scene-list">
              {props.lockedRoadmap.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    class="aw-scene-item is-locked"
                    onClick={props.onRequestUnlock}
                  >
                    <div class="aw-scene-item-top">
                      <span class="aw-mono">{r.id}</span>
                      <span class={`aw-mode-pill ${r.mode === 'river' ? 'is-river' : ''}`}>
                        {r.mode === 'river' ? '3D RIVER' : 'WOODCUT 3D'}
                      </span>
                    </div>
                    <div class="aw-scene-item-title">{r.title}</div>
                    <div class="aw-scene-item-sub">
                      {props.unlockedFull ? 'Gate 5 Production Queue' : `Full Edition · ${r.subtitle}`}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </aside>
    </div>
  );
}
