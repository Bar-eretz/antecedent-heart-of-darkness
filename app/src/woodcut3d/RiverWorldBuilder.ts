import * as THREE from 'three';
import type { BeatCharacterCue } from '../content/part1-beats';
import type { WoodcutTextureBundle } from './textures/ProceduralWoodcutTextures';

export interface RiverLandmark {
  id: string;
  t: number;
  title: string;
  note: string;
  position: THREE.Vector3;
}

export interface RiverSceneHandle {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  landmarks: RiverLandmark[];
  shoals: Array<{ t: number; offset: number; radius: number }>;
  setCharacterCue: (cue: BeatCharacterCue | null) => void;
  setSteamerTransform: (
    t: number,
    lateralOffset: number,
    rudderAngle: number,
    speed: number,
    capstanSpin: number,
    darkness: number,
    shoalPulse: number,
    time: number,
    dt: number,
    pointerX: number,
    pointerY: number,
    aspect?: number
  ) => { bowWorldPos: THREE.Vector3; lookTarget: THREE.Vector3 };
  dispose: () => void;
}

const RIVER_PALETTE_GLSL = /* glsl */ `
  void paletteAt(float d, out vec3 paper, out vec3 ink) {
    vec3 p0 = vec3(0.953, 0.918, 0.847); // #F3EAD8 Thames / Day
    vec3 i0 = vec3(0.135, 0.104, 0.082);
    vec3 p1 = vec3(0.905, 0.842, 0.718); // #E8D8B8 Ivory / Haze
    vec3 i1 = vec3(0.106, 0.080, 0.062);
    vec3 p2 = vec3(0.792, 0.728, 0.612); // #C9B99B Deep River / Ember
    vec3 i2 = vec3(0.075, 0.064, 0.056);

    float t = clamp(d, 0.0, 1.0) * 2.0;
    if (t < 1.0) {
      paper = mix(p0, p1, t);
      ink = mix(i0, i1, t);
    } else {
      float k = t - 1.0;
      paper = mix(p1, p2, k);
      ink = mix(i1, i2, k);
    }
  }
`;

function createDirectSkyMaterial(bundle: WoodcutTextureBundle): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uDarkness: { value: 0.22 },
      uTime: { value: 0 },
      uHatch1: { value: bundle.hatchLevels[1] },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDarkness;
      uniform float uTime;
      uniform sampler2D uHatch1;
      varying vec3 vLocalPos;
      ${RIVER_PALETTE_GLSL}

      void main() {
        vec3 n = normalize(vLocalPos);
        float elev = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
        float horizon = smoothstep(0.42, 0.78, elev);

        vec2 skyUv = vec2(n.x * 2.2 + n.z * 1.1 + uTime * 0.008, elev * 3.8);
        float hatch = texture2D(uHatch1, skyUv).r;
        float streak = sin(elev * 76.0 + sin(n.x * 5.0 + uTime * 0.03) * 1.1 + cos(n.z * 4.5) * 0.8) * 0.5 + 0.5;

        float tone = mix(0.94, 0.58 - uDarkness * 0.22, smoothstep(0.46, 0.92, elev));
        tone = mix(tone, mix(hatch, streak, 0.35), (1.0 - (1.0 - horizon) * 0.7) * 0.34);
        tone = clamp(tone, 0.18, 0.98);

        vec3 paper; vec3 ink;
        paletteAt(uDarkness, paper, ink);
        vec3 col = mix(ink, paper, smoothstep(0.08, 0.92, tone));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createDirectWaterMaterial(
  bundle: WoodcutTextureBundle,
  isCoastal: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 0.45 },
      uDarkness: { value: 0.22 },
      uRudder: { value: 0.0 },
      uLateral: { value: 0.0 },
      uShoalPulse: { value: 0.0 },
      uIsCoastal: { value: isCoastal ? 1.0 : 0.0 },
      uHatch1: { value: bundle.hatchLevels[1] },
      uPaper: { value: bundle.paperGrain },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mv = viewMatrix * wp;
        vViewPos = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uDarkness;
      uniform float uRudder;
      uniform float uLateral;
      uniform float uShoalPulse;
      uniform float uIsCoastal;
      uniform sampler2D uHatch1;
      uniform sampler2D uPaper;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      ${RIVER_PALETTE_GLSL}

      void main() {
        float flow = uTime * (1.2 + uSpeed * 2.2);
        vec2 waterUv = vec2(vWorldPos.x * 0.16, vWorldPos.z * 0.14 - flow * 0.42);
        float hatch = texture2D(uHatch1, waterUv).r;
        float grain = texture2D(uPaper, vWorldPos.xz * 0.08).r;

        // Horizontal burin wave engravings moving past the steamer bow
        float waveA = sin(vWorldPos.z * 2.6 - flow * 4.5 + sin(vWorldPos.x * 0.9) * 1.8) * 0.5 + 0.5;
        float waveB = sin(vWorldPos.z * 6.4 - flow * 7.2 + cos(vWorldPos.x * 2.2) * 0.9) * 0.5 + 0.5;
        float ripple = mix(waveA, waveB, 0.42);

        // Diverging V-shaped bow wake behind/around the woodcut bow
        float bowZ = 2.0;
        float distAft = max(0.0, bowZ - vWorldPos.z);
        float wakeSpan = 0.75 + distAft * 0.24;
        float distFromWake = abs(abs(vWorldPos.x - uLateral * 0.18) - wakeSpan);
        float wakeLine = smoothstep(0.45, 0.04, distFromWake) * smoothstep(28.0, 1.5, distAft);

        // Subtle bank darkening along the outer river margins
        float halfSpan = mix(9.5, 22.0, uIsCoastal * step(vWorldPos.x, 0.0));
        float bankEdge = clamp(abs(vWorldPos.x) / halfSpan, 0.0, 1.0);
        float shoreShade = smoothstep(0.68, 1.0, bankEdge) * (1.0 - uIsCoastal * step(vWorldPos.x, 0.0) * 0.7);

        float base = mix(0.84 - uDarkness * 0.25, 0.34, shoreShade * 0.65);
        base += (ripple - 0.5) * 0.22 + wakeLine * 0.26;
        float inked = mix(base, hatch, 0.44);
        inked = smoothstep(0.16, 0.84, inked);

        if (uShoalPulse > 0.01) {
          float ring = sin(vWorldPos.z * 0.8 + vWorldPos.x * 0.6 - uTime * 3.8);
          if (ring > 0.84 && bankEdge > 0.32) {
            inked = 1.0 - inked * 0.85;
          }
        }

        float dist = length(vViewPos);
        float fogFactor = smoothstep(42.0, 110.0, dist);
        float tone = mix(inked, 0.96, fogFactor * 0.94);

        vec3 paper; vec3 ink;
        paletteAt(uDarkness, paper, ink);
        vec3 col = mix(ink, paper, clamp(tone, 0.0, 1.0));
        col *= mix(0.95, 1.04, grain);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createWoodcutCutoutMaterial(
  texture: THREE.Texture,
  bundle: WoodcutTextureBundle,
  options?: {
    opacity?: number;
    fogNear?: number;
    fogFar?: number;
    accentStrength?: number;
    isForegroundBow?: boolean;
  }
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: !options?.isForegroundBow,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: texture },
      uPaper: { value: bundle.paperGrain },
      uDarkness: { value: 0.22 },
      uOpacity: { value: options?.opacity ?? 1.0 },
      uFogNear: { value: options?.fogNear ?? 38.0 },
      uFogFar: { value: options?.fogFar ?? 112.0 },
      uAccentStrength: { value: options?.accentStrength ?? 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uPaper;
      uniform float uDarkness;
      uniform float uOpacity;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform float uAccentStrength;
      varying vec2 vUv;
      varying vec3 vViewPos;
      ${RIVER_PALETTE_GLSL}

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float alpha = tex.a * uOpacity;
        if (alpha < 0.06) discard;

        float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        float tone = smoothstep(0.12, 0.90, lum);
        float grain = texture2D(uPaper, vUv * 2.5).r;

        vec3 paper; vec3 ink;
        paletteAt(uDarkness, paper, ink);
        vec3 col = mix(ink, paper, tone);
        col *= mix(0.95, 1.03, grain);

        if (uAccentStrength > 0.01) {
          // Warm fire-shed amber glow on lighter inner strokes
          vec3 ember = vec3(0.86, 0.44, 0.14);
          col = mix(col, ember, uAccentStrength * smoothstep(0.35, 0.9, tone));
        }

        float dist = max(0.0, -vViewPos.z);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        // Distant horizon trees softly dissolve into parchment horizon mist
        col = mix(col, paper, fogFactor * 0.86);
        float edgeFade = 1.0 - smoothstep(uFogFar - 8.0, uFogFar + 6.0, dist);

        gl_FragColor = vec4(col, alpha * edgeFade);
      }
    `,
  });
}

function createCharacterCutoutMaterial(
  initialTex: THREE.Texture,
  bundle: WoodcutTextureBundle
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMapA: { value: initialTex },
      uMapB: { value: initialTex },
      uCrossfade: { value: 1.0 },
      uOpacity: { value: 0.0 },
      uDarkness: { value: 0.22 },
      uPaper: { value: bundle.paperGrain },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMapA;
      uniform sampler2D uMapB;
      uniform float uCrossfade;
      uniform float uOpacity;
      uniform float uDarkness;
      uniform sampler2D uPaper;
      varying vec2 vUv;
      ${RIVER_PALETTE_GLSL}

      void main() {
        vec4 a = texture2D(uMapA, vUv);
        vec4 b = texture2D(uMapB, vUv);
        vec4 tex = mix(a, b, uCrossfade);
        float alpha = tex.a * uOpacity;
        if (alpha < 0.04) discard;

        float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        float tone = smoothstep(0.12, 0.88, lum);
        float grain = texture2D(uPaper, vUv * 2.2).r;

        vec3 paper; vec3 ink;
        paletteAt(uDarkness, paper, ink);
        vec3 col = mix(ink, paper, tone);
        col *= mix(0.95, 1.03, grain);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

interface StreamingTreeSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  side: -1 | 1;
  baseX: number;
  baseY: number;
  baseZ: number;
  widthScale: number;
}

export function buildRiverScene(
  profile: 'coast' | 'mouth' | 'pool' | 'fire',
  bundle: WoodcutTextureBundle
): RiverSceneHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const isCoastal = profile === 'coast';
  const loader = new THREE.TextureLoader();

  const loadTex = (url: string): THREE.Texture => {
    const tex = loader.load(url);
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    disposables.push(tex);
    return tex;
  };

  // 1. Engraved woodcut sky dome & continuous woodcut water surface
  const skyMat = createDirectSkyMaterial(bundle);
  const skyGeo = new THREE.SphereGeometry(125, 24, 16);
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  const waterGeo = new THREE.PlaneGeometry(86, 150, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = createDirectWaterMaterial(bundle, isCoastal);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, -1.55, -52);
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // Subtle dummy curve retained for downstream telemetry compatibility
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 12),
    new THREE.Vector3(0, 0, -40),
    new THREE.Vector3(0, 0, -90),
    new THREE.Vector3(0, 0, -140),
  ]);

  // 2. Load 100% woodcut tree cutouts (palms, jungle canopies, mangroves)
  const treeTextures = [
    loadTex('./assets/layers/river-tree-mangrove.png'),
    loadTex('./assets/layers/river-tree-palm.png'),
    loadTex('./assets/layers/river-tree-canopy.png'),
  ];

  // Staggered 48 streaming woodcut tree slots along port & starboard riverbanks
  const treeSlots: StreamingTreeSlot[] = [];
  const treeLoopMinZ = -114;
  const treeLoopMaxZ = 10;
  const treeSpanZ = treeLoopMaxZ - treeLoopMinZ;
  const slotCount = 48;

  for (let i = 0; i < slotCount; i++) {
    const texIdx = i % treeTextures.length;
    const tex = treeTextures[texIdx];

    // Aspect ratio guesses matching exported cutouts until image loads
    const aspect = texIdx === 0 ? 1.778 : texIdx === 1 ? 0.75 : 1.0;
    const height = texIdx === 0 ? 5.6 + (i % 3) * 1.1 : texIdx === 1 ? 7.8 + (i % 4) * 1.3 : 8.4 + (i % 3) * 1.4;
    const width = height * aspect;

    const geo = new THREE.PlaneGeometry(width, height);
    const mat = createWoodcutCutoutMaterial(tex, bundle, {
      fogNear: 38.0,
      fogFar: 112.0,
    });
    const mesh = new THREE.Mesh(geo, mat);

    const side: -1 | 1 = i % 2 === 0 ? 1 : -1;
    const tier = i % 3; // 0 = water edge mangrove/palm, 1 = mid canopy, 2 = deep jungle silhouette
    const zStart = treeLoopMinZ + (i / slotCount) * treeSpanZ;

    // Coastal profile opens portside to the sea on the first stretch, with denser jungle on starboard
    const portSeaSpread = isCoastal && side === -1 ? 15.0 + tier * 5.0 : 0.0;
    const bankGap = profile === 'mouth' ? 8.2 : profile === 'pool' ? 7.6 : profile === 'fire' ? 7.2 : 9.4;
    const lateralJitter = ((i * 37) % 10) * 0.28;
    const xPos = side * (bankGap + tier * 4.4 + portSeaSpread + lateralJitter);
    const yPos = -1.75 + height * 0.44 - tier * 0.18;

    const flipX = (i % 4 === 1 || i % 4 === 2) ? -1 : 1;
    mesh.scale.x = flipX;
    mesh.position.set(xPos, yPos, zStart);
    mesh.rotation.y = side * -0.14; // Subtle diorama toe-in facing the water corridor
    mesh.renderOrder = 2 + tier;

    group.add(mesh);
    disposables.push(geo, mat);
    treeSlots.push({
      mesh,
      mat,
      side,
      baseX: xPos,
      baseY: yPos,
      baseZ: zStart,
      widthScale: flipX,
    });
  }

  // 3. Approaching Woodcut Landmarks anchored to narrative progress (t)
  const landmarks: RiverLandmark[] = [];
  let landmarkGroup: {
    t: number;
    sideX: number;
    mesh: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    baseY: number;
  } | null = null;

  if (profile === 'coast') {
    const gunboatTex = loadTex('./assets/layers/river-gunboat-woodcut.png');
    const gunGeo = new THREE.PlaneGeometry(14.5, 8.2);
    const gunMat = createWoodcutCutoutMaterial(gunboatTex, bundle, { fogNear: 46, fogFar: 115 });
    const gunMesh = new THREE.Mesh(gunGeo, gunMat);
    gunMesh.position.set(-10.5, 1.45, -48);
    gunMesh.renderOrder = 5;
    group.add(gunMesh);
    disposables.push(gunGeo, gunMat);
    landmarkGroup = { t: 0.34, sideX: -9.8, mesh: gunMesh, mat: gunMat, baseY: 1.45 };

    landmarks.push(
      {
        id: 'french-man-of-war',
        t: 0.34,
        title: 'French Man-of-War',
        note: 'Firing blind shells into a silent, shadowless green coast.',
        position: new THREE.Vector3(-9.8, 1.6, -24),
      },
      {
        id: 'outer-station-approach',
        t: 0.82,
        title: 'Seat of the Government (Matadi)',
        note: 'Red-brown earth ahead where the coast steamer must drop anchor.',
        position: new THREE.Vector3(6.5, 1.2, -22),
      }
    );
  } else if (profile === 'mouth') {
    landmarks.push({
      id: 'congo-bar-crossing',
      t: 0.5,
      title: 'The River Mouth & Swedes’ Steamer',
      note: '“A dead hippo in the eddy turns more than the sea—I’ll take her right across.”',
      position: new THREE.Vector3(0, 1.0, -24),
    });
  } else if (profile === 'pool') {
    const wreckTex = loadTex('./assets/layers/river-wreck-woodcut.png');
    const wreckGeo = new THREE.PlaneGeometry(11.8, 6.7);
    const wreckMat = createWoodcutCutoutMaterial(wreckTex, bundle, { fogNear: 42, fogFar: 110 });
    const wreckMesh = new THREE.Mesh(wreckGeo, wreckMat);
    wreckMesh.position.set(4.4, 0.65, -24);
    wreckMesh.renderOrder = 6;
    group.add(wreckMesh);
    disposables.push(wreckGeo, wreckMat);
    landmarkGroup = { t: 0.26, sideX: 4.4, mesh: wreckMesh, mat: wreckMat, baseY: 0.65 };

    landmarks.push({
      id: 'sunken-steamer-wreck',
      t: 0.26,
      title: 'Bottom Torn Out on Stones',
      note: 'She lay twisted on the river-stones like a carcass waiting for rivets.',
      position: new THREE.Vector3(4.4, 0.9, -20),
    });
  } else if (profile === 'fire') {
    const fireTex = loadTex('./assets/layers/river-fire-shed-woodcut.png');
    const fireGeo = new THREE.PlaneGeometry(12.6, 7.1);
    const fireMat = createWoodcutCutoutMaterial(fireTex, bundle, {
      fogNear: 44,
      fogFar: 112,
      accentStrength: 0.72,
    });
    const fireMesh = new THREE.Mesh(fireGeo, fireMat);
    fireMesh.position.set(-7.6, 0.95, -36);
    fireMesh.renderOrder = 6;
    group.add(fireMesh);
    disposables.push(fireGeo, fireMat);
    landmarkGroup = { t: 0.45, sideX: -7.6, mesh: fireMesh, mat: fireMat, baseY: 0.95 };

    landmarks.push({
      id: 'burning-grass-shed',
      t: 0.45,
      title: 'The Burning Grass-Shed',
      note: 'Calico and beads in flames while the brickmaker whispers beside the bank.',
      position: new THREE.Vector3(-7.6, 1.3, -20),
    });
  }

  // 4. In-scene 2D woodcut character layer (Layer 2 behind the bow rails)
  const charTexCache = new Map<string, THREE.Texture>();
  const fallbackCharTex = loadTex('./assets/portraits/swede-captain.png');
  charTexCache.set('./assets/portraits/swede-captain.png', fallbackCharTex);

  const charMat = createCharacterCutoutMaterial(fallbackCharTex, bundle);
  const charGeo = new THREE.PlaneGeometry(2.15, 2.75);
  const charMesh = new THREE.Mesh(charGeo, charMat);
  charMesh.position.set(-1.15, -0.08, 1.55);
  charMesh.renderOrder = 14;
  charMesh.visible = false;
  group.add(charMesh);
  disposables.push(charGeo, charMat);

  let currentPortraitUrl = '';
  let charSide: 'left' | 'right' = 'left';
  let charTargetOpacity = 0.0;
  let charCurrentOpacity = 0.0;
  let charCrossfade = 1.0;

  const setCharacterCue = (cue: BeatCharacterCue | null) => {
    if (!cue || !cue.portraitSrc) {
      charTargetOpacity = 0.0;
      return;
    }
    charSide = cue.side;
    charTargetOpacity = 1.0;
    charMesh.visible = true;

    if (cue.portraitSrc !== currentPortraitUrl) {
      let nextTex = charTexCache.get(cue.portraitSrc);
      if (!nextTex) {
        nextTex = loadTex(cue.portraitSrc);
        charTexCache.set(cue.portraitSrc, nextTex);
      }
      if (!currentPortraitUrl) {
        charMat.uniforms.uMapA.value = nextTex;
        charMat.uniforms.uMapB.value = nextTex;
        charCrossfade = 1.0;
      } else {
        charMat.uniforms.uMapA.value = charMat.uniforms.uMapB.value;
        charMat.uniforms.uMapB.value = nextTex;
        charCrossfade = 0.0;
      }
      currentPortraitUrl = cue.portraitSrc;
    }
  };

  // 5. Foreground 2D Woodcut Boat Bow on the Water (Layer 3)
  const bowTex = loadTex('./assets/layers/river-bow-steamer.png');
  const bowGeo = new THREE.PlaneGeometry(6.5, 3.66);
  const bowMat = createWoodcutCutoutMaterial(bowTex, bundle, {
    fogNear: 90.0,
    fogFar: 130.0,
    isForegroundBow: true,
  });
  const bowMesh = new THREE.Mesh(bowGeo, bowMat);
  bowMesh.position.set(0, 0.26, 2.78);
  bowMesh.renderOrder = 18;
  group.add(bowMesh);
  disposables.push(bowGeo, bowMat);

  // 6. River Spray / Fire Ember Particles (minimal crisp woodcut ink/ember motes)
  const particleCount = profile === 'fire' ? 140 : 70;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 18;
    pPos[i * 3 + 1] = Math.random() * 5.5 - 1.0;
    pPos[i * 3 + 2] = -Math.random() * 65 + 2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: profile === 'fire' ? 0xd96b27 : 0x261d14,
    size: profile === 'fire' ? 0.14 : 0.08,
    transparent: true,
    opacity: profile === 'fire' ? 0.85 : 0.42,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);
  disposables.push(pGeo, pMat);

  // Shoal positions along navigation progress t
  const shoals = [
    { t: 0.25, offset: -2.2, radius: 1.9 },
    { t: 0.52, offset: 2.0, radius: 2.1 },
    { t: 0.78, offset: -1.6, radius: 2.0 },
  ];

  // Continuous scroll distance accumulated across frames
  let streamTravelZ = 0;

  const setSteamerTransform: RiverSceneHandle['setSteamerTransform'] = (
    t,
    lateralOffset,
    rudderAngle,
    speed,
    _capstanSpin,
    darkness,
    shoalPulse,
    time,
    dt,
    pointerX,
    pointerY,
    aspect = 1.6
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const clampedLateral = THREE.MathUtils.clamp(lateralOffset, -4.5, 4.5);

    // Update sky and river shader uniforms
    skyMat.uniforms.uDarkness.value = darkness;
    skyMat.uniforms.uTime.value = time;
    skyMesh.position.set(0, 0, 0);

    waterMat.uniforms.uTime.value = time;
    waterMat.uniforms.uSpeed.value = speed;
    waterMat.uniforms.uDarkness.value = darkness;
    waterMat.uniforms.uRudder.value = rudderAngle;
    waterMat.uniforms.uLateral.value = clampedLateral;
    waterMat.uniforms.uShoalPulse.value = shoalPulse;

    // Stream trees continuously toward the bow (slow natural drift even while reading, faster when throttling)
    const glideUnitsPerSec = 5.2 + speed * 9.5;
    streamTravelZ += glideUnitsPerSec * safeDt;

    for (let i = 0; i < treeSlots.length; i++) {
      const slot = treeSlots[i];
      let z = ((slot.baseZ - treeLoopMinZ + streamTravelZ) % treeSpanZ) + treeLoopMinZ;
      if (z > treeLoopMaxZ) z -= treeSpanZ;

      // Subtle lateral sway of the steamer relative to banks
      const swayOffsetX = -clampedLateral * 0.42;
      slot.mesh.position.set(slot.baseX + swayOffsetX, slot.baseY + Math.sin(time * 0.8 + i) * 0.03, z);
      slot.mat.uniforms.uDarkness.value = darkness;
    }

    // Advance woodcut landmark cleanly as navigation progress (t) approaches landmark.t
    if (landmarkGroup) {
      const deltaT = t - landmarkGroup.t; // negative = ahead in distance, 0 = abeam, positive = astern
      const lmZ = THREE.MathUtils.clamp(-20.0 + deltaT * 52.0, -56.0, 12.0);
      landmarkGroup.mesh.position.set(
        landmarkGroup.sideX - clampedLateral * 0.42,
        landmarkGroup.baseY + Math.sin(time * 1.1) * 0.06,
        lmZ
      );
      landmarkGroup.mat.uniforms.uDarkness.value = darkness;
      if (profile === 'fire') {
        landmarkGroup.mat.uniforms.uAccentStrength.value = 0.65 + Math.sin(time * 5.2) * 0.16;
      }
      const lmEntry = landmarks[0];
      if (lmEntry) {
        lmEntry.position.set(landmarkGroup.mesh.position.x, landmarkGroup.baseY + 0.3, lmZ);
      }
    }

    // Boat pitch, heave & rudder roll on foreground 2D bow and standing Captain
    const heaveY = Math.sin(time * 2.15) * 0.028 + Math.cos(time * 1.25) * 0.014;
    const pitchX = Math.sin(time * 1.7) * 0.015;
    const rollZ = -rudderAngle * 0.032 + Math.sin(time * 1.35) * 0.012;
    const bowBaseY = aspect < 0.85 ? 0.48 : 0.26;

    bowMesh.position.set(
      clampedLateral * 0.06 + pointerX * 0.14,
      bowBaseY + heaveY - pointerY * 0.08,
      2.78
    );
    bowMesh.rotation.set(pitchX, rudderAngle * 0.025, rollZ);
    bowMat.uniforms.uDarkness.value = darkness;

    // Update in-scene character (e.g. Swedish Captain standing on bow deck in Beat 10)
    const charXScale = THREE.MathUtils.clamp(aspect / 1.35, 0.32, 1.0);
    const charBaseY = aspect < 0.85 ? 0.42 : 0.14;
    charCurrentOpacity = THREE.MathUtils.lerp(charCurrentOpacity, charTargetOpacity, 1 - Math.exp(-safeDt * 4.5));
    charCrossfade = Math.min(1.0, charCrossfade + safeDt * 3.8);
    if (charCurrentOpacity < 0.01 && charTargetOpacity === 0) {
      charMesh.visible = false;
    } else {
      const targetCharX = (charSide === 'left' ? -1.18 : 1.18) * charXScale + clampedLateral * 0.05 + pointerX * 0.09;
      charMesh.position.x = THREE.MathUtils.lerp(charMesh.position.x, targetCharX, 1 - Math.exp(-safeDt * 5.0));
      charMesh.position.y = charBaseY + heaveY * 0.85 - pointerY * 0.04;
      charMesh.rotation.z = rollZ * 0.7;
      charMat.uniforms.uOpacity.value = charCurrentOpacity;
      charMat.uniforms.uCrossfade.value = charCrossfade;
      charMat.uniforms.uDarkness.value = darkness;
    }

    // Animate particles (river mist or rising fire-shed embers)
    const arr = (pGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
    for (let i = 0; i < particleCount; i++) {
      if (profile === 'fire') {
        arr[i * 3 + 1] += safeDt * (1.2 + (i % 5) * 0.25);
        arr[i * 3] += Math.sin(time * 2.0 + i) * safeDt * 0.35;
        if (arr[i * 3 + 1] > 7.5) arr[i * 3 + 1] = -0.5;
      } else {
        arr[i * 3 + 2] += glideUnitsPerSec * safeDt;
        if (arr[i * 3 + 2] > 5) arr[i * 3 + 2] = -65;
      }
    }
    pGeo.attributes.position.needsUpdate = true;

    const bowWorldPos = new THREE.Vector3(clampedLateral * 0.08 + pointerX * 0.16, 0.36 + heaveY * 0.5, 6.2);
    const lookTarget = new THREE.Vector3(clampedLateral * 0.22 + rudderAngle * 2.1, 0.02, -28);
    return { bowWorldPos, lookTarget };
  };

  const dispose = () => {
    for (const item of disposables) {
      item.dispose();
    }
  };

  return {
    group,
    curve,
    landmarks,
    shoals,
    setCharacterCue,
    setSteamerTransform,
    dispose,
  };
}
