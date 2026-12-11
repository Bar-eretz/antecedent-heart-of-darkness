import * as THREE from 'three';
import type { WoodcutTextureBundle } from './textures/ProceduralWoodcutTextures';
import { createRiverWaterMaterial, createWoodcutMaterial } from './shaders/WoodcutShader';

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
  setSteamerTransform: (
    t: number,
    lateralOffset: number,
    rudderAngle: number,
    speed: number,
    capstanSpin: number,
    darkness: number,
    shoalPulse: number,
    time: number
  ) => { bowWorldPos: THREE.Vector3; lookTarget: THREE.Vector3 };
  dispose: () => void;
}

function buildSculptedBankGeometry(
  curve: THREE.CatmullRomCurve3,
  isCoastal: boolean,
  side: -1 | 1
): THREE.BufferGeometry {
  const segsAlong = 96;
  const segsAcross = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segsAlong; i++) {
    const t = i / segsAlong;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const halfWidth = isCoastal ? THREE.MathUtils.lerp(42, 18, t) : THREE.MathUtils.lerp(22, 12, t);
    const openSeaLeft = isCoastal && side === -1 && t < 0.44;

    for (let j = 0; j <= segsAcross; j++) {
      const f = j / segsAcross; // 0 = water edge -> 1 = inland ridge
      const distOut = openSeaLeft
        ? 180 + f * 35
        : halfWidth - 1.2 + f * 32;
      const ridgeNoise =
        Math.sin(t * 28 + j * 1.4 + side) * 0.8 +
        Math.cos(t * 13 - j * 2.1) * 0.65;
      const y =
        j === 0
          ? -0.35
          : 0.45 + Math.pow(f, 1.2) * (isCoastal ? 5.2 : 7.8) + ridgeNoise * f;

      const pt = p.clone().addScaledVector(right, side * distOut);
      positions.push(pt.x, y, pt.z);
      uvs.push(f * 3, t * 18);
    }
  }

  const rowLen = segsAcross + 1;
  for (let i = 0; i < segsAlong; i++) {
    for (let j = 0; j < segsAcross; j++) {
      const a = i * rowLen + j;
      const b = a + 1;
      const c = (i + 1) * rowLen + j;
      const d = c + 1;
      if (side === 1) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildRiverScene(
  profile: 'coast' | 'mouth' | 'pool' | 'fire',
  bundle: WoodcutTextureBundle
): RiverSceneHandle {
  const group = new THREE.Group();
  const materials: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Real directional sunlight + hemisphere sky/ground light for PCFSoftShadowMap
  const hemi = new THREE.HemisphereLight(0xf6efe0, 0x3b2e23, 0.72);
  const sun = new THREE.DirectionalLight(0xfff4df, 1.45);
  sun.position.set(22, 34, -18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 140;
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45;
  sun.shadow.camera.bottom = -45;
  group.add(hemi, sun);

  const isCoastal = profile === 'coast';
  const points = isCoastal
    ? [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(9, 0, -56),
        new THREE.Vector3(-11, 0, -118),
        new THREE.Vector3(14, 0, -178),
        new THREE.Vector3(0, 0, -245),
      ]
    : [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-12, 0, -54),
        new THREE.Vector3(11, 0, -110),
        new THREE.Vector3(-9, 0, -168),
        new THREE.Vector3(4, 0, -228),
      ];

  const curve = new THREE.CatmullRomCurve3(points);
  const waterMat = track(createRiverWaterMaterial(bundle));

  // Wide ocean-to-river water surface
  const segments = 140;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const leftHalf = isCoastal && t < 0.45 ? 190 : (isCoastal ? THREE.MathUtils.lerp(42, 18, t) : THREE.MathUtils.lerp(22, 12, t));
    const rightHalf = isCoastal ? THREE.MathUtils.lerp(42, 18, t) : THREE.MathUtils.lerp(22, 12, t);
    const leftPt = p.clone().addScaledVector(right, -leftHalf);
    const rightPt = p.clone().addScaledVector(right, rightHalf);

    positions.push(leftPt.x, 0, leftPt.z, rightPt.x, 0, rightPt.z);
    uvs.push(0, t * 14, 1, t * 14);
    if (i < segments) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  riverGeo.setIndex(indices);
  riverGeo.computeVertexNormals();
  const riverMesh = new THREE.Mesh(riverGeo, waterMat);
  group.add(riverMesh);

  // Sculpted continuous heightfield mudbanks & jungle ridges
  const bankMat = track(createWoodcutMaterial(bundle, { baseColor: 0x7b6d5a, hatchScale: 5.2 }));
  const leftBank = new THREE.Mesh(buildSculptedBankGeometry(curve, isCoastal, -1), bankMat);
  const rightBank = new THREE.Mesh(buildSculptedBankGeometry(curve, isCoastal, 1), bankMat);
  leftBank.receiveShadow = true;
  rightBank.receiveShadow = true;
  group.add(leftBank, rightBank);

  // Sculpted 3D jungle trunks + multi-lobed organic branch crowns (cast real shadows!)
  const trunkMat = track(createWoodcutMaterial(bundle, { baseColor: 0x4f4337, hatchScale: 6.5 }));
  const crownMat = track(createWoodcutMaterial(bundle, { baseColor: 0x6c6858, hatchScale: 5.8 }));
  const silhouetteMat = track(
    createWoodcutMaterial(bundle, {
      baseColor: 0x4a453a,
      hatchScale: 7.0,
      alphaMap: bundle.foliageCards.canopy,
      doubleSide: true,
    })
  );

  const treeCount = 86;
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.52, 7.2, 7), trunkMat, treeCount);
  const crownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(3.2, 1), crownMat, treeCount * 2);
  const silInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(10, 10), silhouetteMat, treeCount);
  trunkInst.castShadow = true;
  crownInst.castShadow = true;
  crownInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const t = (i / (treeCount - 1)) * 0.98;
    const side = i % 2 === 0 ? -1 : 1;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const halfWidth = isCoastal ? THREE.MathUtils.lerp(42, 18, t) : THREE.MathUtils.lerp(22, 12, t);
    const skipLeftSea = isCoastal && side === -1 && t < 0.45;
    const bankDist = skipLeftSea ? 230 : halfWidth + 2.8 + (i % 4) * 1.9;
    const pos = p.clone().addScaledVector(right, side * bankDist);

    const sc = isCoastal ? 0.75 + t * 0.65 : 1.0 + t * 0.55;
    dummy.position.set(pos.x, 3.2 * sc, pos.z);
    dummy.rotation.set((i % 3) * 0.06, i * 0.9, side * -0.09);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pos.x, 6.8 * sc, pos.z);
    dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.1);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i * 2, dummy.matrix);

    dummy.position.set(pos.x - side * 1.8, 5.9 * sc, pos.z + 1.4);
    dummy.scale.set(sc * 0.9, sc * 0.75, sc * 0.9);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i * 2 + 1, dummy.matrix);

    dummy.position.set(pos.x + side * 2.2, 4.4 * sc, pos.z);
    dummy.rotation.set(0, (i * 1.17) % Math.PI, 0);
    dummy.scale.set(sc, sc, 1);
    dummy.updateMatrix();
    silInst.setMatrixAt(i, dummy.matrix);
  }
  group.add(trunkInst, crownInst, silInst);

  // Detailed 1890s Stern-Wheeler Foredeck (S.S. Roi des Belges)
  const steamerGroup = new THREE.Group();
  const deckWoodMat = track(createWoodcutMaterial(bundle, { baseColor: 0xb7a78e, hatchScale: 6.2 }));
  const darkTimberMat = track(createWoodcutMaterial(bundle, { baseColor: 0x4b3f35, hatchScale: 7.0 }));
  const ironMat = track(createWoodcutMaterial(bundle, { baseColor: 0x383532, hatchScale: 7.5 }));
  const brassMat = track(createWoodcutMaterial(bundle, { baseColor: 0xd0a85c, accentType: 1.0, accentStrength: 0.25 }));

  // Individual caulked plank strips so deck reads with fine wood engraving texture
  for (let px = -1.4; px <= 1.4; px += 0.35) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.16, 4.9), deckWoodMat);
    plank.position.set(px, 0.9, 0.35);
    plank.receiveShadow = true;
    steamerGroup.add(plank);
  }
  // Low flat pointed wooden bow deck (never obstructs helm sightline)
  const bowShape = new THREE.Shape();
  bowShape.moveTo(-1.55, 0);
  bowShape.lineTo(1.55, 0);
  bowShape.lineTo(0, 2.15);
  bowShape.closePath();
  const bowGeo = new THREE.ExtrudeGeometry(bowShape, { depth: 0.22, bevelEnabled: false });
  bowGeo.rotateX(-Math.PI * 0.5);
  const prow = new THREE.Mesh(bowGeo, deckWoodMat);
  prow.position.set(0, 0.76, -2.1);
  prow.receiveShadow = true;
  steamerGroup.add(prow);

  // Low bow gunwale rails converging to the stempost
  const stemL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 2.55), darkTimberMat);
  stemL.position.set(-0.78, 1.12, -3.1);
  stemL.rotation.y = -0.58;
  const stemR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 2.55), darkTimberMat);
  stemR.position.set(0.78, 1.12, -3.1);
  stemR.rotation.y = 0.58;
  steamerGroup.add(stemL, stemR);

  // Stanchions + top rail along port & starboard
  for (const sx of [-1.55, 1.55]) {
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.7, 8), darkTimberMat);
    topRail.rotation.x = Math.PI * 0.5;
    topRail.position.set(sx, 1.52, 0.25);
    topRail.castShadow = true;
    steamerGroup.add(topRail);

    for (let sz = -1.9; sz <= 2.3; sz += 1.05) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.62, 6), darkTimberMat);
      post.position.set(sx, 1.22, sz);
      post.castShadow = true;
      steamerGroup.add(post);
    }
  }
  // Mooring bollard + coiled hawser rope
  const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.42, 10), ironMat);
  bollard.position.set(1.15, 1.18, -1.65);
  const hawser = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), deckWoodMat);
  hawser.rotation.x = Math.PI * 0.5;
  hawser.position.set(1.12, 1.04, -1.2);
  steamerGroup.add(bollard, hawser);

  // Brass compass binnacle + spoked wooden helm wheel
  const binnacle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.21, 0.96, 12), darkTimberMat);
  binnacle.position.set(0, 1.38, -0.58);
  binnacle.castShadow = true;
  const binnacleDome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), brassMat);
  binnacleDome.position.set(0, 1.9, -0.58);

  const helmWheelGroup = new THREE.Group();
  helmWheelGroup.position.set(0, 1.82, -0.35);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 18), darkTimberMat);
  wheelRim.castShadow = true;
  helmWheelGroup.add(wheelRim);
  for (let sp = 0; sp < 4; sp++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.78, 6), brassMat);
    spoke.rotation.z = (sp * Math.PI) / 4;
    helmWheelGroup.add(spoke);
  }
  steamerGroup.add(binnacle, binnacleDome, helmWheelGroup);

  // Interactive Capstan Winch (Beat 16)
  const capstan = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.68, 12), brassMat);
  capstan.position.set(-0.98, 1.28, -1.45);
  capstan.castShadow = true;
  steamerGroup.add(capstan);

  // Tall iron smokestack aft-starboard (never blocks forward river horizon)
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.1, 12), ironMat);
  funnel.position.set(1.32, 2.25, 1.15);
  funnel.castShadow = true;
  steamerGroup.add(funnel);

  group.add(steamerGroup);

  // Shoals & snags
  const snagMat = track(
    createWoodcutMaterial(bundle, {
      baseColor: 0x3b322b,
      hatchScale: 7.5,
      alphaMap: bundle.foliageCards.snag,
      doubleSide: true,
    })
  );
  const shoals = isCoastal
    ? [
        { t: 0.36, offset: -3.5, radius: 3.4 },
        { t: 0.62, offset: 3.2, radius: 3.0 },
        { t: 0.82, offset: -2.6, radius: 2.8 },
      ]
    : [
        { t: 0.28, offset: 2.6, radius: 2.8 },
        { t: 0.54, offset: -2.8, radius: 3.0 },
        { t: 0.78, offset: 2.2, radius: 2.6 },
      ];

  shoals.forEach((s) => {
    const p = curve.getPoint(s.t);
    const tangent = curve.getTangent(s.t).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    const snagPos = p.clone().addScaledVector(right, s.offset);
    const snagMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.8), snagMat);
    snagMesh.position.set(snagPos.x, 0.85, snagPos.z);
    snagMesh.rotation.y = Math.atan2(tangent.x, tangent.z);
    group.add(snagMesh);
  });

  // Set-pieces & Spyglass landmarks tailored per river beat
  const landmarks: RiverLandmark[] = [];
  let smokePuff: THREE.Mesh | null = null;

  if (profile === 'coast') {
    const pWar = curve.getPoint(0.35);
    const warPos = pWar.clone().add(new THREE.Vector3(-22, 0.2, -4));
    const warHull = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.3, 12.5), ironMat);
    warHull.position.copy(warPos).add(new THREE.Vector3(0, 0.6, 0));
    const warFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 2.5, 10), ironMat);
    warFunnel.position.copy(warPos).add(new THREE.Vector3(0, 2.1, 0));
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.2, 8), ironMat);
    gun.rotation.z = Math.PI * 0.5;
    gun.position.copy(warPos).add(new THREE.Vector3(2.0, 1.35, 1.2));
    smokePuff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.95, 1),
      track(createWoodcutMaterial(bundle, { baseColor: 0xf4ecd8 }))
    );
    smokePuff.position.copy(warPos).add(new THREE.Vector3(3.6, 1.5, 1.2));
    group.add(warHull, warFunnel, gun, smokePuff);

    landmarks.push({
      id: 'lm-french-gunboat',
      t: 0.35,
      title: 'French Man-of-War Shelling the Bush',
      note: '“In the empty immensity of earth, sky, and water, there she was, incomprehensible, firing into a continent.”',
      position: warPos.clone().add(new THREE.Vector3(0, 1.6, 0)),
    });
  } else if (profile === 'mouth') {
    const pMouth = curve.getPoint(0.58);
    landmarks.push({
      id: 'lm-congo-mouth',
      t: 0.58,
      title: 'The Brown Current of the Congo',
      note: 'Ascending thirty miles toward Boma and Matadi aboard the bitter Swede’s sea-going steamer.',
      position: pMouth.clone().add(new THREE.Vector3(8, 2.2, -6)),
    });
  } else if (profile === 'pool') {
    const pWreck = curve.getPoint(0.45);
    const wreckPos = pWreck.clone().add(new THREE.Vector3(6.8, 0.35, 0));
    const wreck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 8.6), ironMat);
    wreck.position.copy(wreckPos);
    wreck.rotation.set(0, 0.28, 0.44);
    const wreckFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.4, 10), ironMat);
    wreckFunnel.position.copy(wreckPos).add(new THREE.Vector3(0.2, 1.2, 0.6));
    wreckFunnel.rotation.z = 0.48;
    group.add(wreck, wreckFunnel);

    landmarks.push({
      id: 'lm-sunken-steamer',
      t: 0.45,
      title: 'The Sunken Tin-Pot Steamer',
      note: '“She looked like the carcass of some big river animal... buried in the mud by the south bank.”',
      position: wreckPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
    });
  } else if (profile === 'fire') {
    const pFire = curve.getPoint(0.55);
    const firePos = pFire.clone().add(new THREE.Vector3(-8.2, 0.8, 0));
    const emberMat = track(
      createWoodcutMaterial(bundle, { baseColor: 0xe6983c, accentType: 1.0, accentStrength: 0.9 })
    );
    const blaze = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.8, 7), emberMat);
    blaze.position.copy(firePos).add(new THREE.Vector3(0, 1.6, 0));
    group.add(blaze);

    landmarks.push({
      id: 'lm-grass-shed-fire',
      t: 0.55,
      title: 'The Burning Grass Shed & Perforated Pail',
      note: 'Trading calico and beads go up in flames while an agent dips water with a hole in his tin pail.',
      position: firePos.clone().add(new THREE.Vector3(0, 1.6, 0)),
    });
  }

  const setSteamerTransform = (
    t: number,
    lateralOffset: number,
    rudderAngle: number,
    speed: number,
    capstanSpin: number,
    darkness: number,
    shoalPulse: number,
    time: number
  ) => {
    const clampedT = THREE.MathUtils.clamp(t, 0.02, 0.96);
    const pos = curve.getPoint(clampedT);
    const tangent = curve.getTangent(clampedT).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const vesselPos = pos.clone().addScaledVector(right, lateralOffset);
    steamerGroup.position.copy(vesselPos);
    const yaw = Math.atan2(-tangent.x, -tangent.z) - rudderAngle * 0.25;
    steamerGroup.rotation.y = yaw;
    steamerGroup.rotation.z = Math.sin(time * 1.4) * 0.015 - rudderAngle * 0.03;
    helmWheelGroup.rotation.z = rudderAngle * 2.4;
    capstan.rotation.y = capstanSpin;

    waterMat.uniforms.uTime.value = time;
    waterMat.uniforms.uSpeed.value = speed;
    waterMat.uniforms.uRudder.value = rudderAngle;
    waterMat.uniforms.uDarkness.value = darkness;
    waterMat.uniforms.uShoalPulse.value = shoalPulse;

    if (smokePuff) {
      const cycle = (time * 0.35) % 1;
      smokePuff.scale.setScalar(0.35 + cycle * 2.4);
      smokePuff.position.y = 1.6 + cycle * 1.6;
    }

    const eye = vesselPos.clone().addScaledVector(tangent, -0.35).add(new THREE.Vector3(0, 2.48, 0));
    const lookTarget = eye
      .clone()
      .addScaledVector(tangent, 16)
      .add(new THREE.Vector3(0, -1.05, 0))
      .addScaledVector(right, -rudderAngle * 3.5);
    return { bowWorldPos: eye, lookTarget };
  };

  return {
    group,
    curve,
    landmarks,
    shoals,
    setSteamerTransform,
    dispose: () => {
      materials.forEach((m) => m.dispose());
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    },
  };
}
