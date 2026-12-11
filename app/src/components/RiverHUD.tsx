import { useState } from 'preact/hooks';
import type { PassageChunk, ReaderSettings, SceneDef } from '@antecedent/core';
import type { RiverTelemetry } from '../woodcut3d/WoodcutEngine';

export interface RiverHUDProps {
  scene: SceneDef;
  passages: PassageChunk[];
  currentPassageId: string;
  reader: ReaderSettings;
  telemetry: RiverTelemetry;
  leadLineReport: string | null;
  onSelectPassage: (id: string) => void;
  onNextPassage: () => void;
  onPrevPassage: () => void;
  onSoundLeadLine: () => void;
  onPullWhistle: () => void;
  onToggleSpyglass: (active: boolean) => void;
  onToggleAutoPilot: () => void;
  onSteer: (rudder: number) => void;
  onThrottle: (val: number) => void;
  onPullCapstan: () => void;
  onAdvanceScene: () => void;
}

export function RiverHUD(props: RiverHUDProps) {
  const [expanded, setExpanded] = useState(false);
  const [spyglass, setSpyglass] = useState(false);

  const currIdx = Math.max(
    0,
    props.passages.findIndex((p) => p.id === props.currentPassageId)
  );
  const currentPassage = props.passages[currIdx] ?? props.passages[0];
  const isAtEnd = currIdx >= props.passages.length - 1;

  return (
    <div class="aw-river-hud">
      {props.telemetry.hoveredLandmark && (
        <div class="aw-landmark-pill" role="status">
          <span class="aw-mono">SPYGLASS CONTACT</span>
          <strong>{props.telemetry.hoveredLandmark.title}</strong>
          <p>{props.telemetry.hoveredLandmark.note}</p>
        </div>
      )}

      {/* Vellum Verbatim Prose Ribbon */}
      <aside
        class={`aw-vellum-ribbon ${expanded ? 'is-expanded' : ''} ${props.reader.highContrastProse ? 'is-high-contrast' : ''} ${props.reader.dyslexiaFont ? 'is-sans' : ''}`}
        style={{ '--aw-prose-size': `${props.reader.fontSizePx}px` } as Record<string, string>}
      >
        <div class="aw-ribbon-head">
          <div>
            <span class="aw-mono">
              {props.scene.id} · {currIdx + 1}/{props.passages.length}
            </span>
            <strong>{props.scene.title}</strong>
          </div>
          <button
            type="button"
            class="aw-btn"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'Compact' : 'Full Text'}
          </button>
        </div>

        <div class="aw-ribbon-body">
          {expanded ? (
            props.passages.map((p) => (
              <p
                key={p.id}
                class={`aw-ribbon-para ${p.id === props.currentPassageId ? 'is-current' : ''}`}
                onClick={() => props.onSelectPassage(p.id)}
                dangerouslySetInnerHTML={{ __html: p.html }}
              />
            ))
          ) : (
            currentPassage && (
              <p
                class="aw-ribbon-para is-current"
                dangerouslySetInnerHTML={{ __html: currentPassage.html }}
              />
            )
          )}
        </div>

        <div class="aw-ribbon-foot">
          <button
            type="button"
            class="aw-btn"
            disabled={currIdx === 0}
            onClick={props.onPrevPassage}
          >
            ← Prev
          </button>
          {!isAtEnd ? (
            <button type="button" class="aw-primary-btn" onClick={props.onNextPassage}>
              Advance Passage →
            </button>
          ) : (
            <button type="button" class="aw-primary-btn" onClick={props.onAdvanceScene}>
              Arrive at Station →
            </button>
          )}
        </div>
      </aside>

      {/* Diegetic Engraved Helm Controls */}
      <div class={`aw-helm-panel ${props.reader.autoPilotEnabled ? 'is-autopilot' : ''}`}>
        <div class="aw-helm-gauges">
          <div class="aw-gauge">
            <span class="aw-mono">SOUNDING</span>
            <strong>{props.leadLineReport ?? props.telemetry.fathoms}</strong>
          </div>
          <div class="aw-gauge">
            <span class="aw-mono">HELM</span>
            <strong>{props.reader.autoPilotEnabled ? 'AUTO-PILOT' : 'MANUAL (A/D)'}</strong>
          </div>
        </div>

        <div class="aw-helm-actions">
          <button
            type="button"
            class={`aw-brass-btn ${spyglass ? 'is-active' : ''}`}
            onClick={() => {
              const next = !spyglass;
              setSpyglass(next);
              props.onToggleSpyglass(next);
            }}
            title="Toggle Brass Spyglass"
          >
            Spyglass
          </button>
          <button
            type="button"
            class="aw-brass-btn"
            onClick={props.onSoundLeadLine}
            title="Cast Lead-Line (E)"
          >
            Lead-Line
          </button>
          <button
            type="button"
            class="aw-brass-btn"
            onClick={props.onPullWhistle}
            title="Pull Steam Whistle (F)"
          >
            Whistle
          </button>
          {props.scene.id === 'I.4' && (
            <button
              type="button"
              class="aw-brass-btn"
              onClick={props.onPullCapstan}
              title="Heave Capstan Winch"
            >
              Heave Capstan ({Math.round(props.telemetry.capstanProgress * 100)}%)
            </button>
          )}
          <button
            type="button"
            class={`aw-brass-btn ${props.reader.autoPilotEnabled ? 'is-active' : ''}`}
            onClick={props.onToggleAutoPilot}
          >
            {props.reader.autoPilotEnabled ? 'Take Helm' : 'Auto-Pilot'}
          </button>
        </div>

        {!props.reader.autoPilotEnabled && (
          <div class="aw-manual-steer">
            <button type="button" class="aw-brass-btn" onClick={() => props.onSteer(-0.65)}>
              ◀ Port
            </button>
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.05}
              value={props.telemetry.throttle}
              onInput={(e) => props.onThrottle(Number((e.target as HTMLInputElement).value))}
              aria-label="Boiler Throttle"
            />
            <button type="button" class="aw-brass-btn" onClick={() => props.onSteer(0.65)}>
              Starboard ▶
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
