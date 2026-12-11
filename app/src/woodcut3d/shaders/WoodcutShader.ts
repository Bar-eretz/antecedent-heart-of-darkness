import * as THREE from 'three';
import type { WoodcutTextureBundle } from '../textures/ProceduralWoodcutTextures';

export interface WoodcutMaterialOptions {
  baseColor?: number;
  hatchScale?: number;
  accentType?: number; // 0 = none, 0.5 = colonial red, 1.0 = torch amber
  accentStrength?: number;
  alphaMap?: THREE.Texture;
  doubleSide?: boolean;
  roughness?: number;
}

/**
 * 6-Tone Sculptural Burin Woodcut Material built atop Three.js MeshStandardMaterial
 * so it receives true PCFSoftShadowMap cast shadows + hemisphere ambient light, then
 * quantizes lighting into smooth Gustave Doré-style cross-hatched tonal bands.
 */
export function createWoodcutMaterial(
  bundle: WoodcutTextureBundle,
  opts: WoodcutMaterialOptions = {}
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: opts.baseColor ?? 0xb8ad98,
    roughness: opts.roughness ?? 0.88,
    metalness: 0.05,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    alphaTest: opts.alphaMap ? 0.42 : 0,
  });

  if (opts.alphaMap) {
    mat.map = opts.alphaMap;
  }

  const customUniforms = {
    uDarkness: { value: 0.22 },
    uHatchScale: { value: opts.hatchScale ?? 5.5 },
    uAccentType: { value: opts.accentType ?? 0.0 },
    uAccentStrength: { value: opts.accentStrength ?? 0.0 },
    uFogNear: { value: 18.0 },
    uFogFar: { value: 92.0 },
    uHatch0: { value: bundle.hatchLevels[0] },
    uHatch1: { value: bundle.hatchLevels[1] },
    uHatch2: { value: bundle.hatchLevels[2] },
    uHatch3: { value: bundle.hatchLevels[3] },
    uOutputNormal: { value: 0.0 },
  };

  // Attach uniforms for external loop updates
  (mat as unknown as { uniforms: typeof customUniforms }).uniforms = customUniforms;

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, customUniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWcViewPos;
         varying vec3 vWcViewNormal;`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vWcViewPos = mvPosition.xyz;
         vWcViewNormal = normalize(transformedNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uDarkness;
         uniform float uHatchScale;
         uniform float uAccentType;
         uniform float uAccentStrength;
         uniform float uFogNear;
         uniform float uFogFar;
         uniform sampler2D uHatch0;
         uniform sampler2D uHatch1;
         uniform sampler2D uHatch2;
         uniform sampler2D uHatch3;
         uniform float uOutputNormal;
         varying vec3 vWcViewPos;
         varying vec3 vWcViewNormal;`
      )
      .replace(
        '#include <dithering_fragment>',
        `
        if (uOutputNormal > 0.5) {
          gl_FragColor = vec4(normalize(vWcViewNormal) * 0.5 + 0.5, 1.0);
          return;
        }

        // Convert physically lit & shadowed color into 6 smooth burin engraving tonal tiers
        float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        lum = clamp(lum * (1.12 - uDarkness * 0.28), 0.0, 1.0);

        vec3 vd = normalize(vWcViewPos);
        vec2 sphereUv = vec2(
          atan(vd.x, -vd.z) * 1.35,
          asin(clamp(vd.y, -0.98, 0.98)) * 1.85
        ) * uHatchScale;

        float h0 = texture2D(uHatch0, sphereUv).r;
        float h1 = texture2D(uHatch1, sphereUv).r;
        float h2 = texture2D(uHatch2, sphereUv).r;
        float h3 = texture2D(uHatch3, sphereUv).r;

        float tone = 1.0;
        if (lum > 0.84) {
          tone = mix(0.92, 1.0, smoothstep(0.84, 0.98, lum));
        } else if (lum > 0.64) {
          float s = smoothstep(0.25, 0.78, h0);
          tone = mix(0.76, 0.96, s);
        } else if (lum > 0.44) {
          float s = smoothstep(0.24, 0.76, h1);
          tone = mix(0.50, 0.84, s);
        } else if (lum > 0.26) {
          float s = smoothstep(0.24, 0.76, h2);
          tone = mix(0.26, 0.64, s);
        } else if (lum > 0.11) {
          float s = smoothstep(0.26, 0.74, h3);
          tone = mix(0.08, 0.36, s);
        } else {
          tone = 0.05;
        }

        float dist = length(vWcViewPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        float finalTone = mix(tone, 0.98, fogFactor * 0.90);

        gl_FragColor = vec4(finalTone, uAccentType, uAccentStrength * (1.0 - fogFactor), 1.0);
        `
      );
  };

  return mat;
}

export function createSkyDomeMaterial(bundle: WoodcutTextureBundle): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDarkness: { value: 0.22 },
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
        // Subtle copperplate sky bands and cloud shading
        float cloud = sin(vLocalDir.x * 7.0 + vLocalDir.y * 12.0) * 0.5 + 0.5;
        float lineWave = sin(vLocalDir.y * 260.0 + cloud * 1.4);
        float skyStripe = smoothstep(-0.35, 0.65, lineWave);
        float bandWeight = smoothstep(0.04, 0.72, elev) * (0.14 + uDarkness * 0.36);
        float tone = mix(0.98, skyStripe, bandWeight * (0.55 + cloud * 0.45));
        if (uDarkness > 0.36) {
          vec2 hUv = vec2(atan(vLocalDir.x, -vLocalDir.z) * 2.5, elev * 3.5);
          float h = texture2D(uHatch0, hUv).r;
          tone = mix(tone, min(tone, h * 0.9), (uDarkness - 0.36) * 0.45);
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
      uFogNear: { value: 18.0 },
      uFogFar: { value: 92.0 },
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

        float flow = uTime * (0.45 + uSpeed * 0.9);
        vec2 waterUv = vec2(vWorldPos.x * 0.14, vWorldPos.z * 0.12 + flow);
        float ripple = sin(vWorldPos.z * 2.8 + flow * 4.2 + sin(vWorldPos.x * 1.1) * 2.1) * 0.5 + 0.5;
        float hatch = texture2D(uHatch1, waterUv).r;

        float bankEdge = abs(vUv.x - 0.5) * 2.0;
        float shoreShade = smoothstep(0.70, 0.99, bankEdge);
        float wake = smoothstep(0.14, 0.02, abs(abs(vUv.x - 0.5 - uRudder * 0.08) - 0.11));

        float base = mix(0.82 - uDarkness * 0.28, 0.30, shoreShade * 0.60);
        base += (ripple - 0.5) * 0.16 + wake * 0.18;
        float inked = mix(base, hatch, 0.42);
        inked = smoothstep(0.18, 0.82, inked);

        if (uShoalPulse > 0.01) {
          float ring = sin(vWorldPos.z * 0.7 + vWorldPos.x * 0.5 - uTime * 3.5);
          if (ring > 0.85 && bankEdge > 0.42) {
            inked = 1.0 - inked;
          }
        }

        float dist = length(vViewPos);
        float fogFactor = smoothstep(uFogNear, uFogFar, dist);
        float finalTone = mix(inked, 0.98, fogFactor * 0.92);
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
      uDarkness: { value: 0.22 },
      uDissolve: { value: 0.0 },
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
      uniform float uEdgeTier;

      varying vec2 vUv;

      void paletteAt(float d, out vec3 paper, out vec3 ink) {
        vec3 p0 = vec3(0.953, 0.918, 0.847); // #F3EAD8
        vec3 i0 = vec3(0.135, 0.104, 0.082);
        vec3 p1 = vec3(0.905, 0.842, 0.718); // #E8D8B8
        vec3 i1 = vec3(0.106, 0.080, 0.062);
        vec3 p2 = vec3(0.792, 0.728, 0.612); // #C9B99B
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

      void main() {
        vec2 uv = vUv;
        vec4 data = texture2D(tColor, uv);
        float tone = data.r;
        float accentType = data.g;
        float accentStrength = data.b;

        vec2 px = vec2(1.1) / max(uResolution, vec2(1.0));
        float dL = texture2D(tDepth, uv - vec2(px.x, 0.0)).r;
        float dR = texture2D(tDepth, uv + vec2(px.x, 0.0)).r;
        float dU = texture2D(tDepth, uv - vec2(0.0, px.y)).r;
        float dD = texture2D(tDepth, uv + vec2(0.0, px.y)).r;
        float depthEdge = smoothstep(0.0025, 0.011, abs(dL - dR) + abs(dU - dD));

        float normalEdge = 0.0;
        if (uEdgeTier < 1.5) {
          vec3 nL = texture2D(tNormal, uv - vec2(px.x, 0.0)).rgb;
          vec3 nR = texture2D(tNormal, uv + vec2(px.x, 0.0)).rgb;
          vec3 nU = texture2D(tNormal, uv - vec2(0.0, px.y)).rgb;
          vec3 nD = texture2D(tNormal, uv + vec2(0.0, px.y)).rgb;
          normalEdge = smoothstep(0.32, 0.68, length(nL - nR) + length(nU - nD));
        }

        float edge = clamp(max(depthEdge, normalEdge * 0.72), 0.0, 1.0);
        float woodcutVal = clamp(tone * (1.0 - edge * 0.85), 0.0, 1.0);

        vec3 paperCol, inkCol;
        paletteAt(uDarkness, paperCol, inkCol);
        vec3 rgb = mix(inkCol, paperCol, woodcutVal);

        if (accentStrength > 0.05) {
          vec3 colonialRed = vec3(0.58, 0.14, 0.11);
          vec3 torchAmber = vec3(0.86, 0.50, 0.14);
          vec3 accentCol = accentType < 0.75 ? colonialRed : torchAmber;
          rgb = mix(rgb, accentCol, clamp(accentStrength, 0.0, 0.88));
        }

        float tooth = texture2D(tPaper, uv * (uResolution / 256.0)).r;
        rgb *= mix(1.0, tooth, 0.07);

        float vigDist = length(vUv - vec2(0.5));
        float vig = smoothstep(0.45, 0.96 - uDarkness * 0.18, vigDist);
        rgb = mix(rgb, inkCol * 0.75, vig * (0.14 + uDarkness * 0.36));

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
