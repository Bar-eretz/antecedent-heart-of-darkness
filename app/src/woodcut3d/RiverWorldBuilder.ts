import * as THREE from 'three';
import type { WoodcutTextureBundle } from './textures/ProceduralWoodcutTextures';
import { createRiverWaterMaterial, createWoodcutMaterial } from './shaders/WoodcutShader';

export interface RiverLandmark {
  id: string;
  t: number;
  title: string;
  note: string;
  passageId: string;
  position: THREE.Vector3;
  isWarship?: boolean;
}

export interface RiverSceneHandle {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  landmarks: RiverLandmark[];
  shoals: Array<{ t: number; offset: number; radius: number }>;
  waterMat: THREE.ShaderMaterial;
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

export function buildRiverScene(
  sceneId: string,
  bundle: WoodcutTextureBundle
): RiverSceneHandle {
  const group = new THREE.Group();
  const materials: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const isCoastal = sceneId === 'I.2';

  // Winding spline path heading -Z into the interior
  const points = isCoastal
    ? [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(8, 0, -55),
        new THREE.Vector3(-10, 0, -115),
        new THREE.Vector3(14, 0, -175),
        new THREE.Vector3(0, 0, -240),
      ]
    : [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(-12, 0, -52),
        new THREE.Vector3(11, 0, -108),
        new THREE.Vector3(-9, 0, -165),
        new THREE.Vector3(4, 0, -225),
      ];

  const curve = new THREE.CatmullRomCurve3(points);
  const waterMat = track(createRiverWaterMaterial(bundle));

  // Build spline-extruded river ribbon that narrows along t
  const segments = 140;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const halfWidth = isCoastal ? THREE.MathUtils.lerp(42, 19, t) : THREE.MathUtils.lerp(22, 12, t);
    const leftPt = p.clone().addScaledVector(right, -halfWidth);
    const rightPt = p.clone().addScaledVector(right, halfWidth);

    positions.push(leftPt.x, 0, leftPt.z, rightPt.x, 0, rightPt.z);
    uvs.push(0, t * 14, 1, t * 14);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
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

  // Riverbank earth berms + instanced woodcut botanical silhouettes
  const bankMat = track(createWoodcutMaterial(bundle, { baseTone: 0.45, hatchScale: 7.5 }));
  const canopyMat = track(
    createWoodcutMaterial(bundle, {
      baseTone: 0.34,
      hatchScale: 8.5,
      alphaMap: bundle.foliageCards.canopy,
      doubleSide: true,
    })
  );
  const palmMat = track(
    createWoodcutMaterial(bundle, {
      baseTone: 0.38,
      hatchScale: 8.5,
      alphaMap: bundle.foliageCards.palm,
      doubleSide: true,
    })
  );
  const reedMat = track(
    createWoodcutMaterial(bundle, {
      baseTone: 0.48,
      hatchScale: 8.0,
      alphaMap: bundle.foliageCards.reeds,
      doubleSide: true,
    })
  );
  const snagMat = track(
    createWoodcutMaterial(bundle, {
      baseTone: 0.25,
      hatchScale: 9.0,
      alphaMap: bundle.foliageCards.snag,
      doubleSide: true,
    })
  );

  const treeCount = 110;
  const canopyGeo = new THREE.PlaneGeometry(11, 11);
  const palmGeo = new THREE.PlaneGeometry(7.5, 9.5);
  const reedGeo = new THREE.PlaneGeometry(5.5, 3.0);

  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  const palmInst = new THREE.InstancedMesh(palmGeo, palmMat, treeCount);
  const reedInst = new THREE.InstancedMesh(reedGeo, reedMat, treeCount);
  const bankInst = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 2.6, 8), bankMat, treeCount);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const t = (i / (treeCount - 1)) * 0.98;
    const side = i % 2 === 0 ? -1 : 1;
    const p = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

    const halfWidth = isCoastal ? THREE.MathUtils.lerp(42, 19, t) : THREE.MathUtils.lerp(22, 12, t);
    // In coastal mode, left side starts open sea until t > 0.48
    const skipLeftSea = isCoastal && side === -1 && t < 0.48;
    const bankDist = skipLeftSea ? 220 : halfWidth + 2.5 + (i % 3) * 1.4;

    const pos = p.clone().addScaledVector(right, side * bankDist);
    dummy.position.set(pos.x, 0.4, pos.z);
    dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z) + side * 0.25, 0);
    dummy.scale.set(1, 0.8 + (i % 4) * 0.2, 1);
    dummy.updateMatrix();
    bankInst.setMatrixAt(i, dummy.matrix);

    const canopyScale = isCoastal ? 0.65 + t * 0.8 : 1.0 + t * 0.65;
    dummy.position.set(pos.x, 4.6 * canopyScale, pos.z);
    dummy.rotation.set(0, (i * 1.17) % Math.PI, 0);
    dummy.scale.set(canopyScale, canopyScale, 1);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(i, dummy.matrix);

    const palmPos = p.clone().addScaledVector(right, side * (bankDist + 1.8));
    dummy.position.set(palmPos.x, 4.2, palmPos.z);
    dummy.rotation.set(0, (i * 0.7) % Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    palmInst.setMatrixAt(i, dummy.matrix);

    const reedPos = p.clone().addScaledVector(right, side * (skipLeftSea ? 220 : halfWidth - 0.8));
    dummy.position.set(reedPos.x, 1.1, reedPos.z);
    dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    reedInst.setMatrixAt(i, dummy.matrix);
  }
  group.add(bankInst, canopyInst, palmInst, reedInst);

  // Foreground steamer bow & wheelhouse framing + rotating capstan
  const steamerGroup = new THREE.Group();
  const woodDark = track(createWoodcutMaterial(bundle, { baseTone: 0.36, hatchScale: 8 }));
  const woodDeck = track(createWoodcutMaterial(bundle, { baseTone: 0.72, hatchScale: 7 }));
  const brassMat = track(createWoodcutMaterial(bundle, { baseTone: 0.78, accentType: 1.0, accentStrength: 0.25 }));

  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 4.8), woodDeck);
  deck.position.set(0, 0.9, 0.4);
  steamerGroup.add(deck);

  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 4.5), woodDark);
  railL.position.set(-1.55, 1.2, 0.4);
  const railR = railL.clone();
  railR.position.x = 1.55;
  const bowTip = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 4), woodDark);
  bowTip.rotation.x = -Math.PI * 0.5;
  bowTip.rotation.y = Math.PI * 0.25;
  bowTip.position.set(0, 0.9, -2.9);
  steamerGroup.add(railL, railR, bowTip);

  // Brass helm wheel / binnacle
  const binnacle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.95, 10), woodDark);
  binnacle.position.set(0, 1.35, -0.55);
  const helmWheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 12), brassMat);
  helmWheel.position.set(0, 1.85, -0.45);
  steamerGroup.add(binnacle, helmWheel);

  // Capstan winch (featured in I.4)
  const capstan = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.65, 10), brassMat);
  capstan.position.set(-0.95, 1.25, -1.35);
  steamerGroup.add(capstan);

  group.add(steamerGroup);

  // Shoals & snags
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

  // Narrative Landmarks (for Spyglass / Bearing-Glass)
  const landmarks: RiverLandmark[] = [];
  let warshipGroup: THREE.Group | null = null;
  let smokePuff: THREE.Mesh | null = null;

  if (isCoastal) {
    const pWar = curve.getPoint(0.32);
    const warPos = pWar.clone().add(new THREE.Vector3(-19, 0.2, -4));
    warshipGroup = new THREE.Group();
    warshipGroup.position.copy(warPos);
    const warHull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 11.5), woodDark);
    warHull.position.y = 0.55;
    const warFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 2.4, 10), woodDark);
    warFunnel.position.set(0, 2.0, 0);
    const warMast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.5, 6), woodDark);
    warMast.position.set(0, 2.8, -2.5);
    const gunBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.8, 8), woodDark);
    gunBarrel.rotation.z = Math.PI * 0.5;
    gunBarrel.position.set(1.8, 1.3, 1.2);
    smokePuff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.85, 1),
      track(createWoodcutMaterial(bundle, { baseTone: 0.94 }))
    );
    smokePuff.position.set(3.4, 1.5, 1.2);
    warshipGroup.add(warHull, warFunnel, warMast, gunBarrel, smokePuff);
    group.add(warshipGroup);

    landmarks.push({
      id: 'lm-french-gunboat',
      t: 0.32,
      title: 'French Man-of-War Shelling the Bush',
      note: '“In the empty immensity of earth, sky, and water, there she was, incomprehensible, firing into a continent.” (Conrad, Part I)',
      passageId: 'p1_0030',
      position: warPos.clone().add(new THREE.Vector3(0, 1.6, 0)),
      isWarship: true,
    });

    const pMouth = curve.getPoint(0.75);
    landmarks.push({
      id: 'lm-congo-mouth',
      t: 0.75,
      title: 'The Brown Current of the Congo',
      note: 'Thirty miles upriver toward Boma and Matadi—the sea-reach narrows into an opaque ochre current where the Swede tells of the hanged man.',
      passageId: 'p1_0032',
      position: pMouth.clone().add(new THREE.Vector3(8, 2.2, -6)),
    });
  } else {
    // Scene I.4: Sunken Steamer & Grass-Shed Fire
    const pWreck = curve.getPoint(0.35);
    const wreckPos = pWreck.clone().add(new THREE.Vector3(6.8, 0.3, 0));
    const wreck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 8.2), woodDark);
    wreck.position.copy(wreckPos);
    wreck.rotation.z = 0.42;
    wreck.rotation.y = 0.3;
    const wreckFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.4, 8), woodDark);
    wreckFunnel.position.copy(wreckPos).add(new THREE.Vector3(0.2, 1.2, 0.6));
    wreckFunnel.rotation.z = 0.48;
    group.add(wreck, wreckFunnel);

    landmarks.push({
      id: 'lm-sunken-steamer',
      t: 0.35,
      title: 'The Sunken Tin-Pot Steamer',
      note: '“She looked like the carcass of some big river animal... buried in the mud by the south bank.” (§4: S.S. Roi des Belges, 1890).',
      passageId: 'p1_0051',
      position: wreckPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
    });

    const pFire = curve.getPoint(0.78);
    const firePos = pFire.clone().add(new THREE.Vector3(-8.5, 0.8, 0));
    const emberMat = track(
      createWoodcutMaterial(bundle, { baseTone: 0.9, accentType: 1.0, accentStrength: 0.9 })
    );
    const blaze = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 7), emberMat);
    blaze.position.copy(firePos).add(new THREE.Vector3(0, 1.4, 0));
    group.add(blaze);

    landmarks.push({
      id: 'lm-grass-shed-fire',
      t: 0.78,
      title: 'The Burning Grass Shed & Perforated Pail',
      note: 'Trading calico and beads go up in flames while a pilgrim races to dip a quart of river water with a hole in his tin pail.',
      passageId: 'p1_0055',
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
    helmWheel.rotation.z = rudderAngle * 2.2;
    capstan.rotation.y = capstanSpin;

    // Update water & smoke uniforms
    waterMat.uniforms.uTime.value = time;
    waterMat.uniforms.uSpeed.value = speed;
    waterMat.uniforms.uRudder.value = rudderAngle;
    waterMat.uniforms.uDarkness.value = darkness;
    waterMat.uniforms.uShoalPulse.value = shoalPulse;

    if (smokePuff) {
      const cycle = (time * 0.35) % 1;
      smokePuff.scale.setScalar(0.3 + cycle * 2.2);
      smokePuff.position.x = 3.2 + cycle * 5.0;
      smokePuff.position.y = 1.4 + cycle * 1.4;
    }

    const eye = vesselPos.clone().add(new THREE.Vector3(0, 2.35, 0));
    const lookTarget = eye
      .clone()
      .addScaledVector(tangent, 16)
      .addScaledVector(right, -rudderAngle * 3.5);
    return { bowWorldPos: eye, lookTarget };
  };

  return {
    group,
    curve,
    landmarks,
    shoals,
    waterMat,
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
