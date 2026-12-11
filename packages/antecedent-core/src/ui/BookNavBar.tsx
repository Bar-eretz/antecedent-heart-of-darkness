import { useState, useRef } from 'preact/hooks';
import type { BookNavBarProps } from './types';

export function BookNavBar(props: BookNavBarProps) {
  const [openMenu, setOpenMenu] = useState<'none' | 'auto' | 'type' | 'audio' | 'save'>('none');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleMenu = (name: 'auto' | 'type' | 'audio' | 'save') => {
    setOpenMenu((prev) => (prev === name ? 'none' : name));
  };

  return (
    <header class="aw-navbar" role="banner">
      <div class="aw-nav-left">
        <span class="aw-colophon" title="Antecedent Works">
          {props.imprint ?? 'ANTECEDENT WORKS'}
        </span>
        <span class="aw-sep">·</span>
        <button
          type="button"
          class="aw-btn aw-btn-chapter"
          onClick={props.onOpenChapterSkip}
          title="Chapters & Passages (Skip freely)"
        >
          <span class="aw-mono">{props.currentScene.id}</span>
          <span class="aw-scene-title">{props.currentScene.title}</span>
          <span class="aw-caret">▾</span>
        </button>
      </div>

      <div class="aw-nav-center" aria-label="Cartographic progress">
        <div class="aw-thread-track">
          <div
            class="aw-thread-fill"
            style={{ width: `${Math.round(props.totalProgress * 100)}%` }}
          />
          {props.scenes
            .filter((s) => !s.locked || props.unlockedFull)
            .map((s, idx, arr) => {
              const pct = arr.length > 1 ? (idx / (arr.length - 1)) * 100 : 0;
              const active = s.id === props.currentScene.id;
              return (
                <span
                  key={s.id}
                  class={`aw-thread-node ${active ? 'is-active' : ''} ${s.mode === 'river' ? 'is-river' : ''}`}
                  style={{ left: `${pct}%` }}
                  title={`${s.id} — ${s.title}`}
                />
              );
            })}
        </div>
        <span class="aw-mono aw-pct">{Math.round(props.totalProgress * 100)}%</span>
      </div>

      <div class="aw-nav-right">
        <div class="aw-popover-anchor">
          <button
            type="button"
            class={`aw-btn ${props.reader.autoReadEnabled ? 'is-on' : ''}`}
            onClick={props.onToggleAutoRead}
            title="Auto-Read (A)"
          >
            {props.reader.autoReadEnabled ? 'Auto-Read On' : 'Auto-Read'}
          </button>
          <button
            type="button"
            class="aw-btn aw-btn-icon"
            onClick={() => toggleMenu('auto')}
            title="Auto-Read Speed"
            aria-label="Auto-Read Speed"
          >
            <span class="aw-mono">{props.reader.autoReadWpm}</span>
          </button>
          {openMenu === 'auto' && (
            <div class="aw-popover" role="dialog" aria-label="Auto-Read Speed">
              <div class="aw-pop-row">
                <label class="aw-mono">Pace: {props.reader.autoReadWpm} WPM</label>
                <input
                  type="range"
                  min={120}
                  max={360}
                  step={15}
                  value={props.reader.autoReadWpm}
                  onInput={(e) =>
                    props.onChangeWpm(Number((e.target as HTMLInputElement).value))
                  }
                />
              </div>
              <p class="aw-pop-hint">
                Like a book — skip, pause, or read at your own speed at any moment.
              </p>
            </div>
          )}
        </div>

        {props.currentScene.mode === 'river' && (
          <button
            type="button"
            class={`aw-btn ${props.reader.autoPilotEnabled ? 'is-on' : ''}`}
            onClick={props.onToggleAutoPilot}
            title="Auto-Pilot Helm (P)"
          >
            {props.reader.autoPilotEnabled ? 'Auto-Pilot' : 'Manual Helm'}
          </button>
        )}

        <button
          type="button"
          class={`aw-btn ${props.reader.pureBookView ? 'is-on' : ''}`}
          onClick={props.onTogglePureBookView}
          title={props.bookViewLabel ?? 'Pure Book View (B)'}
        >
          {props.bookViewLabel ?? 'Book View'}
        </button>

        <button
          type="button"
          class="aw-btn"
          onClick={props.onOpenMarginalia}
          title="Historical Marginalia & Field Notes"
        >
          Marginalia <span class="aw-badge">{props.discoveredMarginaliaCount}</span>
        </button>

        <div class="aw-popover-anchor">
          <button
            type="button"
            class="aw-btn"
            onClick={() => toggleMenu('type')}
            title="Typography & Contrast"
          >
            Aa
          </button>
          {openMenu === 'type' && (
            <div class="aw-popover" role="dialog" aria-label="Reading Settings">
              <div class="aw-pop-row">
                <label class="aw-mono">Text Size: {props.reader.fontSizePx}px</label>
                <input
                  type="range"
                  min={16}
                  max={26}
                  step={1}
                  value={props.reader.fontSizePx}
                  onInput={(e) =>
                    props.onUpdateReader({
                      fontSizePx: Number((e.target as HTMLInputElement).value),
                    })
                  }
                />
              </div>
              <label class="aw-check">
                <input
                  type="checkbox"
                  checked={props.reader.highContrastProse}
                  onChange={(e) =>
                    props.onUpdateReader({
                      highContrastProse: (e.target as HTMLInputElement).checked,
                    })
                  }
                />
                <span>High-Contrast Prose Lock</span>
              </label>
              <label class="aw-check">
                <input
                  type="checkbox"
                  checked={props.reader.dyslexiaFont}
                  onChange={(e) =>
                    props.onUpdateReader({
                      dyslexiaFont: (e.target as HTMLInputElement).checked,
                    })
                  }
                />
                <span>Clean Sans-Serif Prose</span>
              </label>
            </div>
          )}
        </div>

        <div class="aw-popover-anchor">
          <button
            type="button"
            class={`aw-btn ${props.audio.muted ? '' : 'is-on'}`}
            onClick={() => toggleMenu('audio')}
            title="Soundscape Mixer (M)"
          >
            {props.audio.muted ? 'Muted' : 'Sound'}
          </button>
          {openMenu === 'audio' && (
            <div class="aw-popover" role="dialog" aria-label="Audio Settings">
              <div class="aw-pop-row">
                <label class="aw-mono">
                  Volume: {Math.round(props.audio.masterVolume * 100)}%
                </label>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={props.audio.masterVolume}
                  onInput={(e) =>
                    props.onUpdateAudio({
                      masterVolume: Number((e.target as HTMLInputElement).value),
                    })
                  }
                />
              </div>
              <label class="aw-check">
                <input
                  type="checkbox"
                  checked={props.audio.muted}
                  onChange={(e) =>
                    props.onUpdateAudio({
                      muted: (e.target as HTMLInputElement).checked,
                    })
                  }
                />
                <span>Mute All Audio</span>
              </label>
              <label class="aw-check">
                <input
                  type="checkbox"
                  checked={props.audio.quietReadingMode}
                  onChange={(e) =>
                    props.onUpdateAudio({
                      quietReadingMode: (e.target as HTMLInputElement).checked,
                    })
                  }
                />
                <span>Quiet Reading Focus (-18dB)</span>
              </label>
            </div>
          )}
        </div>

        <div class="aw-popover-anchor">
          <button
            type="button"
            class="aw-btn"
            onClick={() => toggleMenu('save')}
            title="Save / Load / Edition"
          >
            Save
          </button>
          {openMenu === 'save' && (
            <div class="aw-popover aw-popover-right" role="dialog" aria-label="Save and Edition">
              <button type="button" class="aw-menu-item" onClick={() => { props.onExportSave(); setOpenMenu('none'); }}>
                Export Bookmark (.json)
              </button>
              <button type="button" class="aw-menu-item" onClick={() => fileInputRef.current?.click()}>
                Import Bookmark (.json)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = (e.target as HTMLInputElement).files?.[0];
                  if (file) props.onImportSave(file);
                  setOpenMenu('none');
                }}
              />
              <button
                type="button"
                class="aw-menu-item"
                onClick={() => {
                  props.onOpenUnlockModal();
                  setOpenMenu('none');
                }}
              >
                {props.unlockedFull ? 'Edition: Full Unlocked' : 'Edition: Part I Free Preview'}
              </button>
              <button
                type="button"
                class="aw-menu-item is-danger"
                onClick={() => {
                  props.onResetProgress();
                  setOpenMenu('none');
                }}
              >
                Return to Cover (Reset)
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
