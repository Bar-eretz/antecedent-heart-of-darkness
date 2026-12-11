import { useState, useEffect } from 'preact/hooks';
import type { CharacterCue } from '@antecedent/core';

export interface CharacterStageProps {
  cue: CharacterCue | null;
  darkness: number;
}

export function CharacterStage({ cue, darkness }: CharacterStageProps) {
  const [hidden, setHidden] = useState(false);
  const [prevSrc, setPrevSrc] = useState<string | null>(null);
  const [currSrc, setCurrSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!cue) {
      setCurrSrc(null);
      return;
    }
    setHidden(false);
    if (cue.portraitSrc !== currSrc) {
      setPrevSrc(currSrc);
      setCurrSrc(cue.portraitSrc);
    }
  }, [cue?.portraitSrc]);

  if (!cue || !currSrc) return null;

  // Slightly darken paper tint inside the portrait as uDarkness rises so it blends into the 3D woodcut
  const brightness = Math.max(0.74, 1 - darkness * 0.28);
  const contrast = 1.04 + darkness * 0.14;

  if (hidden) {
    return (
      <button
        type="button"
        class="aw-char-restore"
        onClick={() => setHidden(false)}
        title={`Show woodcut portrait: ${cue.name}`}
      >
        Portrait: {cue.name}
      </button>
    );
  }

  return (
    <div
      class={`aw-char-stage is-${cue.side}`}
      aria-live="polite"
      aria-label={`${cue.name}, ${cue.role}`}
    >
      <div class="aw-char-frame">
        {prevSrc && prevSrc !== currSrc && (
          <img
            src={prevSrc}
            alt=""
            class="aw-char-img is-fading-out"
            style={{ filter: `brightness(${brightness}) contrast(${contrast})` }}
          />
        )}
        <img
          key={currSrc}
          src={currSrc}
          alt={`${cue.name} woodcut portrait`}
          class="aw-char-img is-entering"
          style={{ filter: `brightness(${brightness}) contrast(${contrast})` }}
        />
        <div class="aw-char-plate">
          <div class="aw-char-meta">
            <span class="aw-char-name">{cue.name}</span>
            <span class="aw-char-role">{cue.role}</span>
          </div>
          <button
            type="button"
            class="aw-char-hide"
            onClick={() => setHidden(true)}
            title="Tuck portrait aside"
          >
            ✕
          </button>
          {cue.caption && <p class="aw-char-caption">{cue.caption}</p>}
        </div>
      </div>
    </div>
  );
}
