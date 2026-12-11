import * as THREE from 'three';
import type { BeatAtmosphere } from '../content/part1-beats';
import type { WoodcutTextureBundle } from './textures/ProceduralWoodcutTextures';

export interface TableauReliefHandle {
  group: THREE.Group;
  update: (
    time: number,
    darkness: number,
    pointerX: number,
    pointerY: number,
    cardOffset: [number, number, number],
    loupeActive: boolean,
    loupePos: { x: number; y: number }
  ) => void;
  dispose: () => void;
}

/**
 * Generates a smooth procedural relief heightmap from an engraving plate:
 * - Combines vertical perspective depth (lower foreground projects forward, upper sky recedes)
 * - Adds blurred structural ink mass so trees, ship hulls, and desks gain subtle 3D parallax relief
 */
function buildDepthMapTexture(img: HTMLImageElement): THREE.CanvasTexture {
  const w = 160;
  const h = 90;
  const c1 = document.createElement('canvas');
  c1.width = w;
  c1.height = h;
  const ctx1 = c1.getContext('2d')!;
  ctx1.drawImage(img, 0, 0, w, h);
  const src = ctx1.getImageData(0, 0, w, h);

  // Compute raw height field: foreground bottom + dark foreground ink structures protrude forward
  const raw = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const vNorm = y / (h - 1); // 0 top (sky) -> 1 bottom (foreground)
    const groundBias = Math.pow(vNorm, 1.35) * 0.65;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const lum = (src.data[idx] * 0.299 + src.data[idx + 1] * 0.587 + src.data[idx + 2] * 0.114) / 255;
      const inkMass = (1.0 - lum) * (0.2 + vNorm * 0.45);
      raw[y * w + x] = Math.min(1.0, groundBias + inkMass * 0.55);
    }
  }

  // 3-pass separable box blur so relief displacement is silky smooth with zero spiky vertices
  let bufA = raw;
  let bufB = new Float32Array(w * h);
  const rad = 4;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0, cnt = 0;
        for (let k = -rad; k <= rad; k++) {
          const xx = Math.max(0, Math.min(w - 1, x + k));
          sum += bufA[y * w + xx];
          cnt++;
        }
        bufB[y * w + x] = sum / cnt;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0, cnt = 0;
        for (let k = -rad; k <= rad; k++) {
          const yy = Math.max(0, Math.min(h - 1, y + k));
          sum += bufB[yy * w + x];
          cnt++;
        }
        bufA[y * w + x] = sum / cnt;
      }
    }
  }

  const out = ctx1.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const val = Math.round(Math.max(0, Math.min(1, bufA[i])) * 255);
    out.data[i * 4] = val;
    out.data[i * 4 + 1] = val;
    out.data[i * 4 + 2] = val;
    out.data[i * 4 + 3] = 255;
  }
  ctx1.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(c1);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function buildTableauRelief(
  scenePlateUrl: string,
  atmosphere: BeatAtmosphere,
  accentType: 'none' | 'colonial-red' | 'torch-amber',
  bundle: WoodcutTextureBundle
): TableauReliefHandle {
  const group = new THREE.Group();

  // Fallback white-to-grey texture until image finishes decoding
  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.width = 4;
  fallbackCanvas.height = 4;
  const fctx = fallbackCanvas.getContext('2d')!;
  fctx.fillStyle = '#e8dcc5';
  fctx.fillRect(0, 0, 4, 4);
  const plateTex = new THREE.Texture(fallbackCanvas);
  plateTex.needsUpdate = true;

  const depthFallback = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  depthFallback.needsUpdate = true;
  let generatedDepthTex: THREE.CanvasTexture | null = null;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    plateTex.image = img;
    plateTex.minFilter = THREE.LinearMipmapLinearFilter;
    plateTex.magFilter = THREE.LinearFilter;
    plateTex.generateMipmaps = true;
    plateTex.anisotropy = 4;
    plateTex.needsUpdate = true;

    generatedDepthTex = buildDepthMapTexture(img);
    reliefMat.uniforms.tDepthMap.value = generatedDepthTex;
  };
  img.src = scenePlateUrl;

  const accentCode = accentType === 'colonial-red' ? 0.5 : accentType === 'torch-amber' ? 1.0 : 0.0;

  const reliefMat = new THREE.ShaderMaterial({
    uniforms: {
      tPlate: { value: plateTex },
      tDepthMap: { value: depthFallback },
      tPaper: { value: bundle.paperGrain },
      uDarkness: { value: 0.1 },
      uTime: { value: 0 },
      uDepthScale: { value: 1.9 },
      uAccentType: { value: accentCode },
      uCandleFlicker: { value: atmosphere === 'candle-flicker' || atmosphere === 'fire-embers' ? 1.0 : 0.0 },
      uLoupeActive: { value: 0.0 },
      uLoupePos: { value: new THREE.Vector2(0.5, 0.5) },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uOutputNormal: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform sampler2D tDepthMap;
      uniform float uDepthScale;
      varying vec2 vUv;
      varying float vDepth;

      void main() {
        vUv = uv;
        float d = texture2D(tDepthMap, uv).r;
        vDepth = d;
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
      uniform float uOutputNormal;

      varying vec2 vUv;
      varying float vDepth;

      void paletteAt(float d, out vec3 paper, out vec3 ink) {
        vec3 p0 = vec3(0.953, 0.918, 0.847); // #F3EAD8
        vec3 i0 = vec3(0.135, 0.104, 0.082);
        vec3 p1 = vec3(0.905, 0.842, 0.718); // #E8D8B8
        vec3 i1 = vec3(0.106, 0.080, 0.062);
        vec3 p2 = vec3(0.792, 0.728, 0.612); // #C9B99B
        vec3 i2 = vec3(0.075, 0.064, 0.056);
        vec3 p3 = vec3(0.700, 0.675, 0.620);
        vec3 i3 = vec3(0.055, 0.058, 0.066);

        float t = clamp(d, 0.0, 1.0) * 3.0;
        if (t < 1.0) {
          paper = mix(p0, p1, t);
          ink = mix(i0, i1, t);
        } else if (t < 2.0) {
          float k = t - 1.0;
          paper = mix(p1, p2, k);
          ink = mix(i1, i2, k);
        } else {
          float k = t - 2.0;
          paper = mix(p2, p3, k);
          ink = mix(i2, i3, k);
        }
      }

      void main() {
        if (uOutputNormal > 0.5) {
          gl_FragColor = vec4(0.5, 0.5, 1.0, 1.0);
          return;
        }

        vec2 uv = vUv;
        float loupeRing = 0.0;
        float insideLoupe = 0.0;
        if (uLoupeActive > 0.5) {
          vec2 delta = (uv - uLoupePos) * vec2(1.77, 1.0);
          float dist = length(delta);
          if (dist < 0.175) {
            uv = uLoupePos + (uv - uLoupePos) * 0.58;
            insideLoupe = 1.0;
          }
          loupeRing = smoothstep(0.179, 0.176, dist) * (1.0 - smoothstep(0.172, 0.169, dist));
        }

        vec3 src = texture2D(tPlate, clamp(uv, 0.002, 0.998)).rgb;
        float lum = dot(src, vec3(0.299, 0.587, 0.114));

        // Preserve full sculpted engraving halftone gradation, deepening slightly with uDarkness
        float engraved = clamp(lum * (1.03 - uDarkness * 0.24), 0.0, 1.0);
        if (insideLoupe > 0.5) {
          engraved = smoothstep(0.12, 0.90, engraved);
        }

        vec3 paperCol, inkCol;
        paletteAt(uDarkness, paperCol, inkCol);
        vec3 rgb = mix(inkCol, paperCol, engraved);

        // Subtle candle / firelight pulse in warm sepia-amber highlights
        if (uCandleFlicker > 0.5) {
          float flicker = 0.85 + 0.15 * sin(uTime * 7.3 + sin(uTime * 13.1));
          float glow = smoothstep(0.55, 0.95, lum) * (1.0 - length(uv - vec2(0.52, 0.45)) * 1.1);
          rgb = mix(rgb, vec3(0.89, 0.62, 0.25) * flicker, clamp(glow * 0.34, 0.0, 0.34));
        }

        // Subtle colonial map red tint on Beat 3 & 6 bright regions
        if (uAccentType > 0.2 && uAccentType < 0.75) {
          float redness = max(0.0, src.r - src.b);
          rgb = mix(rgb, vec3(0.56, 0.16, 0.12), clamp(redness * 1.6, 0.0, 0.7));
        }

        // Laid paper grain
        float tooth = texture2D(tPaper, uv * 4.5).r;
        rgb *= mix(1.0, tooth, 0.06);

        // Vignette tightening with uDarkness
        float vigDist = length(vUv - vec2(0.5));
        float vig = smoothstep(0.45, 0.98 - uDarkness * 0.16, vigDist);
        rgb = mix(rgb, inkCol * 0.75, vig * (0.12 + uDarkness * 0.35));

        if (loupeRing > 0.01) {
          rgb = mix(rgb, vec3(0.68, 0.51, 0.25), loupeRing * 0.95);
        }

        // Pack into RGB directly via bypass marker or let composite pass render straight
        gl_FragColor = vec4(rgb, 1.0);
      }
    `,
  });

  // Oversized 16:9 relief plane so parallax never shows border edges
  const reliefGeo = new THREE.PlaneGeometry(18.2, 10.24, 112, 64);
  const reliefMesh = new THREE.Mesh(reliefGeo, reliefMat);
  group.add(reliefMesh);

  // Real 3D atmospheric particles drifting in depth space in front of the engraving
  const particleCount = atmosphere === 'fire-embers' || atmosphere === 'candle-flicker' ? 95 : 140;
  const pPos = new Float32Array(particleCount * 3);
  const pVel = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 16;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 8.5;
    pPos[i * 3 + 2] = 0.8 + Math.random() * 2.4;
    pVel[i * 3] = (Math.random() - 0.5) * 0.25 + (atmosphere === 'thames-mist' || atmosphere === 'roman-fog' ? 0.28 : 0.05);
    pVel[i * 3 + 1] =
      atmosphere === 'fire-embers' || atmosphere === 'cliff-smoke' || atmosphere === 'candle-flicker'
        ? 0.22 + Math.random() * 0.35
        : (Math.random() - 0.5) * 0.06;
    pVel[i * 3 + 2] = 0;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));

  const isEmber = atmosphere === 'fire-embers' || atmosphere === 'candle-flicker';
  const pMat = new THREE.PointsMaterial({
    size: isEmber ? 0.08 : 0.16,
    color: isEmber ? 0xe59a42 : 0xf2ead7,
    transparent: true,
    opacity: isEmber ? 0.72 : 0.24,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  const update = (
    time: number,
    darkness: number,
    pointerX: number,
    pointerY: number,
    cardOffset: [number, number, number],
    loupeActive: boolean,
    loupePos: { x: number; y: number }
  ) => {
    reliefMat.uniforms.uTime.value = time;
    reliefMat.uniforms.uDarkness.value = darkness;
    reliefMat.uniforms.uLoupeActive.value = loupeActive ? 1.0 : 0.0;
    reliefMat.uniforms.uLoupePos.value.set(loupePos.x, loupePos.y);

    // Subtle 3D parallax sway of the relief mesh + drifting atmosphere
    reliefMesh.rotation.y = pointerX * 0.045 + Math.sin(time * 0.32) * 0.012;
    reliefMesh.rotation.x = -pointerY * 0.025 + Math.cos(time * 0.27) * 0.008;
    reliefMesh.position.x = -cardOffset[0] * 0.8;
    reliefMesh.position.y = -cardOffset[1] * 0.6;
    reliefMesh.position.z = cardOffset[2] * 0.9;

    const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < particleCount; i++) {
      arr[i * 3] += pVel[i * 3] * 0.016;
      arr[i * 3 + 1] += pVel[i * 3 + 1] * 0.016;
      if (arr[i * 3] > 8.5) arr[i * 3] = -8.5;
      if (arr[i * 3] < -8.5) arr[i * 3] = 8.5;
      if (arr[i * 3 + 1] > 4.6) arr[i * 3 + 1] = -4.6;
      if (arr[i * 3 + 1] < -4.6) arr[i * 3 + 1] = 4.6;
    }
    attr.needsUpdate = true;
  };

  return {
    group,
    update,
    dispose: () => {
      reliefGeo.dispose();
      reliefMat.dispose();
      plateTex.dispose();
      depthFallback.dispose();
      generatedDepthTex?.dispose();
      pGeo.dispose();
      pMat.dispose();
    },
  };
}
