import * as THREE from 'three';
import type { VantageAnchor } from '@antecedent/core';
import { createProceduralWoodcutBundle, type WoodcutTextureBundle } from './textures/ProceduralWoodcutTextures';
import { createEngravingCompositeMaterial, createSkyDomeMaterial } from './shaders/WoodcutShader';
import { buildStationScene, type StationSceneHandle } from './StationWorldBuilder';
import { buildRiverScene, type RiverSceneHandle, type RiverLandmark } from './RiverWorldBuilder';

export interface RiverTelemetry {
  rudder: number; // -1..1
  throttle: number; // 0..1 (Dead Slow .. Full)
  fathoms: string;
  shoalWarning: boolean;
  hoveredLandmark: RiverLandmark | null;
  capstanProgress: number;
}

export class WoodcutEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private bundle: WoodcutTextureBundle;
  private texLoader: THREE.TextureLoader;
  private loadedTextures = new Map<string, THREE.Texture>();

  private colorTarget: THREE.WebGLRenderTarget;
  private normalTarget: THREE.WebGLRenderTarget;
  private skyDome: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private resizeObserver: ResizeObserver;
  private compositeScene: THREE.Scene;
  private compositeCam: THREE.OrthographicCamera;
  private compositeMat: THREE.ShaderMaterial;

  private activeMode: 'station' | 'river' = 'station';
  private activeSceneId = 'I.1';
  private stationHandle: StationSceneHandle | null = null;
  private riverHandle: RiverSceneHandle | null = null;

  // Station camera interpolation + free look
  private currentAnchorIdx = 0;
  private camPos = new THREE.Vector3(0, 2.15, 5.4);
  private camLook = new THREE.Vector3(0, 1.9, -6);
  private targetCamPos = new THREE.Vector3(0, 2.15, 5.4);
  private targetCamLook = new THREE.Vector3(0, 1.9, -6);
  private targetFov = 50;
  private pointerLook = { x: 0, y: 0 };
  private loupeActive = false;
  private loupePos = { x: 0.5, y: 0.5 };

  // River navigation state
  private riverT = 0.04;
  private riverLateral = 0;
  private rudder = 0;
  private throttle = 0.45;
  private autoPilot = true;
  private spyglassActive = false;
  private shoalPulse = 0;
  private capstanSpin = 0;
  private capstanProgress = 0;
  private keys = new Set<string>();
  private tremor = 0;

  private darkness = 0.08;
  private targetDarkness = 0.08;
  private dissolve = 0;
  private animFrame = 0;
  private clock = new THREE.Clock();
  private fpsSamples: number[] = [];

  private onRiverProgress?: (t: number, telemetry: RiverTelemetry) => void;
  private onLandmarkDiscovered?: (lm: RiverLandmark) => void;
  private onShoalGraze?: () => void;
  private discoveredLandmarks = new Set<string>();

  constructor(
    container: HTMLElement,
    callbacks?: {
      onRiverProgress?: (t: number, telemetry: RiverTelemetry) => void;
      onLandmarkDiscovered?: (lm: RiverLandmark) => void;
      onShoalGraze?: () => void;
    }
  ) {
    this.container = container;
    this.onRiverProgress = callbacks?.onRiverProgress;
    this.onLandmarkDiscovered = callbacks?.onLandmarkDiscovered;
    this.onShoalGraze = callbacks?.onShoalGraze;

    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2.0);
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      50,
      (container.clientWidth || 800) / (container.clientHeight || 600),
      0.1,
      160
    );

    this.bundle = createProceduralWoodcutBundle();
    this.texLoader = new THREE.TextureLoader();

    const w = Math.max(1, Math.floor((container.clientWidth || 800) * dpr));
    const h = Math.max(1, Math.floor((container.clientHeight || 600) * dpr));

    this.colorTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type: THREE.UnsignedByteType,
    });
    this.colorTarget.depthTexture = new THREE.DepthTexture(w, h);
    this.colorTarget.depthTexture.format = THREE.DepthFormat;
    this.colorTarget.depthTexture.type = THREE.UnsignedIntType;

    this.normalTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type: THREE.UnsignedByteType,
    });

    // Clear color encodes tone=1.0 (paper ground) so empty sky never turns black
    this.renderer.setClearColor(new THREE.Color(1, 0, 0), 1);

    this.skyMat = createSkyDomeMaterial(this.bundle);
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(125, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);

    this.compositeScene = new THREE.Scene();
    this.compositeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.compositeMat = createEngravingCompositeMaterial(this.bundle.paperGrain);
    this.compositeMat.uniforms.tColor.value = this.colorTarget.texture;
    this.compositeMat.uniforms.tNormal.value = this.normalTarget.texture;
    this.compositeMat.uniforms.tDepth.value = this.colorTarget.depthTexture;
    this.compositeMat.uniforms.uResolution.value.set(w, h);

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMat);
    this.compositeScene.add(quad);

    this.bindEvents();
    this.loadScene('I.1', 'folio');
    this.startLoop();
  }

  private getOrLoadTexture = (url: string): THREE.Texture => {
    const existing = this.loadedTextures.get(url);
    if (existing) return existing;
    const tex = this.texLoader.load(url);
    this.loadedTextures.set(url, tex);
    return tex;
  };

  private bindEvents(): void {
    const onResize = () => this.resize();
    window.addEventListener('resize', onResize);

    const el = this.renderer.domElement;
    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
      const ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
      this.pointerLook.x = (nx - 0.5) * 2;
      this.pointerLook.y = (ny - 0.5) * 2;
      this.loupePos.x = nx;
      this.loupePos.y = 1.0 - ny;
    };
    el.addEventListener('pointermove', onMove);

    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      this.keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  resize(): void {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    const dpr = this.renderer.getPixelRatio();
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const rw = Math.max(1, Math.floor(w * dpr));
    const rh = Math.max(1, Math.floor(h * dpr));
    this.colorTarget.setSize(rw, rh);
    this.normalTarget.setSize(rw, rh);
    this.compositeMat.uniforms.uResolution.value.set(rw, rh);
  }

  loadScene(sceneId: string, mode: 'folio' | 'river'): void {
    if (this.activeSceneId === sceneId && (this.stationHandle || this.riverHandle)) return;

    this.dissolve = 1.0;
    this.activeSceneId = sceneId;
    this.activeMode = mode === 'river' ? 'river' : 'station';

    if (this.stationHandle) {
      this.scene.remove(this.stationHandle.group);
      this.stationHandle.dispose();
      this.stationHandle = null;
    }
    if (this.riverHandle) {
      this.scene.remove(this.riverHandle.group);
      this.riverHandle.dispose();
      this.riverHandle = null;
    }

    if (this.activeMode === 'station') {
      this.stationHandle = buildStationScene(sceneId, this.bundle, this.getOrLoadTexture);
      this.scene.add(this.stationHandle.group);
      this.setVantageAnchor(0, true);
    } else {
      this.riverHandle = buildRiverScene(sceneId, this.bundle);
      this.scene.add(this.riverHandle.group);
      this.riverT = 0.04;
      this.riverLateral = 0;
      this.rudder = 0;
      this.capstanProgress = 0;
    }
  }

  getAnchors(): VantageAnchor[] {
    return this.stationHandle?.anchors ?? [];
  }

  setVantageAnchor(idx: number, snap = false): void {
    const anchors = this.getAnchors();
    if (anchors.length === 0) return;
    const clamped = Math.max(0, Math.min(anchors.length - 1, idx));
    this.currentAnchorIdx = clamped;
    const a = anchors[clamped];
    this.targetCamPos.set(...a.position);
    this.targetCamLook.set(...a.lookAt);
    this.targetFov = a.fov ?? 50;
    this.targetDarkness = a.darkness;
    if (snap) {
      this.camPos.copy(this.targetCamPos);
      this.camLook.copy(this.targetCamLook);
      this.darkness = this.targetDarkness;
    }
  }

  setAnchorByPassage(passageId: string): number {
    const anchors = this.getAnchors();
    let bestIdx = 0;
    for (let i = 0; i < anchors.length; i++) {
      if (passageId >= anchors[i].triggerPassageId) bestIdx = i;
    }
    if (bestIdx !== this.currentAnchorIdx) {
      this.setVantageAnchor(bestIdx, false);
    }
    return bestIdx;
  }

  setDarkness(d: number): void {
    this.targetDarkness = THREE.MathUtils.clamp(d, 0, 1);
  }

  setLoupe(active: boolean): void {
    this.loupeActive = active;
  }

  setAutoPilot(enabled: boolean): void {
    this.autoPilot = enabled;
  }

  setSpyglass(active: boolean): void {
    this.spyglassActive = active;
  }

  setRiverControls(rudderDelta: number, throttleVal?: number): void {
    this.rudder = THREE.MathUtils.clamp(rudderDelta, -1, 1);
    if (throttleVal !== undefined) {
      this.throttle = THREE.MathUtils.clamp(throttleVal, 0.15, 1);
    }
  }

  setRiverT(t: number): void {
    this.riverT = THREE.MathUtils.clamp(t, 0.02, 0.96);
  }

  triggerLeadLine(): string {
    this.shoalPulse = 1.0;
    if (!this.riverHandle) return '2.4 fm';
    const nearShoal = this.riverHandle.shoals.find((s) => Math.abs(s.t - this.riverT) < 0.12);
    if (nearShoal && Math.abs(this.riverLateral - nearShoal.offset) < nearShoal.radius + 1.5) {
      return 'Shoal — 1.1 fm!';
    }
    return 'By the mark twain (2.3 fm)';
  }

  pullCapstan(): number {
    this.capstanSpin += 0.9;
    this.capstanProgress = Math.min(1, this.capstanProgress + 0.18);
    return this.capstanProgress;
  }

  private setSceneUniforms(d: number, outputNormal: number): void {
    this.scene.traverse((obj) => {
      const mat = (obj as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
      if (!mat?.uniforms) return;
      if (mat.uniforms.uDarkness) mat.uniforms.uDarkness.value = d;
      if (mat.uniforms.uOutputNormal) mat.uniforms.uOutputNormal.value = outputNormal;
    });
  }

  private startLoop(): void {
    const tick = () => {
      this.animFrame = requestAnimationFrame(tick);
      const dt = Math.min(0.05, this.clock.getDelta());
      const elapsed = this.clock.elapsedTime;

      // FPS governor for smooth mobile/laptop execution
      if (dt > 0) {
        this.fpsSamples.push(1 / dt);
        if (this.fpsSamples.length > 45) {
          const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
          this.fpsSamples = [];
          this.compositeMat.uniforms.uEdgeTier.value = avg < 34 ? 2.0 : 1.0;
        }
      }

      this.darkness = THREE.MathUtils.lerp(this.darkness, this.targetDarkness, 1 - Math.exp(-dt * 3.5));
      this.dissolve = Math.max(0, this.dissolve - dt * 1.35);
      this.shoalPulse = Math.max(0, this.shoalPulse - dt * 0.25);
      this.tremor = Math.max(0, this.tremor - dt * 2.4);

      this.skyDome.position.copy(this.camera.position);
      this.setSceneUniforms(this.darkness, 0.0);

      if (this.activeMode === 'station' && this.stationHandle) {
        this.stationHandle.update(elapsed, this.darkness);
        this.camPos.lerp(this.targetCamPos, 1 - Math.exp(-dt * 2.8));
        this.camLook.lerp(this.targetCamLook, 1 - Math.exp(-dt * 2.8));

        // Option A: subtle free look + parallax lean around each curated vantage anchor
        const leanX = this.pointerLook.x * 0.18;
        const leanY = -this.pointerLook.y * 0.1;
        this.camera.position.set(
          this.camPos.x + leanX,
          this.camPos.y + leanY,
          this.camPos.z
        );
        const look = new THREE.Vector3(
          this.camLook.x + this.pointerLook.x * 1.15,
          this.camLook.y - this.pointerLook.y * 0.55,
          this.camLook.z
        );
        this.camera.lookAt(look);
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.loupeActive ? 36 : this.targetFov, 0.1);
        this.camera.updateProjectionMatrix();
      } else if (this.activeMode === 'river' && this.riverHandle) {
        // Keyboard helm inputs
        if (!this.autoPilot) {
          let steer = 0;
          if (this.keys.has('a') || this.keys.has('arrowleft')) steer -= 1;
          if (this.keys.has('d') || this.keys.has('arrowright')) steer += 1;
          if (steer !== 0) {
            this.rudder = THREE.MathUtils.clamp(this.rudder + steer * dt * 2.2, -1, 1);
          } else {
            this.rudder = THREE.MathUtils.lerp(this.rudder, 0, dt * 3);
          }
          if (this.keys.has('w')) this.throttle = Math.min(1, this.throttle + dt * 0.6);
          if (this.keys.has('s')) this.throttle = Math.max(0.15, this.throttle - dt * 0.6);
          this.riverT = Math.min(0.95, this.riverT + dt * 0.011 * this.throttle);
          this.riverLateral = THREE.MathUtils.clamp(this.riverLateral + this.rudder * dt * 4.5, -8.5, 8.5);
        } else {
          // Auto-Pilot smoothly centers channel and pans gently toward landmarks
          this.rudder = THREE.MathUtils.lerp(this.rudder, -this.riverLateral * 0.12, dt * 2.5);
          this.riverLateral = THREE.MathUtils.lerp(this.riverLateral, Math.sin(this.riverT * 10) * 1.4, dt * 1.2);
          this.capstanSpin += dt * 0.45;
        }

        // Check shoal grazing (non-punitive hull scrape tremor)
        let shoalWarning = false;
        for (const s of this.riverHandle.shoals) {
          if (Math.abs(s.t - this.riverT) < 0.04 && Math.abs(this.riverLateral - s.offset) < s.radius) {
            shoalWarning = true;
            if (this.tremor < 0.2) {
              this.tremor = 0.6;
              this.onShoalGraze?.();
            }
          }
        }

        const { bowWorldPos, lookTarget } = this.riverHandle.setSteamerTransform(
          this.riverT,
          this.riverLateral,
          this.rudder,
          this.throttle,
          this.capstanSpin,
          this.darkness,
          this.shoalPulse,
          elapsed
        );

        this.camera.position.copy(bowWorldPos);
        if (this.tremor > 0.01) {
          this.camera.position.x += Math.sin(elapsed * 45) * 0.05 * this.tremor;
          this.camera.position.y += Math.cos(elapsed * 38) * 0.04 * this.tremor;
        }

        const viewLook = lookTarget.clone();
        viewLook.x += this.pointerLook.x * 3.8;
        viewLook.y -= this.pointerLook.y * 1.5;

        // Spyglass landmark lock
        let hoveredLandmark: RiverLandmark | null = null;
        for (const lm of this.riverHandle.landmarks) {
          if (Math.abs(lm.t - this.riverT) < 0.13) {
            hoveredLandmark = lm;
            if (this.autoPilot || this.spyglassActive) {
              if (!this.discoveredLandmarks.has(lm.id)) {
                this.discoveredLandmarks.add(lm.id);
                this.onLandmarkDiscovered?.(lm);
              }
              if (this.spyglassActive) {
                viewLook.lerp(lm.position, 0.55);
              }
            }
          }
        }

        this.camera.lookAt(viewLook);
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.spyglassActive ? 24 : 52, 0.12);
        this.camera.updateProjectionMatrix();

        this.onRiverProgress?.(this.riverT, {
          rudder: this.rudder,
          throttle: this.throttle,
          fathoms: shoalWarning ? '1.1 fm' : '2.4 fm',
          shoalWarning,
          hoveredLandmark,
          capstanProgress: this.capstanProgress,
        });
      }

      // Pass 1A: Color + Depth target
      this.renderer.setRenderTarget(this.colorTarget);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);

      // Pass 1B: View-normal target using shader alpha-discard so foliage cards cast leaf outlines, not boxes
      if (this.compositeMat.uniforms.uEdgeTier.value < 1.5) {
        this.setSceneUniforms(this.darkness, 1.0);
        this.renderer.setRenderTarget(this.normalTarget);
        this.renderer.clear();
        this.renderer.render(this.scene, this.camera);
        this.setSceneUniforms(this.darkness, 0.0);
      }

      // Pass 2: Fullscreen Woodcut Engraving Composite
      this.compositeMat.uniforms.uDarkness.value = this.darkness;
      this.compositeMat.uniforms.uDissolve.value = this.dissolve;
      this.compositeMat.uniforms.uLoupeActive.value = this.loupeActive ? 1.0 : 0.0;
      this.compositeMat.uniforms.uLoupePos.value.set(this.loupePos.x, this.loupePos.y);

      this.renderer.setRenderTarget(null);
      this.renderer.render(this.compositeScene, this.compositeCam);
    };

    tick();
  }

  dispose(): void {
    cancelAnimationFrame(this.animFrame);
    this.resizeObserver.disconnect();
    this.stationHandle?.dispose();
    this.riverHandle?.dispose();
    this.skyDome.geometry.dispose();
    this.skyMat.dispose();
    this.bundle.dispose();
    this.loadedTextures.forEach((t) => t.dispose());
    this.colorTarget.dispose();
    this.normalTarget.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
