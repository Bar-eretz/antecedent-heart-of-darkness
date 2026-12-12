import { useState } from 'preact/hooks';
import type { ContradictionThread, MarginaliaNote, ReaderSettings } from '@antecedent/core';
import type { BeatCard, StoryBeat } from '../content/part1-beats';

export interface BookplateCaptionProps {
  beat: StoryBeat;
  card: BeatCard;
  cardIndex: number;
  totalCards: number;
  totalBeats: number;
  reader: ReaderSettings;
  marginalia?: MarginaliaNote;
  contradiction?: ContradictionThread;
  canGoBack: boolean;
  isFinalCard: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpenUnabridged: () => void;
  onRecordMarginalia: (id: string) => void;
  onRecordThread: (id: string) => void;
}

export function BookplateCaption(props: BookplateCaptionProps) {
  const [openExhibit, setOpenExhibit] = useState<'none' | 'marginalia' | 'contradiction'>('none');

  const handleToggle = (kind: 'marginalia' | 'contradiction') => {
    if (kind === 'marginalia' && props.marginalia) {
      props.onRecordMarginalia(props.marginalia.id);
    }
    if (kind === 'contradiction' && props.contradiction) {
      props.onRecordThread(props.contradiction.id);
    }
    setOpenExhibit((prev) => (prev === kind ? 'none' : kind));
  };

  return (
    <div class="aw-caption-wrap">
      {openExhibit === 'marginalia' && props.marginalia && (
        <div class="aw-exhibit-pop" role="status">
          <div class="aw-exhibit-head">
            <span class="aw-mono">HISTORICAL MARGINALIA {props.marginalia.code}</span>
            <button type="button" onClick={() => setOpenExhibit('none')}>✕</button>
          </div>
          <strong>{props.marginalia.title}</strong>
          <p>{props.marginalia.body}</p>
          <span class="aw-note-source">{props.marginalia.sourceNote}</span>
        </div>
      )}

      {openExhibit === 'contradiction' && props.contradiction && (
        <div class="aw-exhibit-pop" role="status">
          <div class="aw-exhibit-head">
            <span class="aw-mono">CASE-BOOK EXHIBIT · {props.contradiction.exhibitSource}</span>
            <button type="button" onClick={() => setOpenExhibit('none')}>✕</button>
          </div>
          <strong>{props.contradiction.exhibitTitle}</strong>
          <p>{props.contradiction.exhibitText}</p>
        </div>
      )}

      <article
        class={`aw-bookplate-card ${props.reader.highContrastProse ? 'is-high-contrast' : ''} ${props.reader.dyslexiaFont ? 'is-sans' : ''}`}
        style={{ '--aw-prose-size': `${props.reader.fontSizePx}px` } as Record<string, string>}
      >
        <div class="aw-bookplate-top">
          <div class="aw-bookplate-meta">
            <span class="aw-mono aw-beat-pill">
              BEAT {props.beat.order}/{props.totalBeats} · {props.beat.mode === 'river' ? '3D RIVER' : 'WOODCUT'}
            </span>
            <span class="aw-bookplate-title">{props.beat.title}</span>
          </div>
          <div class="aw-bookplate-badges">
            {props.marginalia && (
              <button
                type="button"
                class={`aw-chip-btn ${openExhibit === 'marginalia' ? 'is-active' : ''}`}
                onClick={() => handleToggle('marginalia')}
                title={props.marginalia.title}
              >
                {props.marginalia.code} Note
              </button>
            )}
            {props.contradiction && (
              <button
                type="button"
                class={`aw-chip-btn is-red ${openExhibit === 'contradiction' ? 'is-active' : ''}`}
                onClick={() => handleToggle('contradiction')}
                title="Open Contradiction Exhibit"
              >
                Exhibit
              </button>
            )}
            <button
              type="button"
              class="aw-chip-btn"
              onClick={props.onOpenUnabridged}
              title="Read Conrad's Unabridged Original Chapter"
            >
              Unabridged
            </button>
          </div>
        </div>

        {(props.card.speaker || props.card.characterCue) && (
          <div class="aw-speaker-tag">
            <span>{props.card.speaker ?? props.card.characterCue?.name}</span>
            {props.card.characterCue?.role && (
              <span class="aw-speaker-role"> · {props.card.characterCue.role}</span>
            )}
          </div>
        )}

        <p class="aw-bookplate-text">{props.card.text}</p>

        <div class="aw-bookplate-foot">
          <div class="aw-card-dots">
            {Array.from({ length: props.totalCards }).map((_, idx) => (
              <span
                key={idx}
                class={`aw-dot ${idx === props.cardIndex ? 'is-active' : ''}`}
              />
            ))}
          </div>
          <div class="aw-bookplate-nav">
            <button
              type="button"
              class="aw-btn"
              disabled={!props.canGoBack}
              onClick={() => {
                setOpenExhibit('none');
                props.onPrev();
              }}
            >
              ← Back
            </button>
            <button
              type="button"
              class="aw-primary-btn aw-btn-sm"
              onClick={() => {
                setOpenExhibit('none');
                props.onNext();
              }}
            >
              {props.isFinalCard ? 'End of Part I Gate →' : 'Continue →'}
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
