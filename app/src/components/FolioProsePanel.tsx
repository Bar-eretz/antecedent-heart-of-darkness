import { useEffect, useRef, useState } from 'preact/hooks';
import type {
  ContradictionThread,
  MarginaliaNote,
  PassageChunk,
  ReaderSettings,
  SceneDef,
} from '@antecedent/core';

export interface FolioProsePanelProps {
  scene: SceneDef;
  passages: PassageChunk[];
  currentPassageId: string;
  reader: ReaderSettings;
  marginalia: MarginaliaNote[];
  threads: ContradictionThread[];
  discoveredThreadIds: string[];
  onSelectPassage: (id: string) => void;
  onDiscoverThread: (thread: ContradictionThread) => void;
  onOpenMarginaliaNote: (note: MarginaliaNote) => void;
  onAdvanceScene: () => void;
  hasNextScene: boolean;
}

export function FolioProsePanel(props: FolioProsePanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const paraRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [activeExhibit, setActiveExhibit] = useState<ContradictionThread | null>(null);
  const [activeNote, setActiveNote] = useState<MarginaliaNote | null>(null);

  // Scroll smoothly to active passage when changed externally (Skip / Auto-Read)
  useEffect(() => {
    const el = paraRefs.current[props.currentPassageId];
    if (el && scrollRef.current) {
      const container = scrollRef.current;
      const top = el.offsetTop - container.clientHeight * 0.25;
      if (Math.abs(container.scrollTop - top) > 48) {
        container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }
    }
  }, [props.currentPassageId]);

  const renderParagraphHtml = (p: PassageChunk) => {
    const thread = props.threads.find((t) => t.passageId === p.id);
    if (!thread) {
      return <span dangerouslySetInnerHTML={{ __html: p.html }} />;
    }
    const idx = p.plainText.toLowerCase().indexOf(thread.phrase.toLowerCase());
    if (idx === -1) {
      return <span dangerouslySetInnerHTML={{ __html: p.html }} />;
    }
    // Split cleanly around the exact phrase for interactive contradiction threading without altering any words
    const before = p.plainText.slice(0, idx);
    const exact = p.plainText.slice(idx, idx + thread.phrase.length);
    const after = p.plainText.slice(idx + thread.phrase.length);
    const seen = props.discoveredThreadIds.includes(thread.id);

    return (
      <span>
        {before}
        <button
          type="button"
          class={`aw-thread-link ${seen ? 'is-seen' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setActiveExhibit(thread);
            props.onDiscoverThread(thread);
          }}
          title="Inspect Contradiction Thread in Case-Book"
        >
          {exact}
        </button>
        {after}
      </span>
    );
  };

  return (
    <section
      class={`aw-prose-column ${props.reader.highContrastProse ? 'is-high-contrast' : ''} ${props.reader.dyslexiaFont ? 'is-sans' : ''}`}
      style={{ '--aw-prose-size': `${props.reader.fontSizePx}px` } as Record<string, string>}
      aria-label="Verbatim Conrad Prose"
    >
      <div class="aw-folio-head">
        <div class="aw-eyebrow">PART {props.scene.part} · SCENE {props.scene.id}</div>
        <h1>{props.scene.title}</h1>
        <p class="aw-folio-sub">{props.scene.subtitle}</p>
        <div class="aw-double-rule" />
      </div>

      {activeExhibit && (
        <div class="aw-inline-card" role="status">
          <div class="aw-inline-card-head">
            <span class="aw-mono">CONTRADICTION THREAD · {activeExhibit.exhibitSource}</span>
            <button type="button" onClick={() => setActiveExhibit(null)}>✕</button>
          </div>
          <strong>{activeExhibit.exhibitTitle}</strong>
          <p>{activeExhibit.exhibitText}</p>
        </div>
      )}

      {activeNote && (
        <div class="aw-inline-card" role="status">
          <div class="aw-inline-card-head">
            <span class="aw-mono">HISTORICAL MARGINALIA {activeNote.code}</span>
            <button type="button" onClick={() => setActiveNote(null)}>✕</button>
          </div>
          <strong>{activeNote.title}</strong>
          <p>{activeNote.body}</p>
          <span class="aw-note-source">{activeNote.sourceNote}</span>
        </div>
      )}

      <div class="aw-prose-scroll" ref={scrollRef}>
        {props.passages.map((p) => {
          const isCurrent = p.id === props.currentPassageId;
          const note = props.marginalia.find((m) => m.passageId === p.id);
          return (
            <div
              key={p.id}
              ref={(el) => {
                paraRefs.current[p.id] = el;
              }}
              class={`aw-para ${isCurrent ? 'is-current' : ''}`}
              onClick={() => props.onSelectPassage(p.id)}
            >
              {note && (
                <button
                  type="button"
                  class="aw-margin-sigil"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveNote(note);
                    props.onOpenMarginaliaNote(note);
                  }}
                  title={`Historical Marginalia ${note.code}: ${note.title}`}
                >
                  {note.code}
                </button>
              )}
              <p>{renderParagraphHtml(p)}</p>
            </div>
          );
        })}

        <div class="aw-scene-footer">
          <div class="aw-double-rule" />
          {props.hasNextScene ? (
            <button type="button" class="aw-primary-btn" onClick={props.onAdvanceScene}>
              Continue to Next Passage →
            </button>
          ) : (
            <button type="button" class="aw-primary-btn" onClick={props.onAdvanceScene}>
              End of Part I — Open Full Edition Gate →
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
