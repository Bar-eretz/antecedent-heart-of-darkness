import * as THREE from 'three';
import type { WoodcutTextureBundle } from '../textures/ProceduralWoodcutTextures';

export interface WoodcutMaterialOptions {
  baseTone?: number; // 0..1 brightness bias
  hatchScale?: number;
  accentType?: number; // 0 = none, 0.5 = colonial red, 1.0 = torch amber
  accentStrength?: number;
  alphaMap?: THREE.Texture;
  doubleSide?: boolean;
  fogNear?: number;
  fogFar?: number;
}

export function createWoodcutMaterial(
  bundle: WoodcutTextureBundle,
  opts: WoodcutMaterialOptions = {}
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
      uDarkness: { value: 0.08 },
      uBaseTone: { value: opts.baseTone ?? 0.68 },
      uHatchScale: { value: opts.hatchScale ?? 7.5 },
      uAccentType: { value: opts.accentType ?? 0.0 },
      uAccentStrength: { value: opts.accentStrength ?? 0.0 },
      uFogNear: { value: opts.fogNear ?? 14.0 },
      uFogFar: { value: opts.fogFar ?? 78.0 },
      uHatch0: { value: bundle.hatchLevels[0] },
      uHatch1: { value: bundle.hatchLevels[1] },
      uHatch2: { value: bundle.hatchLevels[2] },
      uHatch3: { value: bundle.hatchLevels[3] },
      uAlphaMap: { value: opts.alphaMap ?? bundle.paperGrain },
      uUseAlphaMap: { value: opts.alphaMap ? 1.0 : 0.0 },
      uOutputNormal: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewPos;
      varying vec3 vViewNormal;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        #ifdef USE_INSTANCING
          worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          vViewNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        #else
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vViewNormal = normalize(mat3(viewMatrix) * vWorldNormal);
        #endif
        vWorldPos = worldPos.xyz;
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uDarkness;
      uniform float uBaseTone;
      uniform float uHatchScale;
      uniform float uAccentType;
      uniform float uAccentStrength;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform sampler2D uHatch0;
      uniform sampler2D uHatch1;
      uniform sampler2D uHatch2;
      uniform sampler2D uHatch3;
      uniform sampler2D uAlphaMap;
      uniform float uUseAlphaMap;
      uniform float uOutputNormal;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewPos;
      varying vec3 vViewNormal;
      varying vec2 vUv;

      void main() {
        if (uUseAlphaMap > 0.5) {
          float a = texture2D(uAlphaMap, vUv).a;
          if (a < 0.42) discard;
        }

        if (uOutputNormal > 0.5) {
          gl_FragColor = vec4(normalize(vViewNormal) * 0.5 + 0.5, 1.0);
          return;
        }

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(dot(N, normalize(uSunDir)), 0.0);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);

        // Darkness compresses midtones downward; near 1.0 rim highlights carve out white woodblock lines
        float lum = clamp(
          uBaseTone * (0.34 + 0.66 * ndl) - uDarkness * 0.32 + rim * (0.14 + uDarkness * 0.22),
          0.0,
          1.0
        );

        // View-sphere stabilized coordinates (Obra Dinn technique adapted for burin hatching)
        vec3 vd = normalize(vViewPos);
        vec2 sphereUv = vec2(
          atan(vd.x, -vd.z) * 1.45,
          asin(clamp(vd.y, -0.98, 0.98)) * 1.95
        ) * uHatchScale;

        float h0 = texture2D(uHatch0, sphereUv).r;
        float h1 = texture2D(uHatch1, sphereUv).r;
        float h2 = texture2D(uHatch2, sphereUv).r;
        float h3 = texture2D(uHatch3, sphereUv).r;

        float inkTone = 1.0;
        if (lum > 0.78) {
          inkTone = 1.0;
        } else if (lum > 0.56) {
          inkTone = step(0.45, h0);
        } else if (lum > 0.36) {
          inkTone = step(0.48, h1);
        } else if (lum > 0.18) {
          inkTone = step(0.50, h2);
        } else {
          inkTone = step(0.55, h3) * 0.25;
        }

        float dist = length(vViewPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        // Fog pulls distant geometry cleanly toward paper ground (1.0)
        float finalTone = mix(inkTone, 1.0, fogFactor * 0.92);

        // Data-channel encoding: R = woodcut tone (0=ink, 1=paper), G = accentType, B = accentIntensity
        gl_FragColor = vec4(finalTone, uAccentType, uAccentStrength * (1.0 - fogFactor), 1.0);
      }
    `,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
  return mat;
}

export function createArchivalPlateMaterial(
  texture: THREE.Texture,
  accentType = 0.0,
  accentStrength = 0.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uDarkness: { value: 0.1 },
      uAccentType: { value: accentType },
      uAccentStrength: { value: accentStrength },
      uOutputNormal: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewNormal;
      void main() {
        vUv = uv;
        vViewNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uDarkness;
      uniform float uAccentType;
      uniform float uAccentStrength;
      uniform float uOutputNormal;
      varying vec2 vUv;
      varying vec3 vViewNormal;

      void main() {
        if (uOutputNormal > 0.5) {
          gl_FragColor = vec4(normalize(vViewNormal) * 0.5 + 0.5, 1.0);
          return;
        }
        vec3 tex = texture2D(uMap, vUv).rgb;
        float lum = dot(tex, vec3(0.299, 0.587, 0.114));
        // Crisp two-tone woodblock threshold while preserving fine map linework
        float paper = smoothstep(0.32, 0.72, lum - uDarkness * 0.08);
        gl_FragColor = vec4(paper, uAccentType, uAccentStrength, 1.0);
      }
    `,
  });
}

export function createSkyDomeMaterial(bundle: WoodcutTextureBundle): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDarkness: { value: 0.08 },
      uHatch0: { value: bundle.hatchLevels[0] },
      uOutputNormal: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uDarkness;
      uniform sampler2D uHatch0;
      uniform float uOutputNormal;
      varying vec3 vLocalDir;

      void main() {
        if (uOutputNormal > 0.5) {
          gl_FragColor = vec4(0.5, 0.5, 1.0, 1.0);
          return;
        }
        float elev = clamp(vLocalDir.y, 0.0, 1.0);
        // Horizontal woodcut burin sky-lines intensifying gradually with darkness
        float lineWave = sin(vLocalDir.y * 220.0 + sin(vLocalDir.x * 14.0) * 1.1);
        float skyStripe = smoothstep(-0.3, 0.6, lineWave);
        float bandWeight = smoothstep(0.05, 0.65, elev) * (0.14 + uDarkness * 0.36);
        float tone = mix(1.0, skyStripe, bandWeight);
        if (uDarkness > 0.38) {
          vec2 hUv = vec2(atan(vLocalDir.x, -vLocalDir.z) * 3.0, elev * 4.0);
          float h = texture2D(uHatch0, hUv).r;
          tone = mix(tone, min(tone, h), (uDarkness - 0.38) * 0.55);
        }
        gl_FragColor = vec4(tone, 0.0, 0.0, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

export function createRiverWaterMaterial(bundle: WoodcutTextureBundle): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: 1.0 },
      uRudder: { value: 0.0 },
      uDarkness: { value: 0.22 },
      uShoalPulse: { value: 0.0 },
      uFogNear: { value: 16.0 },
      uFogFar: { value: 86.0 },
      uHatch1: { value: bundle.hatchLevels[1] },
      uOutputNormal: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uRudder;
      uniform float uDarkness;
      uniform float uShoalPulse;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform sampler2D uHatch1;
      uniform float uOutputNormal;

      varying vec3 vWorldPos;
      varying vec3 vViewPos;
      varying vec2 vUv;

      void main() {
        if (uOutputNormal > 0.5) {
          gl_FragColor = vec4(0.5, 1.0, 0.5, 1.0);
          return;
        }
        // Horizontal engraved water strokes scrolling against steamer headway
        float flow = uTime * (0.45 + uSpeed * 0.9);
        vec2 waterUv = vec2(vWorldPos.x * 0.22, vWorldPos.z * 0.18 + flow);
        float ripple = sin(vWorldPos.z * 1.4 + flow * 4.0 + sin(vWorldPos.x * 0.9) * 1.6);
        float hatch = texture2D(uHatch1, waterUv).r;

        // Bank edge darkening (shallow silt & undercut roots)
        float bankEdge = abs(vUv.x - 0.5) * 2.0;
        float shoreShade = smoothstep(0.68, 0.99, bankEdge);

        // Bow wake V-trail near center-fore of vessel
        float wake = smoothstep(0.18, 0.02, abs(abs(vUv.x - 0.5 - uRudder * 0.08) - 0.12));

        float tone = mix(0.76 - uDarkness * 0.34, 0.15, shoreShade * 0.65);
        tone += ripple * 0.09 + wake * 0.18;
        float inked = step(0.48, mix(tone, hatch, 0.42));

        // Dotted hydrographic contour rings when lead-line is sounded
        if (uShoalPulse > 0.01) {
          float ring = sin(vWorldPos.z * 0.7 + vWorldPos.x * 0.5 - uTime * 3.5);
          if (ring > 0.85 && bankEdge > 0.42) {
            inked = 1.0 - inked;
          }
        }

        float dist = length(vViewPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        float finalTone = mix(inked, 1.0, fogFactor * 0.95);
        gl_FragColor = vec4(finalTone, 0.0, 0.0, 1.0);
      }
    `,
  });
}

export function createEngravingCompositeMaterial(paperGrain: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: null },
      tNormal: { value: null },
      tDepth: { value: null },
      tPaper: { value: paperGrain },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uDarkness: { value: 0.08 },
      uDissolve: { value: 0.0 },
      uLoupeActive: { value: 0.0 },
      uLoupePos: { value: new THREE.Vector2(0.5, 0.5) },
      uEdgeTier: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tColor;
      uniform sampler2D tNormal;
      uniform sampler2D tDepth;
      uniform sampler2D tPaper;
      uniform vec2 uResolution;
      uniform float uDarkness;
      uniform float uDissolve;
      uniform float uLoupeActive;
      uniform vec2 uLoupePos;
      uniform float uEdgeTier;

      varying vec2 vUv;

      float lumaNormal(vec3 n) {
        return dot(n, vec3(0.3333));
      }

      void paletteAt(float d, out vec3 paper, out vec3 ink, out vec3 highlight) {
        // 5-stop Epistemic Palette LUT
        vec3 p0 = vec3(0.953, 0.918, 0.847); // #F3EAD8 warm vellum
        vec3 i0 = vec3(0.149, 0.118, 0.094); // #261E18 walnut sepia

        vec3 p1 = vec3(0.910, 0.847, 0.722); // #E8D8B8 sun-bleached rag
        vec3 i1 = vec3(0.118, 0.090, 0.071); // #1E1712 iron gall

        vec3 p2 = vec3(0.788, 0.725, 0.608); // #C9B99B weathered hemp
        vec3 i2 = vec3(0.082, 0.071, 0.063); // #151210 soot

        vec3 p3 = vec3(0.867, 0.863, 0.831); // #DDDCD4 chalky mist
        vec3 i3 = vec3(0.071, 0.078, 0.090); // #121417 cold slate

        vec3 p4 = vec3(0.165, 0.153, 0.141); // #2A2724 smoked charcoal
        vec3 i4 = vec3(0.035, 0.031, 0.027); // #090807 lampblack
        vec3 h4 = vec3(0.784, 0.737, 0.651); // #C8BCA6 scratched ivory

        float t = clamp(d, 0.0, 1.0) * 4.0;
        if (t < 1.0) {
          paper = mix(p0, p1, t);
          ink = mix(i0, i1, t);
          highlight = paper;
        } else if (t < 2.0) {
          float k = t - 1.0;
          paper = mix(p1, p2, k);
          ink = mix(i1, i2, k);
          highlight = paper;
        } else if (t < 3.0) {
          float k = t - 2.0;
          paper = mix(p2, p3, k);
          ink = mix(i2, i3, k);
          highlight = paper;
        } else {
          float k = t - 3.0;
          paper = mix(p3, p4, k);
          ink = mix(i3, i4, k);
          highlight = mix(paper, h4, k);
        }
      }

      void main() {
        vec2 uv = vUv;

        // Brass Loupe radial magnification
        float loupeRing = 0.0;
        if (uLoupeActive > 0.5) {
          vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
          float distL = length((uv - uLoupePos) * aspect);
          if (distL < 0.175) {
            uv = uLoupePos + (uv - uLoupePos) * 0.64;
          }
          loupeRing = smoothstep(0.178, 0.175, distL) * (1.0 - smoothstep(0.173, 0.170, distL));
        }

        vec4 data = texture2D(tColor, uv);
        float tone = data.r;
        float accentType = data.g;
        float accentStrength = data.b;

        // Sobel depth + normal edge detection
        vec2 px = vec2(1.25) / max(uResolution, vec2(1.0));
        float dC = texture2D(tDepth, uv).r;
        float dL = texture2D(tDepth, uv - vec2(px.x, 0.0)).r;
        float dR = texture2D(tDepth, uv + vec2(px.x, 0.0)).r;
        float dU = texture2D(tDepth, uv - vec2(0.0, px.y)).r;
        float dD = texture2D(tDepth, uv + vec2(0.0, px.y)).r;
        float depthEdge = smoothstep(0.0025, 0.012, abs(dL - dR) + abs(dU - dD));

        float normalEdge = 0.0;
        if (uEdgeTier < 1.5) {
          vec3 nL = texture2D(tNormal, uv - vec2(px.x, 0.0)).rgb;
          vec3 nR = texture2D(tNormal, uv + vec2(px.x, 0.0)).rgb;
          vec3 nU = texture2D(tNormal, uv - vec2(0.0, px.y)).rgb;
          vec3 nD = texture2D(tNormal, uv + vec2(0.0, px.y)).rgb;
          normalEdge = smoothstep(0.28, 0.62, length(nL - nR) + length(nU - nD));
        }

        float edge = clamp(max(depthEdge, normalEdge * 0.85), 0.0, 1.0);
        float woodcutVal = clamp(tone * (1.0 - edge * 0.92), 0.0, 1.0);

        vec3 paperCol, inkCol, highCol;
        paletteAt(uDarkness, paperCol, inkCol, highCol);

        vec3 rgb = mix(inkCol, paperCol, woodcutVal);
        if (uDarkness > 0.78 && woodcutVal > 0.84) {
          rgb = mix(rgb, highCol, (uDarkness - 0.78) * 3.5);
        }

        // Single diegetic accent color (colonial red ink OR torch amber)
        if (accentStrength > 0.05) {
          vec3 colonialRed = vec3(0.58, 0.14, 0.11);
          vec3 torchAmber = vec3(0.84, 0.48, 0.14);
          vec3 accentCol = accentType < 0.75 ? colonialRed : torchAmber;
          rgb = mix(rgb, accentCol, clamp(accentStrength, 0.0, 0.88));
        }

        // Cold-press rag paper grain multiply (6%)
        float tooth = texture2D(tPaper, uv * (uResolution / 256.0)).r;
        rgb *= mix(1.0, tooth, 0.075);

        // Tightening ink vignette with darkness
        float vigDist = length(vUv - vec2(0.5));
        float vig = smoothstep(0.42, 0.92 - uDarkness * 0.22, vigDist);
        rgb = mix(rgb, inkCol * 0.75, vig * (0.14 + uDarkness * 0.42));

        // Brass Loupe bevel highlight
        if (loupeRing > 0.01) {
          rgb = mix(rgb, vec3(0.68, 0.51, 0.25), loupeRing * 0.95);
        }

        // Ink-Wash Dissolve transition
        if (uDissolve > 0.001) {
          float bleed = smoothstep(uDissolve - 0.18, uDissolve + 0.04, tooth * 0.55 + (1.0 - vigDist * 0.65) * 0.45);
          rgb = mix(inkCol, rgb, bleed);
        }

        gl_FragColor = vec4(rgb, 1.0);
      }
    `,
    depthWrite: false,
    depthTest: false,
  });
}
