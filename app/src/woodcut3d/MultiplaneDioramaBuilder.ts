import * as THREE from 'three';
import type { BeatAtmosphere, BeatCharacterCue, ForegroundLayerKind } from '../content/part1-beats';
import type { WoodcutTextureBundle } from './textures/ProceduralWoodcutTextures';

export interface MultiplaneDioramaHandle {
  group: THREE.Group;
  setCharacterCue: (cue: BeatCharacterCue | null) => void;
  update: (
    time: number,
    darkness: number,
    dt: number,
    pointerX: number,
    pointerY: number,
    cardOffset: [number, number, number],
    loupeActive: boolean,
    loupePos: { x: number; y: number },
    aspect?: number
  ) => void;
  dispose: () => void;
}

const FG_LAYER_URLS: Record<Exclude<ForegroundLayerKind, 'none'>, string> = {
  rigging: './assets/layers/fg-ship-rigging.png',
  arch: './assets/layers/fg-victorian-arch.png',
  lianas: './assets/layers/fg-jungle-lianas.png',
  cabin: './assets/layers/fg-cabin-frame.png',
  reeds: './assets/layers/fg-marsh-reeds.png',
};

function buildReliefDepthMap(img: HTMLImageElement): THREE.CanvasTexture {
  const w = 128;
  const h = 72;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h);

  const raw = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const vNorm = y / (h - 1);
    const groundBias = Math.pow(vNorm, 1.35) * 0.65;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const lum = (src.data[idx] * 0.299 + src.data[idx + 1] * 0.587 + src.data[idx + 2] * 0.114) / 255;
      raw[y * w + x] = Math.min(1.0, groundBias + (1.0 - lum) * (0.18 + vNorm * 0.42));
    }
  }

  let bufA = raw;
  let bufB = new Float32Array(w * h);
  const rad = 3;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0, cnt = 0;
        for (let k = -rad; k <= rad; k++) {
          sum += bufA[y * w + Math.max(0, Math.min(w - 1, x + k))];
          cnt++;
        }
        bufB[y * w + x] = sum / cnt;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0, cnt = 0;
        for (let k = -rad; k <= rad; k++) {
          sum += bufB[Math.max(0, Math.min(h - 1, y + k)) * w + x];
          cnt++;
        }
        bufA[y * w + x] = sum / cnt;
      }
    }
  }

  const out = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = Math.round(Math.max(0, Math.min(1, bufA[i])) * 255);
    out.data[i * 4] = v;
    out.data[i * 4 + 1] = v;
    out.data[i * 4 + 2] = v;
    out.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function buildMultiplaneDiorama(
  scenePlateUrl: string,
  fgLayer: ForegroundLayerKind,
  inSceneProp: string | undefined,
  atmosphere: BeatAtmosphere,
  accentType: 'none' | 'colonial-red' | 'torch-amber',
  bundle: WoodcutTextureBundle
): MultiplaneDioramaHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const makeBlankTex = (color = '#e8dcc5') => {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 4, 4);
    const t = new THREE.Texture(c);
    t.needsUpdate = true;
    return track(t);
  };

  const plateTex = makeBlankTex('#e8dcc5');
  const depthFallback = track(new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1));
  depthFallback.needsUpdate = true;
  let generatedDepth: THREE.CanvasTexture | null = null;

  const loadInto = (url: string, onLoaded: (img: HTMLImageElement) => void) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => onLoaded(img);
    img.src = url;
  };

  loadInto(scenePlateUrl, (img) => {
    plateTex.image = img;
    plateTex.minFilter = THREE.LinearMipmapLinearFilter;
    plateTex.magFilter = THREE.LinearFilter;
    plateTex.generateMipmaps = true;
    plateTex.anisotropy = 4;
    plateTex.needsUpdate = true;
    generatedDepth = buildReliefDepthMap(img);
    midMat.uniforms.tDepthMap.value = generatedDepth;
  });

  const accentCode = accentType === 'colonial-red' ? 0.5 : accentType === 'torch-amber' ? 1.0 : 0.0;
  const isFlicker = atmosphere === 'candle-flicker' || atmosphere === 'fire-embers' ? 1.0 : 0.0;

  const paletteGlsl = /* glsl */ `
    void paletteAt(float d, out vec3 paper, out vec3 ink) {
      vec3 p0 = vec3(0.953, 0.918, 0.847);
      vec3 i0 = vec3(0.135, 0.104, 0.082);
      vec3 p1 = vec3(0.905, 0.842, 0.718);
      vec3 i1 = vec3(0.106, 0.080, 0.062);
      vec3 p2 = vec3(0.792, 0.728, 0.612);
      vec3 i2 = vec3(0.075, 0.064, 0.056);
      vec3 p3 = vec3(0.700, 0.675, 0.620);
      vec3 i3 = vec3(0.055, 0.058, 0.066);
      float t = clamp(d, 0.0, 1.0) * 3.0;
      if (t < 1.0) { paper = mix(p0, p1, t); ink = mix(i0, i1, t); }
      else if (t < 2.0) { float k = t - 1.0; paper = mix(p1, p2, k); ink = mix(i1, i2, k); }
      else { float k = t - 2.0; paper = mix(p2, p3, k); ink = mix(i2, i3, k); }
    }
  `;

  // LAYER 0 (z = -5.8): Far Woodcut Sky/Horizon Backdrop (softened mist depth)
  const bgMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        tPlate: { value: plateTex },
        uDarkness: { value: 0.1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tPlate;
        uniform float uDarkness;
        varying vec2 vUv;
        ${paletteGlsl}
        void main() {
          vec3 src = texture2D(tPlate, vUv).rgb;
          float lum = dot(src, vec3(0.299, 0.587, 0.114));
          vec3 paperCol, inkCol;
          paletteAt(uDarkness, paperCol, inkCol);
          vec3 rgb = mix(inkCol, paperCol, clamp(lum * (1.0 - uDarkness * 0.2), 0.0, 1.0));
          rgb = mix(rgb, paperCol, 0.34);
          gl_FragColor = vec4(rgb, 1.0);
        }
      `,
    })
  );
  const bgMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(29.0, 16.3)), bgMat);
  bgMesh.position.set(0, 0, -5.8);
  group.add(bgMesh);

  // LAYER 1 (z = -2.2): Midground Woodcut Relief Plane (depth-displaced + candle flicker + Brass Loupe)
  const midMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        tPlate: { value: plateTex },
        tDepthMap: { value: depthFallback },
        tPaper: { value: bundle.paperGrain },
        uDarkness: { value: 0.1 },
        uTime: { value: 0 },
        uDepthScale: { value: 1.45 },
        uAccentType: { value: accentCode },
        uCandleFlicker: { value: isFlicker },
        uLoupeActive: { value: 0.0 },
        uLoupePos: { value: new THREE.Vector2(0.5, 0.5) },
      },
      vertexShader: /* glsl */ `
        uniform sampler2D tDepthMap;
        uniform float uDepthScale;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          float d = texture2D(tDepthMap, uv).r;
          vec3 pos = position;
          pos.z += (d - 0.35) * uDepthScale;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tPlate;
        uniform sampler2D tPaper;
        uniform float uDarkness;
        uniform float uTime;
        uniform float uAccentType;
        uniform float uCandleFlicker;
        uniform float uLoupeActive;
        uniform vec2 uLoupePos;
        varying vec2 vUv;
        ${paletteGlsl}
        void main() {
          vec2 uv = vUv;
          float loupeRing = 0.0;
          float insideLoupe = 0.0;
          if (uLoupeActive > 0.5) {
            float dist = length((uv - uLoupePos) * vec2(1.77, 1.0));
            if (dist < 0.175) {
              uv = uLoupePos + (uv - uLoupePos) * 0.58;
              insideLoupe = 1.0;
            }
            loupeRing = smoothstep(0.179, 0.176, dist) * (1.0 - smoothstep(0.172, 0.169, dist));
          }
          vec3 src = texture2D(tPlate, clamp(uv, 0.002, 0.998)).rgb;
          float lum = dot(src, vec3(0.299, 0.587, 0.114));
          float engraved = clamp(lum * (1.04 - uDarkness * 0.24), 0.0, 1.0);
          if (insideLoupe > 0.5) engraved = smoothstep(0.12, 0.90, engraved);

          vec3 paperCol, inkCol;
          paletteAt(uDarkness, paperCol, inkCol);
          vec3 rgb = mix(inkCol, paperCol, engraved);

          if (uCandleFlicker > 0.5) {
            float flicker = 0.85 + 0.15 * sin(uTime * 7.3 + sin(uTime * 13.1));
            float glow = smoothstep(0.55, 0.95, lum) * (1.0 - length(uv - vec2(0.52, 0.45)) * 1.1);
            rgb = mix(rgb, vec3(0.89, 0.62, 0.25) * flicker, clamp(glow * 0.34, 0.0, 0.34));
          }
          if (uAccentType > 0.2 && uAccentType < 0.75) {
            float redness = max(0.0, src.r - src.b);
            rgb = mix(rgb, vec3(0.56, 0.16, 0.12), clamp(redness * 1.6, 0.0, 0.7));
          }
          float tooth = texture2D(tPaper, uv * 4.5).r;
          rgb *= mix(1.0, tooth, 0.06);
          if (loupeRing > 0.01) rgb = mix(rgb, vec3(0.68, 0.51, 0.25), loupeRing * 0.95);
          gl_FragColor = vec4(rgb, 1.0);
        }
      `,
    })
  );
  const midMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(21.5, 12.1, 96, 54)), midMat);
  midMesh.position.set(0, 0, -2.2);
  group.add(midMesh);

  // LAYER 2 (z = +0.55): IN-SCENE 2D Woodcut Character Cutout + Optional In-Scene Framed Prop
  const emptyTransparent = track(new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1));
  emptyTransparent.needsUpdate = true;

  const charTextureCache = new Map<string, THREE.Texture>();
  const getPortraitTex = (url: string, cb: (tex: THREE.Texture) => void) => {
    const cached = charTextureCache.get(url);
    if (cached) {
      cb(cached);
      return;
    }
    const t = makeBlankTex('#000000');
    t.image = new Image();
    loadInto(url, (img) => {
      t.image = img;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      charTextureCache.set(url, t);
      cb(t);
    });
  };

  const charMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        tCurr: { value: emptyTransparent },
        tPrev: { value: emptyTransparent },
        uBlend: { value: 1.0 },
        uOpacity: { value: 0.0 },
        uDarkness: { value: 0.1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tCurr;
        uniform sampler2D tPrev;
        uniform float uBlend;
        uniform float uOpacity;
        uniform float uDarkness;
        varying vec2 vUv;
        ${paletteGlsl}
        void main() {
          vec4 c = texture2D(tCurr, vUv);
          vec4 p = texture2D(tPrev, vUv);
          vec4 mixed = mix(p, c, uBlend);
          if (mixed.a < 0.04 || uOpacity < 0.02) discard;

          float lum = dot(mixed.rgb, vec3(0.299, 0.587, 0.114));
          vec3 paperCol, inkCol;
          paletteAt(uDarkness, paperCol, inkCol);
          vec3 rgb = mix(inkCol, paperCol, clamp(lum * 1.06, 0.0, 1.0));
          gl_FragColor = vec4(rgb, mixed.a * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
    })
  );
  const charMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(3.2, 4.25)), charMat);
  charMesh.position.set(-2.5, -0.55, 0.55);
  group.add(charMesh);

  let currentPortraitUrl = '';
  let targetCharOpacity = 0;
  let targetCharX = -2.55;
  let charBlend = 1.0;

  if (inSceneProp === 'kurtz-torchbearer') {
    const propTex = track(new THREE.TextureLoader().load('./assets/portraits/kurtz-torchbearer-raw.jpg'));
    propTex.colorSpace = THREE.SRGBColorSpace;
    propTex.minFilter = THREE.LinearMipmapLinearFilter;
    propTex.magFilter = THREE.LinearFilter;
    const frameMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.78, 2.38, 0.08)),
      track(new THREE.MeshBasicMaterial({ color: 0x1a1410 }))
    );
    frameMesh.position.set(2.45, 0.55, 0.25);
    frameMesh.rotation.y = -0.18;
    const artMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.62, 2.22)),
      track(new THREE.MeshBasicMaterial({ map: propTex }))
    );
    artMesh.position.set(0, 0, 0.05);
    frameMesh.add(artMesh);
    group.add(frameMesh);
  }

  // LAYER 3 (z = +2.75): Transparent Foreground Woodcut Proscenium Framing Cutout
  let fgMesh: THREE.Mesh | null = null;
  let fgMat: THREE.ShaderMaterial | null = null;
  if (fgLayer !== 'none') {
    const blankCanvas = document.createElement('canvas');
    blankCanvas.width = 1;
    blankCanvas.height = 1;
    const fgTex = track(new THREE.Texture(blankCanvas));
    fgTex.needsUpdate = true;
    loadInto(FG_LAYER_URLS[fgLayer], (img) => {
      fgTex.image = img;
      fgTex.minFilter = THREE.LinearMipmapLinearFilter;
      fgTex.magFilter = THREE.LinearFilter;
      fgTex.generateMipmaps = true;
      fgTex.needsUpdate = true;
    });

    fgMat = track(
      new THREE.ShaderMaterial({
        uniforms: {
          tFg: { value: fgTex },
          uDarkness: { value: 0.1 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D tFg;
          uniform float uDarkness;
          varying vec2 vUv;
          ${paletteGlsl}
          void main() {
            vec4 tex = texture2D(tFg, vUv);
            if (tex.a < 0.06) discard;
            float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
            vec3 paperCol, inkCol;
            paletteAt(uDarkness, paperCol, inkCol);
            // Foreground silhouette slightly deeper ink contrast for true paper-theater separation
            vec3 rgb = mix(inkCol * 0.85, paperCol * 0.92, lum);
            gl_FragColor = vec4(rgb, tex.a);
          }
        `,
        transparent: true,
        depthWrite: false,
      })
    );
    fgMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(9.6, 5.4)), fgMat);
    fgMesh.position.set(0, 0, 2.75);
    group.add(fgMesh);
  }

  // Atmospheric drifting mist / smoke / embers between Layers 1 and 3
  const pCount = isFlicker > 0.5 ? 90 : 120;
  const pPos = new Float32Array(pCount * 3);
  const pVel = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 14;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 7.5;
    pPos[i * 3 + 2] = -0.8 + Math.random() * 2.6;
    pVel[i * 3] = (Math.random() - 0.5) * 0.25 + (atmosphere === 'thames-mist' || atmosphere === 'roman-fog' ? 0.28 : 0.04);
    pVel[i * 3 + 1] = isFlicker > 0.5 || atmosphere === 'cliff-smoke' ? 0.24 + Math.random() * 0.32 : (Math.random() - 0.5) * 0.05;
  }
  const pGeo = track(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = track(
    new THREE.PointsMaterial({
      size: isFlicker > 0.5 ? 0.075 : 0.14,
      color: isFlicker > 0.5 ? 0xe6983c : 0xf2ead7,
      transparent: true,
      opacity: isFlicker > 0.5 ? 0.68 : 0.22,
      depthWrite: false,
    })
  );
  group.add(new THREE.Points(pGeo, pMat));

  const setCharacterCue = (cue: BeatCharacterCue | null) => {
    if (!cue) {
      targetCharOpacity = 0;
      return;
    }
    targetCharOpacity = 1;
    targetCharX = cue.side === 'right' ? 2.55 : -2.55;
    if (cue.portraitSrc !== currentPortraitUrl) {
      const prevTex = charMat.uniforms.tCurr.value;
      currentPortraitUrl = cue.portraitSrc;
      getPortraitTex(cue.portraitSrc, (nextTex) => {
        charMat.uniforms.tPrev.value = prevTex;
        charMat.uniforms.tCurr.value = nextTex;
        charBlend = prevTex === emptyTransparent ? 1.0 : 0.0;
      });
    }
  };

  const update = (
    time: number,
    darkness: number,
    dt: number,
    pointerX: number,
    pointerY: number,
    cardOffset: [number, number, number],
    loupeActive: boolean,
    loupePos: { x: number; y: number },
    aspect = 1.6
  ) => {
    bgMat.uniforms.uDarkness.value = darkness;
    midMat.uniforms.uTime.value = time;
    midMat.uniforms.uDarkness.value = darkness;
    midMat.uniforms.uLoupeActive.value = loupeActive ? 1.0 : 0.0;
    midMat.uniforms.uLoupePos.value.set(loupePos.x, loupePos.y);
    charMat.uniforms.uDarkness.value = darkness;
    if (fgMat) fgMat.uniforms.uDarkness.value = darkness;

    // Cross-fade character emotion texture & slide smoothly inside the 3D scene
    const xScale = THREE.MathUtils.clamp(aspect / 1.35, 0.28, 1.0);
    const mobileLiftY = aspect < 0.85 ? 0.55 : 0.0;
    charBlend = Math.min(1.0, charBlend + dt * 2.4);
    charMat.uniforms.uBlend.value = charBlend;
    charMat.uniforms.uOpacity.value = THREE.MathUtils.lerp(
      charMat.uniforms.uOpacity.value,
      targetCharOpacity,
      1 - Math.exp(-dt * 6)
    );
    charMesh.position.x = THREE.MathUtils.lerp(charMesh.position.x, targetCharX * xScale, 1 - Math.exp(-dt * 5));
    charMesh.position.y = -0.52 + mobileLiftY + Math.sin(time * 1.1) * 0.02;

    // Subtle multiplane parallax counter-drift for unmistakable diorama depth
    midMesh.position.x = -cardOffset[0] * 0.55;
    midMesh.position.y = -cardOffset[1] * 0.45;
    midMesh.position.z = -2.2 + cardOffset[2] * 0.65;
    bgMesh.position.x = -cardOffset[0] * 0.2;
    bgMesh.position.y = -cardOffset[1] * 0.15;
    if (fgMesh) {
      fgMesh.scale.x = aspect < 1.0 ? THREE.MathUtils.clamp(aspect / 1.5, 0.42, 1.0) : 1.0;
      fgMesh.position.x = -pointerX * 0.14 - cardOffset[0] * 0.9;
      fgMesh.position.y = pointerY * 0.08 - cardOffset[1] * 0.7;
    }

    const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < pCount; i++) {
      arr[i * 3] += pVel[i * 3] * dt;
      arr[i * 3 + 1] += pVel[i * 3 + 1] * dt;
      if (arr[i * 3] > 7.5) arr[i * 3] = -7.5;
      if (arr[i * 3] < -7.5) arr[i * 3] = 7.5;
      if (arr[i * 3 + 1] > 4.0) arr[i * 3 + 1] = -4.0;
      if (arr[i * 3 + 1] < -4.0) arr[i * 3 + 1] = 4.0;
    }
    attr.needsUpdate = true;
  };

  return {
    group,
    setCharacterCue,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
