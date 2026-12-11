import * as THREE from 'three';
import type { StoryBeat } from '../content/part1-beats';
import { createProceduralWoodcutBundle, type WoodcutTextureBundle } from './textures/ProceduralWoodcutTextures';
import { createEngravingCompositeMaterial, createSkyDomeMaterial } from './shaders/WoodcutShader';
import { buildTableauRelief, type TableauReliefHandle } from './TableauReliefBuilder';
import { buildRiverScene, type RiverSceneHandle, type RiverLandmark } from './RiverWorldBuilder';

export interface RiverTelemetry {
  rudder: number;
  throttle: number;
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

  private colorTarget: THREE.WebGLRenderTarget;
  private normalTarget: THREE.WebGLRenderTarget;
  private skyDome: THREE.Mesh;
  private skyMat: THREE.ShaderMaterial;
  private resizeObserver: ResizeObserver;
  private compositeScene: THREE.Scene;
  private compositeCam: THREE.OrthographicCamera;
  private compositeMat: THREE.ShaderMaterial;

  private activeMode: 'tableau' | 'river' = 'tableau';
  private activeBeatId = '';
  private tableauHandle: TableauReliefHandle | null = null;
  private riverHandle: RiverSceneHandle | null = null;

  private pointerLook = { x: 0, y: 0 };
  private targetPointerLook = { x: 0, y: 0 };
  private cardOffset: [number, number, number] = [0, 0, 0];
  private smoothOffset = new THREE.Vector3();
  private loupeActive = false;
  private loupePos = { x: 0.5, y: 0.5 };

  // River navigation state
  private riverT = 0.06;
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

  private darkness = 0.05;
  private targetDarkness = 0.05;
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
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
    this.renderer.setClearColor(new THREE.Color(1, 0, 0), 1);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || 800) / (container.clientHeight || 600),
      0.1,
      180
    );

    this.bundle = createProceduralWoodcutBundle();

    const w = Math.max(1, Math.floor((container.clientWidth || 800) * dpr));
    const h = Math.max(1, Math.floor((container.clientHeight || 600) * dpr));

    this.colorTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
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

    this.skyMat = createSkyDomeMaterial(this.bundle);
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(130, 24, 16), this.skyMat);
    this.scene.add(this.skyDome);

    this.compositeScene = new THREE.Scene();
    this.compositeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.compositeMat = createEngravingCompositeMaterial(this.bundle.paperGrain);
    this.compositeMat.uniforms.tColor.value = this.colorTarget.texture;
    this.compositeMat.uniforms.tNormal.value = this.normalTarget.texture;
    this.compositeMat.uniforms.tDepth.value = this.colorTarget.depthTexture;
    this.compositeMat.uniforms.uResolution.value.set(w, h);

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMat);
    this.compositeScene.add(quad);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.bindEvents();
    this.startLoop();
  }

  private bindEvents(): void {
    const el = this.renderer.domElement;
    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
      const ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
      this.targetPointerLook.x = (nx - 0.5) * 2;
      this.targetPointerLook.y = (ny - 0.5) * 2;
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

  loadBeat(beat: StoryBeat): void {
    if (this.activeBeatId === beat.id) return;
    this.activeBeatId = beat.id;
    this.activeMode = beat.mode;
    this.targetDarkness = beat.darkness;
    this.dissolve = 1.0;

    if (this.tableauHandle) {
      this.scene.remove(this.tableauHandle.group);
      this.tableauHandle.dispose();
      this.tableauHandle = null;
    }
    if (this.riverHandle) {
      this.scene.remove(this.riverHandle.group);
      this.riverHandle.dispose();
      this.riverHandle = null;
    }

    if (beat.mode === 'tableau') {
      this.skyDome.visible = false;
      this.tableauHandle = buildTableauRelief(
        beat.scenePlate ?? './assets/scenes/scene_01_nellie_thames.jpg',
        beat.atmosphere,
        beat.accentType ?? 'none',
        this.bundle
      );
      this.scene.add(this.tableauHandle.group);
      this.camera.position.set(0, 0, 9.2);
      this.camera.lookAt(0, 0, 0);
      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
    } else {
      this.skyDome.visible = true;
      this.riverHandle = buildRiverScene(beat.riverProfile ?? 'coast', this.bundle);
      this.scene.add(this.riverHandle.group);
      this.riverT = 0.06;
      this.riverLateral = 0;
      this.rudder = 0;
      this.capstanProgress = 0;
    }
  }

  setCardOffset(offset: [number, number, number] = [0, 0, 0]): void {
    this.cardOffset = offset;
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
    this.riverT = THREE.MathUtils.clamp(t, 0.04, 0.94);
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
      const mat = (obj as THREE.Mesh).material as unknown as
        | { uniforms?: Record<string, { value: number }> }
        | undefined;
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

      if (dt > 0) {
        this.fpsSamples.push(1 / dt);
        if (this.fpsSamples.length > 45) {
          const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
          this.fpsSamples = [];
          this.compositeMat.uniforms.uEdgeTier.value = avg < 34 ? 2.0 : 1.0;
        }
      }

      this.darkness = THREE.MathUtils.lerp(this.darkness, this.targetDarkness, 1 - Math.exp(-dt * 3.5));
      this.dissolve = Math.max(0, this.dissolve - dt * 1.45);
      this.shoalPulse = Math.max(0, this.shoalPulse - dt * 0.25);
      this.tremor = Math.max(0, this.tremor - dt * 2.4);
      this.pointerLook.x = THREE.MathUtils.lerp(this.pointerLook.x, this.targetPointerLook.x, 1 - Math.exp(-dt * 5));
      this.pointerLook.y = THREE.MathUtils.lerp(this.pointerLook.y, this.targetPointerLook.y, 1 - Math.exp(-dt * 5));

      if (this.activeMode === 'tableau' && this.tableauHandle) {
        this.smoothOffset.lerp(new THREE.Vector3(...this.cardOffset), 1 - Math.exp(-dt * 2.6));
        this.tableauHandle.update(
          elapsed,
          this.darkness,
          this.pointerLook.x,
          this.pointerLook.y,
          [this.smoothOffset.x, this.smoothOffset.y, this.smoothOffset.z],
          this.loupeActive,
          this.loupePos
        );
        this.camera.position.set(
          this.pointerLook.x * 0.48,
          -this.pointerLook.y * 0.28,
          9.0
        );
        this.camera.lookAt(0, 0, 0);
        this.renderer.setRenderTarget(null);
        this.renderer.render(this.scene, this.camera);
        return;
      }

      if (this.activeMode === 'river' && this.riverHandle) {
        this.skyDome.position.copy(this.camera.position);
        this.setSceneUniforms(this.darkness, 0.0);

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
          this.rudder = THREE.MathUtils.lerp(this.rudder, -this.riverLateral * 0.12, dt * 2.5);
          this.riverLateral = THREE.MathUtils.lerp(this.riverLateral, Math.sin(this.riverT * 10) * 1.4, dt * 1.2);
          this.capstanSpin += dt * 0.45;
        }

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

        let hoveredLandmark: RiverLandmark | null = null;
        for (const lm of this.riverHandle.landmarks) {
          if (Math.abs(lm.t - this.riverT) < 0.16) {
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

        this.renderer.setRenderTarget(this.colorTarget);
        this.renderer.clear();
        this.renderer.render(this.scene, this.camera);

        if (this.compositeMat.uniforms.uEdgeTier.value < 1.5) {
          this.setSceneUniforms(this.darkness, 1.0);
          this.renderer.setRenderTarget(this.normalTarget);
          this.renderer.clear();
          this.renderer.render(this.scene, this.camera);
          this.setSceneUniforms(this.darkness, 0.0);
        }

        this.compositeMat.uniforms.uDarkness.value = this.darkness;
        this.compositeMat.uniforms.uDissolve.value = this.dissolve;

        this.renderer.setRenderTarget(null);
        this.renderer.render(this.compositeScene, this.compositeCam);
      }
    };

    tick();
  }

  dispose(): void {
    cancelAnimationFrame(this.animFrame);
    this.resizeObserver.disconnect();
    this.tableauHandle?.dispose();
    this.riverHandle?.dispose();
    this.skyDome.geometry.dispose();
    this.skyMat.dispose();
    this.bundle.dispose();
    this.colorTarget.dispose();
    this.normalTarget.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
