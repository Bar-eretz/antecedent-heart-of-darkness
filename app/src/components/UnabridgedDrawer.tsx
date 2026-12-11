import { useEffect, useRef } from 'preact/hooks';
import type { PassageChunk } from '@antecedent/core';

export interface UnabridgedDrawerProps {
  open: boolean;
  passages: PassageChunk[];
  highlightIds: string[];
  beatTitle: string;
  onClose: () => void;
}

export function UnabridgedDrawer(props: UnabridgedDrawerProps) {
  const firstMatchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (props.open && firstMatchRef.current) {
      firstMatchRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [props.open, props.highlightIds[0]]);

  if (!props.open) return null;

  const firstId = props.highlightIds[0];

  return (
    <div class="aw-drawer-backdrop" onClick={props.onClose}>
      <aside
        class="aw-drawer aw-drawer-right aw-drawer-wide"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Unabridged Conrad Part I Text"
      >
        <div class="aw-drawer-head">
          <div>
            <div class="aw-eyebrow">UNABRIDGED ARCHIVE · PART I (14,258 WORDS)</div>
            <h2>{props.beatTitle}</h2>
          </div>
          <button type="button" class="aw-close-btn" onClick={props.onClose}>
            ✕
          </button>
        </div>
        <p class="aw-drawer-intro">
          Complete unmodified text of Conrad’s 1899 Part I. Passages corresponding to the current
          visual beat are highlighted below.
        </p>

        <div class="aw-drawer-body">
          {props.passages.map((p) => {
            const active = props.highlightIds.includes(p.id);
            return (
              <div
                key={p.id}
                ref={p.id === firstId ? firstMatchRef : undefined}
                class={`aw-unabridged-para ${active ? 'is-highlighted' : ''}`}
              >
                <span class="aw-mono aw-para-id">{p.id}</span>
                <p dangerouslySetInnerHTML={{ __html: p.html }} />
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
