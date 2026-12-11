import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  BookNavBar,
  ChapterSkipDrawer,
  MarginaliaDrawer,
  SaveManager,
  UnlockGate,
  UnlockGateModal,
  VerbatimEngine,
  type AudioSettings,
  type ContradictionThread,
  type MarginaliaNote,
  type ReaderSettings,
  type SaveState,
  type VantageAnchor,
} from '@antecedent/core';
import {
  CONTRADICTION_THREADS,
  MARGINALIA_NOTES,
  PART_1_PASSAGES,
  SCENES,
} from './content/part1-scenes';
import { WoodcutEngine, type RiverTelemetry } from './woodcut3d/WoodcutEngine';
import { HodSoundscape, type AudioRegion } from './audio/hod-soundscape';
import { CharacterStage } from './components/CharacterStage';
import { FolioProsePanel } from './components/FolioProsePanel';
import { RiverHUD } from './components/RiverHUD';

const saveManager = new SaveManager('antecedent_hod_v1');

export function App() {
  const initialSave = useMemo(() => saveManager.load('I.1', 'p1_0001'), []);
  const engine = useMemo(() => new VerbatimEngine(PART_1_PASSAGES, SCENES), []);
  const unlockGate = useMemo(() => new UnlockGate(initialSave.unlockedFull), []);
  const soundscape = useMemo(() => new HodSoundscape(initialSave.audio), []);

  const [showCover, setShowCover] = useState(true);
  const [saveState, setSaveState] = useState<SaveState>(initialSave);
  const [chapterOpen, setChapterOpen] = useState(false);
  const [marginaliaOpen, setMarginaliaOpen] = useState(false);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);

  const [anchors, setAnchors] = useState<VantageAnchor[]>([]);
  const [activeAnchorIdx, setActiveAnchorIdx] = useState(0);
  const [loupeActive, setLoupeActive] = useState(false);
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
  const lastSyncFrom3D = useRef(0);
  const autoPilotRef = useRef(saveState.reader.autoPilotEnabled);
  const sceneIdRef = useRef(saveState.currentSceneId);
  const passageIdRef = useRef(saveState.currentPassageId);
  autoPilotRef.current = saveState.reader.autoPilotEnabled;
  sceneIdRef.current = saveState.currentSceneId;
  passageIdRef.current = saveState.currentPassageId;

  const currentScene = useMemo(
    () => engine.getScene(saveState.currentSceneId) ?? SCENES[0],
    [engine, saveState.currentSceneId]
  );

  const scenePassages = useMemo(
    () => engine.getPassagesForScene(currentScene.id),
    [engine, currentScene.id]
  );

  const sceneProgress = useMemo(
    () => engine.getSceneProgressForPassage(currentScene.id, saveState.currentPassageId),
    [engine, currentScene.id, saveState.currentPassageId]
  );

  const currentDarkness =
    currentScene.darknessStart +
    (currentScene.darknessEnd - currentScene.darknessStart) * sceneProgress;

  const activeCharacterCue = useMemo(() => {
    const cues = currentScene.characterCues ?? [];
    const pIdx = engine.getPassageIndex(saveState.currentPassageId);
    return (
      cues.find((c) => {
        const a = engine.getPassageIndex(c.startPassageId);
        const b = engine.getPassageIndex(c.endPassageId);
        return pIdx >= a && pIdx <= b;
      }) ?? null
    );
  }, [currentScene, engine, saveState.currentPassageId]);

  // Persist save state
  useEffect(() => {
    saveManager.saveDebounced(saveState);
  }, [saveState]);

  // Initialize unified Three.js Living Woodcut Engine
  useEffect(() => {
    const host = webglHostRef.current;
    if (!host) return;

    const wc = new WoodcutEngine(host, {
      onRiverProgress: (t, telemetry) => {
        setRiverTelemetry(telemetry);
        const now = performance.now();
        if (now - lastSyncFrom3D.current > 450 && !autoPilotRef.current) {
          lastSyncFrom3D.current = now;
          const p = engine.getPassageAtSceneProgress(sceneIdRef.current, t);
          if (p && p.id !== passageIdRef.current) {
            setSaveState((prev) => ({
              ...prev,
              riverLegT: t,
              currentPassageId: p.id,
            }));
          }
        }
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
    setAnchors(wc.getAnchors());

    return () => {
      wc.dispose();
      woodcutRef.current = null;
    };
  }, []);

  // Sync scene & mode transitions to WoodcutEngine + Audio
  useEffect(() => {
    const wc = woodcutRef.current;
    if (!wc) return;
    wc.loadScene(currentScene.id, currentScene.mode);
    setAnchors(wc.getAnchors());
    setActiveAnchorIdx(0);
    setLoupeActive(false);
    wc.setLoupe(false);
    setLeadLineReport(null);
    soundscape.setSceneProfile(currentScene.audioRegion as AudioRegion, currentDarkness);
    requestAnimationFrame(() => wc.resize());
  }, [currentScene.id]);

  // Sync passage progress -> 3D vantage anchors, river spline, darkness, and marginalia
  useEffect(() => {
    const wc = woodcutRef.current;
    if (!wc) return;
    wc.setDarkness(currentDarkness);
    soundscape.setSceneProfile(
      currentScene.audioRegion as AudioRegion,
      currentDarkness,
      riverTelemetry.throttle
    );

    if (currentScene.mode === 'folio') {
      const idx = wc.setAnchorByPassage(saveState.currentPassageId);
      setActiveAnchorIdx(idx);
    } else if (saveState.reader.autoPilotEnabled) {
      wc.setRiverT(0.04 + sceneProgress * 0.88);
    }

    // Auto-discover marginalia attached to current passage
    const matchedNote = MARGINALIA_NOTES.find((m) => m.passageId === saveState.currentPassageId);
    if (matchedNote && !saveState.discoveredMarginalia.includes(matchedNote.id)) {
      setSaveState((prev) => ({
        ...prev,
        discoveredMarginalia: [...prev.discoveredMarginalia, matchedNote.id],
      }));
    }
  }, [saveState.currentPassageId, currentScene.id, saveState.reader.autoPilotEnabled]);

  useEffect(() => {
    woodcutRef.current?.setAutoPilot(saveState.reader.autoPilotEnabled);
  }, [saveState.reader.autoPilotEnabled]);

  // Auto-Read loop ("like a book — no one tells you how to read a book")
  useEffect(() => {
    if (showCover || !saveState.reader.autoReadEnabled) return;
    const currentPara = engine.getPassage(saveState.currentPassageId);
    const words = Math.max(18, currentPara?.wordCount ?? 45);
    const ms = Math.round((words / saveState.reader.autoReadWpm) * 60_000);

    const timer = window.setTimeout(() => {
      advanceParagraph(1);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [showCover, saveState.reader.autoReadEnabled, saveState.reader.autoReadWpm, saveState.currentPassageId]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (showCover) return;
      const k = e.key.toLowerCase();
      if (k === 'm') {
        updateAudio({ muted: !saveState.audio.muted });
      } else if (k === 'b') {
        updateReader({ pureBookView: !saveState.reader.pureBookView });
      } else if (k === 'a') {
        updateReader({ autoReadEnabled: !saveState.reader.autoReadEnabled });
      } else if (k === 'p') {
        updateReader({ autoPilotEnabled: !saveState.reader.autoPilotEnabled });
      } else if (k === 'e' && currentScene.mode === 'river') {
        handleSoundLeadLine();
      } else if (k === 'f' && currentScene.mode === 'river') {
        soundscape.playSteamWhistle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCover, saveState.audio.muted, saveState.reader, currentScene.mode]);

  const beginReading = async (resume = false) => {
    await soundscape.unlock();
    soundscape.playPaperTurn();
    if (!resume) {
      setSaveState((prev) => ({
        ...prev,
        currentSceneId: 'I.1',
        currentPassageId: 'p1_0001',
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

  const selectScene = (sceneId: string) => {
    const target = engine.getScene(sceneId);
    if (!target) return;
    if (target.locked && !saveState.unlockedFull) {
      setUnlockModalOpen(true);
      return;
    }
    if (target.locked && saveState.unlockedFull) {
      // Gate 4 preview: inform cleanly if user opens Gate 5 scene
      setUnlockModalOpen(true);
      return;
    }
    soundscape.playPaperTurn();
    setSaveState((prev) => ({
      ...prev,
      currentSceneId: target.id,
      currentPassageId: target.startPassageId,
      riverLegT: 0,
    }));
  };

  const advanceScene = () => {
    const idx = SCENES.findIndex((s) => s.id === currentScene.id);
    const next = SCENES[idx + 1];
    if (!next || next.locked) {
      setUnlockModalOpen(true);
      return;
    }
    selectScene(next.id);
  };

  const advanceParagraph = (delta: number) => {
    const currIdx = scenePassages.findIndex((p) => p.id === saveState.currentPassageId);
    if (currIdx === -1) return;
    const nextIdx = currIdx + delta;
    if (nextIdx >= 0 && nextIdx < scenePassages.length) {
      setSaveState((prev) => ({ ...prev, currentPassageId: scenePassages[nextIdx].id }));
    } else if (delta > 0) {
      advanceScene();
    }
  };

  const handleDiscoverThread = (thread: ContradictionThread) => {
    soundscape.playPaperTurn();
    setSaveState((prev) =>
      prev.discoveredThreads.includes(thread.id)
        ? prev
        : { ...prev, discoveredThreads: [...prev.discoveredThreads, thread.id] }
    );
  };

  const handleOpenMarginaliaNote = (note: MarginaliaNote) => {
    soundscape.playPaperTurn();
    setSaveState((prev) =>
      prev.discoveredMarginalia.includes(note.id)
        ? prev
        : { ...prev, discoveredMarginalia: [...prev.discoveredMarginalia, note.id] }
    );
  };

  const handleSoundLeadLine = () => {
    soundscape.playLeadLineSplash();
    const report = woodcutRef.current?.triggerLeadLine() ?? '2.4 fm';
    setLeadLineReport(report);
  };

  const handlePullCapstan = () => {
    soundscape.playCapstanClank();
    woodcutRef.current?.pullCapstan();
  };

  const hasNextUnlockedScene = useMemo(() => {
    const idx = SCENES.findIndex((s) => s.id === currentScene.id);
    const next = SCENES[idx + 1];
    return Boolean(next && !next.locked);
  }, [currentScene.id]);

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
              src="./assets/archival/stanley-upper-congo-1885.jpg"
              alt="1885 Wood Engraving of Upper Congo River Steamer"
              class="aw-cover-plate"
            />
            <p class="aw-cover-desc">
              Every word of Conrad’s novella intact, moving seamlessly between living 3D woodcut
              stations and the darkening river passage upriver. Skip, auto-read, or steer at your
              own pace.
            </p>
            <div class="aw-cover-actions">
              {initialSave.currentPassageId !== 'p1_0001' && (
                <button type="button" class="aw-primary-btn" onClick={() => beginReading(true)}>
                  Resume Reading ({initialSave.currentSceneId}) →
                </button>
              )}
              <button
                type="button"
                class={initialSave.currentPassageId !== 'p1_0001' ? 'aw-secondary-btn' : 'aw-primary-btn'}
                onClick={() => beginReading(false)}
              >
                Open Part I Folio →
              </button>
            </div>
            <div class="aw-cover-meta">
              PART I FREE EDITION (~14,250 VERBATIM WORDS) · 1885–1890 ARCHIVAL ENGRAVINGS &amp; CARTOGRAPHY
            </div>
          </div>
        </div>
      )}

      <BookNavBar
        title="Heart of Darkness"
        imprint="ANTECEDENT WORKS"
        scenes={SCENES}
        currentScene={currentScene}
        totalProgress={engine.getTotalProgress(saveState.currentPassageId)}
        discoveredMarginaliaCount={saveState.discoveredMarginalia.length}
        reader={saveState.reader}
        audio={saveState.audio}
        unlockedFull={saveState.unlockedFull}
        onOpenChapterSkip={() => setChapterOpen(true)}
        onOpenMarginalia={() => setMarginaliaOpen(true)}
        onToggleAutoRead={() =>
          updateReader({ autoReadEnabled: !saveState.reader.autoReadEnabled })
        }
        onChangeWpm={(wpm) => updateReader({ autoReadWpm: wpm })}
        onToggleAutoPilot={() =>
          updateReader({ autoPilotEnabled: !saveState.reader.autoPilotEnabled })
        }
        onTogglePureBookView={() =>
          updateReader({ pureBookView: !saveState.reader.pureBookView })
        }
        onUpdateReader={updateReader}
        onUpdateAudio={updateAudio}
        onExportSave={() => saveManager.exportJson(saveState, 'heart-of-darkness-bookmark.json')}
        onImportSave={async (file) => {
          const loaded = await saveManager.importJsonFile(file, 'I.1', 'p1_0001');
          setSaveState(loaded);
          soundscape.updateSettings(loaded.audio);
        }}
        onResetProgress={() => {
          saveManager.clear();
          setShowCover(true);
        }}
        onOpenUnlockModal={() => setUnlockModalOpen(true)}
      />

      <main
        class={`aw-shell ${currentScene.mode === 'river' && !saveState.reader.pureBookView ? 'is-river' : ''} ${
          saveState.reader.pureBookView ? 'is-pure-book' : ''
        }`}
      >
        <div class="aw-stage-pane">
          <div class="aw-webgl-host" ref={webglHostRef} />

          {currentScene.mode === 'folio' && (
            <div class="aw-stage-overlay-top">
              <div class="aw-anchor-pills">
                {anchors.map((a, idx) => (
                  <button
                    key={a.id}
                    type="button"
                    class={`aw-anchor-pill ${idx === activeAnchorIdx ? 'is-active' : ''}`}
                    onClick={() => {
                      setActiveAnchorIdx(idx);
                      woodcutRef.current?.setVantageAnchor(idx, false);
                      setSaveState((prev) => ({ ...prev, currentPassageId: a.triggerPassageId }));
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              <div class="aw-stage-tools">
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
              </div>
            </div>
          )}

          {currentScene.mode === 'folio' && anchors[activeAnchorIdx]?.loupeHint && (
            <div class="aw-stage-hint">{anchors[activeAnchorIdx].loupeHint}</div>
          )}

          <CharacterStage cue={activeCharacterCue} darkness={currentDarkness} />

          {currentScene.mode === 'river' && (
            <RiverHUD
              scene={currentScene}
              passages={scenePassages}
              currentPassageId={saveState.currentPassageId}
              reader={saveState.reader}
              telemetry={riverTelemetry}
              leadLineReport={leadLineReport}
              onSelectPassage={(id) =>
                setSaveState((prev) => ({ ...prev, currentPassageId: id }))
              }
              onNextPassage={() => advanceParagraph(1)}
              onPrevPassage={() => advanceParagraph(-1)}
              onSoundLeadLine={handleSoundLeadLine}
              onPullWhistle={() => soundscape.playSteamWhistle()}
              onToggleSpyglass={(active) => woodcutRef.current?.setSpyglass(active)}
              onToggleAutoPilot={() =>
                updateReader({ autoPilotEnabled: !saveState.reader.autoPilotEnabled })
              }
              onSteer={(r) => woodcutRef.current?.setRiverControls(r)}
              onThrottle={(v) => woodcutRef.current?.setRiverControls(riverTelemetry.rudder, v)}
              onPullCapstan={handlePullCapstan}
              onAdvanceScene={advanceScene}
            />
          )}
        </div>

        {(currentScene.mode === 'folio' || saveState.reader.pureBookView) && (
          <FolioProsePanel
            scene={currentScene}
            passages={scenePassages}
            currentPassageId={saveState.currentPassageId}
            reader={saveState.reader}
            marginalia={MARGINALIA_NOTES}
            threads={CONTRADICTION_THREADS}
            discoveredThreadIds={saveState.discoveredThreads}
            onSelectPassage={(id) => {
              setSaveState((prev) => ({ ...prev, currentPassageId: id }));
            }}
            onDiscoverThread={handleDiscoverThread}
            onOpenMarginaliaNote={handleOpenMarginaliaNote}
            onAdvanceScene={advanceScene}
            hasNextScene={hasNextUnlockedScene}
          />
        )}
      </main>

      <ChapterSkipDrawer
        open={chapterOpen}
        scenes={SCENES}
        currentSceneId={currentScene.id}
        unlockedFull={saveState.unlockedFull}
        onSelectScene={selectScene}
        onRequestUnlock={() => setUnlockModalOpen(true)}
        onClose={() => setChapterOpen(false)}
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
