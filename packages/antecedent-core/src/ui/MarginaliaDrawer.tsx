import type { ContradictionThread, MarginaliaNote } from '../types';

export interface MarginaliaDrawerProps {
  open: boolean;
  notes: MarginaliaNote[];
  discoveredIds: string[];
  threads: ContradictionThread[];
  discoveredThreadIds: string[];
  landmarks: Array<{ id: string; title: string; note: string }>;
  discoveredLandmarkIds: string[];
  onClose: () => void;
}

export function MarginaliaDrawer(props: MarginaliaDrawerProps) {
  if (!props.open) return null;

  return (
    <div class="aw-drawer-backdrop" onClick={props.onClose}>
      <aside
        class="aw-drawer aw-drawer-right"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Historical Marginalia & Case-Book"
      >
        <div class="aw-drawer-head">
          <div>
            <div class="aw-eyebrow">MARGINALIA &amp; CASE-BOOK</div>
            <h2>Historical &amp; Cartographic Notes</h2>
          </div>
          <button type="button" class="aw-close-btn" onClick={props.onClose}>
            ✕
          </button>
        </div>

        <div class="aw-drawer-body">
          <section class="aw-part-group">
            <h3 class="aw-part-heading">1890 Congo Free State Dossier (§)</h3>
            {props.notes.map((note) => {
              const unlocked = props.discoveredIds.includes(note.id);
              return (
                <article key={note.id} class={`aw-note-card ${unlocked ? 'is-unlocked' : 'is-unseen'}`}>
                  <div class="aw-note-head">
                    <span class="aw-mono">{note.code}</span>
                    <span class="aw-mono">{note.sceneId}</span>
                  </div>
                  <h4>{note.title}</h4>
                  <p>{note.body}</p>
                  <div class="aw-note-source">{note.sourceNote}</div>
                </article>
              );
            })}
          </section>

          {props.discoveredThreadIds.length > 0 && (
            <section class="aw-part-group">
              <h3 class="aw-part-heading">Contradiction Threads</h3>
              {props.threads
                .filter((t) => props.discoveredThreadIds.includes(t.id))
                .map((thread) => (
                  <article key={thread.id} class="aw-note-card is-unlocked">
                    <div class="aw-note-head">
                      <span class="aw-mono">EXHIBITS</span>
                      <span class="aw-mono">{thread.exhibitSource}</span>
                    </div>
                    <h4>“{thread.phrase}”</h4>
                    <p>
                      <strong>{thread.exhibitTitle}:</strong> {thread.exhibitText}
                    </p>
                  </article>
                ))}
            </section>
          )}

          {props.discoveredLandmarkIds.length > 0 && (
            <section class="aw-part-group">
              <h3 class="aw-part-heading">Spyglass &amp; Bearing-Glass Notes</h3>
              {props.landmarks
                .filter((l) => props.discoveredLandmarkIds.includes(l.id))
                .map((lm) => (
                  <article key={lm.id} class="aw-note-card is-unlocked">
                    <h4>{lm.title}</h4>
                    <p>{lm.note}</p>
                  </article>
                ))}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}
