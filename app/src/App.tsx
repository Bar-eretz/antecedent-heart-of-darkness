import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  BookNavBar,
  MarginaliaDrawer,
  SaveManager,
  UnlockGate,
  UnlockGateModal,
  type AudioSettings,
  type ReaderSettings,
  type SaveState,
  type SceneDef,
} from '@antecedent/core';
import {
  CONTRADICTION_THREADS,
  LOCKED_ROADMAP,
  MARGINALIA_NOTES,
  PART_1_BEATS,
  PART_1_PASSAGES,
} from './content/part1-beats';
import { WoodcutEngine, type RiverTelemetry } from './woodcut3d/WoodcutEngine';
import { HodSoundscape } from './audio/hod-soundscape';
import { BookplateCaption } from './components/BookplateCaption';
import { BeatSkipDrawer } from './components/BeatSkipDrawer';
import { UnabridgedDrawer } from './components/UnabridgedDrawer';

const saveManager = new SaveManager('antecedent_hod_v2');

export function App() {
  const initialSave = useMemo(() => saveManager.load('B01', 'b01_1'), []);
  const unlockGate = useMemo(() => new UnlockGate(initialSave.unlockedFull), []);
  const soundscape = useMemo(() => new HodSoundscape(initialSave.audio), []);

  const [showCover, setShowCover] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>(initialSave);
  const [beatSkipOpen, setBeatSkipOpen] = useState(false);
  const [marginaliaOpen, setMarginaliaOpen] = useState(false);
  const [unabridgedOpen, setUnabridgedOpen] = useState(false);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);

  const [loupeActive, setLoupeActive] = useState(false);
  const [spyglass, setSpyglass] = useState(false);
  const [leadLineReport, setLeadLineReport] = useState<string | null>(null);
  const [riverTelemetry, setRiverTelemetry] = useState<RiverTelemetry>({
    rudder: 0,
    throttle: 0.45,
    fathoms: '2.4 fm',
    shoalWarning: false,
    hoveredLandmark: null,
    capstanProgress: 0,
  });

  const webglHostRef = useRef<HTMLDivElement>(null);
  const woodcutRef = useRef<WoodcutEngine | null>(null);
  const autoPilotRef = useRef(saveState.reader.autoPilotEnabled);
  autoPilotRef.current = saveState.reader.autoPilotEnabled;

  // Map 20 beats into SceneDef shape for BookNavBar compatibility
  const navScenes: SceneDef[] = useMemo(
    () =>
      PART_1_BEATS.map((b) => ({
        id: b.id,
        part: 1,
        order: b.order,
        title: b.title,
        subtitle: b.subtitle,
        mode: b.mode === 'river' ? 'river' : 'folio',
        startPassageId: b.cards[0].id,
        endPassageId: b.cards[b.cards.length - 1].id,
        darknessStart: b.darkness,
        darknessEnd: b.darkness,
        audioRegion: b.audioRegion,
      })),
    []
  );

  const currentBeat = useMemo(
    () => PART_1_BEATS.find((b) => b.id === saveState.currentSceneId) ?? PART_1_BEATS[0],
    [saveState.currentSceneId]
  );

  const currentCardIdx = useMemo(() => {
    const idx = currentBeat.cards.findIndex((c) => c.id === saveState.currentPassageId);
    return idx >= 0 ? idx : 0;
  }, [currentBeat, saveState.currentPassageId]);

  const currentCard = currentBeat.cards[currentCardIdx] ?? currentBeat.cards[0];

  const currentNavScene = useMemo(
    () => navScenes.find((s) => s.id === currentBeat.id) ?? navScenes[0],
    [navScenes, currentBeat.id]
  );

  const totalProgress = useMemo(() => {
    const totalCards = PART_1_BEATS.reduce((s, b) => s + b.cards.length, 0);
    let passed = 0;
    for (const b of PART_1_BEATS) {
      if (b.id === currentBeat.id) {
        passed += currentCardIdx;
        break;
      }
      passed += b.cards.length;
    }
    return totalCards > 1 ? passed / (totalCards - 1) : 0;
  }, [currentBeat.id, currentCardIdx]);

  useEffect(() => {
    saveManager.saveDebounced(saveState);
  }, [saveState]);

  // Boot Unified 3D Woodcut Engine
  useEffect(() => {
    const host = webglHostRef.current;
    if (!host) return;

    const wc = new WoodcutEngine(host, {
      onRiverProgress: (_t, telemetry) => {
        setRiverTelemetry(telemetry);
      },
      onLandmarkDiscovered: (lm) => {
        setSaveState((prev) =>
          prev.discoveredLandmarks.includes(lm.id)
            ? prev
            : { ...prev, discoveredLandmarks: [...prev.discoveredLandmarks, lm.id] }
        );
      },
      onShoalGraze: () => {
        soundscape.playShoalScrape();
      },
    });
    woodcutRef.current = wc;
    return () => {
      wc.dispose();
      woodcutRef.current = null;
    };
  }, []);

  // Sync Beat Transitions
  useEffect(() => {
    const wc = woodcutRef.current;
    if (!wc) return;
    wc.loadBeat(currentBeat);
    setLoupeActive(false);
    setSpyglass(false);
    wc.setLoupe(false);
    wc.setSpyglass(false);
    setLeadLineReport(null);
    soundscape.setSceneProfile(currentBeat.audioRegion, currentBeat.darkness);
    requestAnimationFrame(() => wc.resize());
  }, [currentBeat.id]);

  // Sync Card Progress -> 3D Camera Offset, In-Scene Character Cue, River Progress, Marginalia
  useEffect(() => {
    const wc = woodcutRef.current;
    if (!wc) return;
    wc.setDarkness(currentBeat.darkness);
    wc.setCardOffset(currentCard.cameraOffset ?? [0, 0, 0]);
    wc.setCharacterCue(showCover ? null : (currentCard.characterCue ?? null));
    if (currentBeat.mode === 'river' && saveState.reader.autoPilotEnabled) {
      const denom = Math.max(1, currentBeat.cards.length - 1);
      wc.setRiverT(0.12 + (currentCardIdx / denom) * 0.78);
    }
    if (!showCover && currentCard.marginaliaId && !saveState.discoveredMarginalia.includes(currentCard.marginaliaId)) {
      setSaveState((prev) => ({
        ...prev,
        discoveredMarginalia: [...prev.discoveredMarginalia, currentCard.marginaliaId!],
      }));
    }
  }, [currentBeat.id, currentCard.id, showCover, saveState.reader.autoPilotEnabled]);

  useEffect(() => {
    woodcutRef.current?.setAutoPilot(saveState.reader.autoPilotEnabled);
  }, [saveState.reader.autoPilotEnabled]);

  // Auto-Read pace loop
  useEffect(() => {
    if (showCover || !saveState.reader.autoReadEnabled) return;
    const words = Math.max(16, currentCard.text.split(/\s+/).length);
    const ms = Math.round((words / saveState.reader.autoReadWpm) * 60_000);
    const timer = window.setTimeout(() => {
      stepCard(1);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [showCover, saveState.reader.autoReadEnabled, saveState.reader.autoReadWpm, currentCard.id]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (showCover) return;
      const k = e.key.toLowerCase();
      if (k === 'm') {
        updateAudio({ muted: !saveState.audio.muted });
      } else if (k === 'a') {
        updateReader({ autoReadEnabled: !saveState.reader.autoReadEnabled });
      } else if (k === 'p') {
        updateReader({ autoPilotEnabled: !saveState.reader.autoPilotEnabled });
      } else if (k === 'b') {
        setUnabridgedOpen((v) => !v);
      } else if (k === ' ' || e.key === 'ArrowRight') {
        if (currentBeat.mode === 'tableau' || e.key === ' ') {
          e.preventDefault();
          stepCard(1);
        }
      } else if (e.key === 'ArrowLeft' && currentBeat.mode === 'tableau') {
        stepCard(-1);
      } else if (k === 'e' && currentBeat.mode === 'river') {
        handleSoundLeadLine();
      } else if (k === 'f' && currentBeat.mode === 'river') {
        soundscape.playSteamWhistle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCover, saveState, currentBeat, currentCardIdx]);

  const beginReading = async (resume = false) => {
    await soundscape.unlock();
    soundscape.playPaperTurn();
    if (!resume) {
      setSaveState((prev) => ({
        ...prev,
        currentSceneId: 'B01',
        currentPassageId: PART_1_BEATS[0].cards[0].id,
      }));
    }
    setShowCover(false);
  };

  const updateReader = (patch: Partial<ReaderSettings>) => {
    setSaveState((prev) => ({ ...prev, reader: { ...prev.reader, ...patch } }));
  };

  const updateAudio = (patch: Partial<AudioSettings>) => {
    setSaveState((prev) => {
      const next = { ...prev.audio, ...patch };
      soundscape.updateSettings(next);
      return { ...prev, audio: next };
    });
  };

  const selectBeat = (beatId: string) => {
    const target = PART_1_BEATS.find((b) => b.id === beatId);
    if (!target) return;
    soundscape.playPaperTurn();
    setSaveState((prev) => ({
      ...prev,
      currentSceneId: target.id,
      currentPassageId: target.cards[0].id,
      riverLegT: 0,
    }));
  };

  const stepCard = (delta: number) => {
    const nextIdx = currentCardIdx + delta;
    if (nextIdx >= 0 && nextIdx < currentBeat.cards.length) {
      soundscape.playPaperTurn();
      setSaveState((prev) => ({
        ...prev,
        currentPassageId: currentBeat.cards[nextIdx].id,
      }));
      return;
    }

    const beatIdx = PART_1_BEATS.findIndex((b) => b.id === currentBeat.id);
    if (delta > 0) {
      const nextBeat = PART_1_BEATS[beatIdx + 1];
      if (!nextBeat) {
        setUnlockModalOpen(true);
        return;
      }
      selectBeat(nextBeat.id);
    } else if (delta < 0 && beatIdx > 0) {
      const prevBeat = PART_1_BEATS[beatIdx - 1];
      soundscape.playPaperTurn();
      setSaveState((prev) => ({
        ...prev,
        currentSceneId: prevBeat.id,
        currentPassageId: prevBeat.cards[prevBeat.cards.length - 1].id,
      }));
    }
  };

  const handleSoundLeadLine = () => {
    soundscape.playLeadLineSplash();
    setLeadLineReport(woodcutRef.current?.triggerLeadLine() ?? '2.4 fm');
  };

  const handlePullCapstan = () => {
    soundscape.playCapstanClank();
    woodcutRef.current?.pullCapstan();
  };

  const isFirstEver = currentBeat.id === 'B01' && currentCardIdx === 0;
  const isFinalEver =
    currentBeat.id === PART_1_BEATS[PART_1_BEATS.length - 1].id &&
    currentCardIdx === currentBeat.cards.length - 1;

  const activeMarginalia = MARGINALIA_NOTES.find((m) => m.id === currentCard.marginaliaId);
  const activeContradiction = CONTRADICTION_THREADS.find((t) => t.id === currentCard.contradictionId);

  const landmarkArchive = [
    {
      id: 'lm-french-gunboat',
      title: 'French Man-of-War Shelling the Bush',
      note: '“In the empty immensity of earth, sky, and water, there she was, incomprehensible, firing into a continent.”',
    },
    {
      id: 'lm-congo-mouth',
      title: 'The Brown Current of the Congo',
      note: 'Ascending thirty miles toward Boma and Matadi in the Swede’s steamer.',
    },
    {
      id: 'lm-sunken-steamer',
      title: 'The Sunken Tin-Pot Steamer',
      note: 'Hauled ashore at Stanley Pool — modeled on the S.S. Roi des Belges (1890).',
    },
    {
      id: 'lm-grass-shed-fire',
      title: 'The Burning Grass Shed & Perforated Pail',
      note: 'Trading cloth consumed in embers while agents scurry with a leaking pail.',
    },
  ];

  return (
    <>
      {showCover && (
        <div class="aw-cover">
          <div class="aw-cover-card">
            <div class="aw-eyebrow">ANTECEDENT WORKS · ILLUMINATED WOODCUT EDITION</div>
            <h1>HEART OF DARKNESS</h1>
            <p class="aw-cover-author">by Joseph Conrad (1899)</p>
            <img
              src="./assets/scenes/scene_01_nellie_thames.jpg"
              alt="The Nellie anchored on the Thames at dusk"
              class="aw-cover-plate"
            />
            <p class="aw-cover-desc">
              Twenty living woodcut scenes and 3D river voyages carry Conrad’s story while
              preserving every spoken word verbatim—paired with an unabridged chapter archive.
            </p>
            <div class="aw-cover-actions">
              {initialSave.currentSceneId !== 'B01' && (
                <button type="button" class="aw-primary-btn" onClick={() => beginReading(true)}>
                  Resume ({initialSave.currentSceneId}) →
                </button>
              )}
              <button
                type="button"
                class={initialSave.currentSceneId !== 'B01' ? 'aw-secondary-btn' : 'aw-primary-btn'}
                onClick={() => beginReading(false)}
              >
                Begin Part I →
              </button>
            </div>
            <div class="aw-cover-meta">
              PART I FREE EDITION · 20 LIVING WOODCUT BEATS · VERBATIM SPEECH + UNABRIDGED ARCHIVE
            </div>
          </div>
        </div>
      )}

      <BookNavBar
        title="Heart of Darkness"
        imprint="ANTECEDENT WORKS"
        bookViewLabel="Unabridged"
        scenes={navScenes}
        currentScene={currentNavScene}
        totalProgress={totalProgress}
        discoveredMarginaliaCount={saveState.discoveredMarginalia.length}
        reader={saveState.reader}
        audio={saveState.audio}
        unlockedFull={saveState.unlockedFull}
        onOpenChapterSkip={() => setBeatSkipOpen(true)}
        onOpenMarginalia={() => setMarginaliaOpen(true)}
        onToggleAutoRead={() =>
          updateReader({ autoReadEnabled: !saveState.reader.autoReadEnabled })
        }
        onChangeWpm={(wpm) => updateReader({ autoReadWpm: wpm })}
        onToggleAutoPilot={() =>
          updateReader({ autoPilotEnabled: !saveState.reader.autoPilotEnabled })
        }
        onTogglePureBookView={() => setUnabridgedOpen((v) => !v)}
        onUpdateReader={updateReader}
        onUpdateAudio={updateAudio}
        onExportSave={() => saveManager.exportJson(saveState, 'heart-of-darkness-bookmark.json')}
        onImportSave={async (file) => {
          const loaded = await saveManager.importJsonFile(file, 'B01', 'b01_1');
          setSaveState(loaded);
          soundscape.updateSettings(loaded.audio);
        }}
        onResetProgress={() => {
          saveManager.clear();
          setShowCover(true);
        }}
        onOpenUnlockModal={() => setUnlockModalOpen(true)}
      />

      <main class="aw-full-stage">
        <div class="aw-webgl-host" ref={webglHostRef} />

        {/* Subtle Top-Left Beat Header + Loupe */}
        <div class="aw-stage-overlay-top">
          <div class="aw-beat-header">
            <span class="aw-mono">{currentBeat.id}</span>
            <span>{currentBeat.subtitle}</span>
          </div>

          <div class="aw-stage-tools">
            {currentBeat.mode === 'tableau' && (
              <button
                type="button"
                class={`aw-anchor-pill ${loupeActive ? 'is-active' : ''}`}
                onClick={() => {
                  const next = !loupeActive;
                  setLoupeActive(next);
                  woodcutRef.current?.setLoupe(next);
                }}
              >
                {loupeActive ? 'Loupe Active' : 'Brass Loupe'}
              </button>
            )}
            {currentBeat.mode === 'river' && (
              <div class={`aw-helm-panel ${saveState.reader.autoPilotEnabled ? 'is-autopilot' : ''}`}>
                <div class="aw-helm-gauges">
                  <div class="aw-gauge">
                    <span class="aw-mono">SOUNDING</span>
                    <strong>{leadLineReport ?? riverTelemetry.fathoms}</strong>
                  </div>
                  <div class="aw-gauge">
                    <span class="aw-mono">HELM</span>
                    <strong>{saveState.reader.autoPilotEnabled ? 'AUTO-PILOT' : 'MANUAL (A/D)'}</strong>
                  </div>
                </div>
                <div class="aw-helm-actions">
                  <button
                    type="button"
                    class={`aw-brass-btn ${spyglass ? 'is-active' : ''}`}
                    onClick={() => {
                      const next = !spyglass;
                      setSpyglass(next);
                      woodcutRef.current?.setSpyglass(next);
                    }}
                  >
                    Spyglass
                  </button>
                  <button type="button" class="aw-brass-btn" onClick={handleSoundLeadLine}>
                    Lead-Line
                  </button>
                  <button
                    type="button"
                    class="aw-brass-btn"
                    onClick={() => soundscape.playSteamWhistle()}
                  >
                    Whistle
                  </button>
                  {currentBeat.id === 'B16' && (
                    <button type="button" class="aw-brass-btn" onClick={handlePullCapstan}>
                      Capstan ({Math.round(riverTelemetry.capstanProgress * 100)}%)
                    </button>
                  )}
                  <button
                    type="button"
                    class={`aw-brass-btn ${saveState.reader.autoPilotEnabled ? 'is-active' : ''}`}
                    onClick={() =>
                      updateReader({ autoPilotEnabled: !saveState.reader.autoPilotEnabled })
                    }
                  >
                    {saveState.reader.autoPilotEnabled ? 'Take Helm' : 'Auto-Pilot'}
                  </button>
                </div>
                {!saveState.reader.autoPilotEnabled && (
                  <div class="aw-manual-steer">
                    <button
                      type="button"
                      class="aw-brass-btn"
                      onClick={() => woodcutRef.current?.setRiverControls(-0.65)}
                    >
                      ◀ Port
                    </button>
                    <input
                      type="range"
                      min={0.15}
                      max={1}
                      step={0.05}
                      value={riverTelemetry.throttle}
                      onInput={(e) =>
                        woodcutRef.current?.setRiverControls(
                          riverTelemetry.rudder,
                          Number((e.target as HTMLInputElement).value)
                        )
                      }
                      aria-label="Boiler Throttle"
                    />
                    <button
                      type="button"
                      class="aw-brass-btn"
                      onClick={() => woodcutRef.current?.setRiverControls(0.65)}
                    >
                      Starboard ▶
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* River Landmark Toast */}
        {currentBeat.mode === 'river' && riverTelemetry.hoveredLandmark && (
          <div class="aw-landmark-pill" role="status">
            <span class="aw-mono">SPYGLASS CONTACT</span>
            <strong>{riverTelemetry.hoveredLandmark.title}</strong>
            <p>{riverTelemetry.hoveredLandmark.note}</p>
          </div>
        )}

        {/* Bottom Dock: Bookplate Caption Card */}
        <div class="aw-bottom-dock">
          <BookplateCaption
            beat={currentBeat}
            card={currentCard}
            cardIndex={currentCardIdx}
            totalCards={currentBeat.cards.length}
            totalBeats={PART_1_BEATS.length}
            reader={saveState.reader}
            marginalia={activeMarginalia}
            contradiction={activeContradiction}
            canGoBack={!isFirstEver}
            isFinalCard={isFinalEver}
            onPrev={() => stepCard(-1)}
            onNext={() => stepCard(1)}
            onOpenUnabridged={() => setUnabridgedOpen(true)}
            onRecordMarginalia={(id) =>
              setSaveState((prev) =>
                prev.discoveredMarginalia.includes(id)
                  ? prev
                  : { ...prev, discoveredMarginalia: [...prev.discoveredMarginalia, id] }
              )
            }
            onRecordThread={(id) =>
              setSaveState((prev) =>
                prev.discoveredThreads.includes(id)
                  ? prev
                  : { ...prev, discoveredThreads: [...prev.discoveredThreads, id] }
              )
            }
          />
        </div>
      </main>

      <BeatSkipDrawer
        open={beatSkipOpen}
        beats={PART_1_BEATS}
        lockedRoadmap={LOCKED_ROADMAP}
        currentBeatId={currentBeat.id}
        unlockedFull={saveState.unlockedFull}
        onSelectBeat={selectBeat}
        onRequestUnlock={() => setUnlockModalOpen(true)}
        onClose={() => setBeatSkipOpen(false)}
      />

      <UnabridgedDrawer
        open={unabridgedOpen}
        passages={PART_1_PASSAGES}
        highlightIds={currentBeat.unabridgedPassageIds}
        beatTitle={`${currentBeat.id} · ${currentBeat.title}`}
        onClose={() => setUnabridgedOpen(false)}
      />

      <MarginaliaDrawer
        open={marginaliaOpen}
        notes={MARGINALIA_NOTES}
        discoveredIds={saveState.discoveredMarginalia}
        threads={CONTRADICTION_THREADS}
        discoveredThreadIds={saveState.discoveredThreads}
        landmarks={landmarkArchive}
        discoveredLandmarkIds={saveState.discoveredLandmarks}
        onClose={() => setMarginaliaOpen(false)}
      />

      <UnlockGateModal
        open={unlockModalOpen}
        unlockedFull={saveState.unlockedFull}
        priceDisplay={unlockGate.getAdapter().priceDisplay}
        onUnlockDemoToggle={(val) => {
          unlockGate.setUnlocked(val);
          setSaveState((prev) => ({ ...prev, unlockedFull: val }));
        }}
        onClose={() => setUnlockModalOpen(false)}
      />
    </>
  );
}
