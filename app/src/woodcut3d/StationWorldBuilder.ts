import * as THREE from 'three';
import type { VantageAnchor } from '@antecedent/core';
import type { WoodcutTextureBundle } from './textures/ProceduralWoodcutTextures';
import { createArchivalPlateMaterial, createRiverWaterMaterial, createWoodcutMaterial } from './shaders/WoodcutShader';

export interface StationHotspot {
  id: string;
  anchorId: string;
  label: string;
  position: THREE.Vector3;
  marginaliaId?: string;
}

export interface StationSceneHandle {
  group: THREE.Group;
  anchors: VantageAnchor[];
  hotspots: StationHotspot[];
  update: (time: number, darkness: number) => void;
  dispose: () => void;
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotX, rotY, rotZ);
  parent.add(mesh);
  return mesh;
}

function addCylinder(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  rotX = 0,
  rotZ = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotX, 0, rotZ);
  parent.add(mesh);
  return mesh;
}

function addFoliageCluster(
  parent: THREE.Object3D,
  tex: THREE.Texture,
  matFactory: (tex: THREE.Texture) => THREE.Material,
  x: number,
  y: number,
  z: number,
  scaleX: number,
  scaleY: number,
  rotY = 0
): void {
  const geo = new THREE.PlaneGeometry(scaleX, scaleY);
  const mat = matFactory(tex);
  const m1 = new THREE.Mesh(geo, mat);
  m1.position.set(x, y + scaleY * 0.5, z);
  m1.rotation.y = rotY;
  parent.add(m1);
}

export function buildStationScene(
  sceneId: string,
  bundle: WoodcutTextureBundle,
  loadTex: (url: string) => THREE.Texture
): StationSceneHandle {
  const group = new THREE.Group();
  const materials: THREE.Material[] = [];
  const hotspots: StationHotspot[] = [];

  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const woodDark = trackMat(createWoodcutMaterial(bundle, { baseTone: 0.42, hatchScale: 8 }));
  const woodMid = trackMat(createWoodcutMaterial(bundle, { baseTone: 0.65, hatchScale: 7 }));
  const stoneLight = trackMat(createWoodcutMaterial(bundle, { baseTone: 0.84, hatchScale: 6.5 }));
  const ironRust = trackMat(createWoodcutMaterial(bundle, { baseTone: 0.34, hatchScale: 9 }));
  const brassRedAccent = trackMat(
    createWoodcutMaterial(bundle, { baseTone: 0.58, accentType: 0.5, accentStrength: 0.72 })
  );
  const candleAmber = trackMat(
    createWoodcutMaterial(bundle, { baseTone: 0.92, accentType: 1.0, accentStrength: 0.86 })
  );
  const foliageMat = (tex: THREE.Texture) =>
    trackMat(
      createWoodcutMaterial(bundle, {
        baseTone: 0.36,
        hatchScale: 8.5,
        alphaMap: tex,
        doubleSide: true,
      })
    );

  let anchors: VantageAnchor[] = [];
  let animateFn: (t: number, d: number) => void = () => {};

  if (sceneId === 'I.1') {
    anchors = [
      {
        id: 'nellie-deck',
        label: 'I · Aboard the Nellie',
        subtitle: 'Gravesend Reach, Thames Dusk',
        triggerPassageId: 'p1_0001',
        position: [0, 2.15, 5.4],
        lookAt: [0, 1.9, -6],
        fov: 50,
        darkness: 0.05,
        loupeHint: 'Observe the Chapman light-house and distant London gloom.',
      },
      {
        id: 'map-wall',
        label: 'II · The Map of Blank Spaces',
        subtitle: 'Fleet Street & Company Cartography',
        triggerPassageId: 'p1_0016',
        position: [14.0, 2.05, 3.6],
        lookAt: [14.0, 2.0, -2.5],
        fov: 46,
        darkness: 0.09,
        loupeHint: 'Sweep the Brass Loupe across the Congo river curve.',
      },
      {
        id: 'brussels-waiting',
        label: 'III · The Whited Sepulchre',
        subtitle: 'Company Waiting Room, Brussels',
        triggerPassageId: 'p1_0022',
        position: [28.0, 2.05, 3.9],
        lookAt: [28.0, 1.75, -2.2],
        fov: 48,
        darkness: 0.12,
      },
      {
        id: 'doctors-study',
        label: 'IV · The Cranial Doctor',
        subtitle: 'Measurements Before Departure',
        triggerPassageId: 'p1_0025',
        position: [42.0, 2.05, 3.5],
        lookAt: [42.0, 1.55, -2.2],
        fov: 46,
        darkness: 0.15,
      },
    ];

    // Anchor 1: Deck of the Nellie (x = 0)
    const hull = new THREE.Group();
    group.add(hull);
    addBox(hull, 4.6, 0.3, 12, 0, 0.5, 0, woodMid);
    addBox(hull, 0.28, 0.75, 11.5, -2.2, 0.95, 0, woodDark);
    addBox(hull, 0.28, 0.75, 11.5, 2.2, 0.95, 0, woodDark);
    addCylinder(hull, 0.13, 0.18, 9.5, 10, 0, 5.2, -1.6, woodDark); // Mast
    addCylinder(hull, 0.08, 0.08, 7.2, 8, 0, 2.2, 1.4, woodDark, Math.PI * 0.48); // Boom
    // Shrouds & stays
    addCylinder(hull, 0.02, 0.02, 8.8, 6, -1.1, 4.9, -1.6, woodDark, 0, -0.24);
    addCylinder(hull, 0.02, 0.02, 8.8, 6, 1.1, 4.9, -1.6, woodDark, 0, 0.24);
    // Thames water plane & distant London dome / shoreline barges
    const thamesWaterMat = trackMat(createRiverWaterMaterial(bundle));
    const thamesWater = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), thamesWaterMat);
    thamesWater.rotation.x = -Math.PI * 0.5;
    thamesWater.position.set(0, -0.05, -24);
    hull.add(thamesWater);
    addCylinder(hull, 1.4, 2.0, 2.5, 14, -7, 1.4, -22, ironRust);
    addBox(hull, 4.2, 1.2, 1.4, 6.5, 0.8, -16, woodDark, 0.2);

    hotspots.push({
      id: 'hs-thames-dome',
      anchorId: 'nellie-deck',
      label: '“One of the dark places of the earth”',
      position: new THREE.Vector3(-4.2, 2.0, -10.5),
      marginaliaId: 'm1',
    });

    // Anchor 2: Brussels Company Map Wall (x = 14)
    addBox(group, 9, 0.2, 8, 14, 0, 0, woodDark); // Floor
    addBox(group, 9, 5.2, 0.3, 14, 2.6, -2.9, stoneLight); // Back wall
    addBox(group, 0.3, 5.2, 8, 9.6, 2.6, 0, woodMid); // Left wall
    addBox(group, 0.3, 5.2, 8, 18.4, 2.6, 0, woodMid); // Right wall
    // Frame + real 1887 Congo Map
    addBox(group, 4.4, 3.1, 0.14, 14, 2.15, -2.7, woodDark);
    const mapTex = loadTex('./assets/archival/congo-map-1887.jpg');
    const mapPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.0, 2.75),
      trackMat(createArchivalPlateMaterial(mapTex, 0.5, 0.14))
    );
    mapPlane.position.set(14, 2.15, -2.62);
    group.add(mapPlane);
    // Colonial red pins along the Congo river curve
    addCylinder(group, 0.06, 0.06, 0.12, 8, 13.3, 2.0, -2.56, brassRedAccent, Math.PI * 0.5);
    addCylinder(group, 0.06, 0.06, 0.12, 8, 14.3, 2.3, -2.56, brassRedAccent, Math.PI * 0.5);
    // Map table below
    addBox(group, 3.2, 0.16, 1.5, 14, 0.85, -1.2, woodMid);
    addBox(group, 0.15, 0.85, 0.15, 12.6, 0.42, -1.8, woodDark);
    addBox(group, 0.15, 0.85, 0.15, 15.4, 0.42, -1.8, woodDark);

    hotspots.push({
      id: 'hs-congo-map',
      anchorId: 'map-wall',
      label: '1887 Congo Free State Chart (§1)',
      position: new THREE.Vector3(14.0, 2.2, -2.4),
      marginaliaId: 'm1',
    });

    // Anchor 3: Brussels Outer Waiting Room (x = 28)
    addBox(group, 9, 0.2, 8.5, 28, 0, 0, woodDark);
    addBox(group, 9, 5.5, 0.3, 28, 2.75, -3.1, stoneLight);
    addBox(group, 0.3, 5.5, 8.5, 23.6, 2.75, 0, woodMid);
    addBox(group, 0.3, 5.5, 8.5, 32.4, 2.75, 0, woodMid);
    // Tall arched Company door frame
    addBox(group, 1.9, 3.6, 0.22, 28, 1.8, -2.95, woodDark);
    addBox(group, 1.35, 3.2, 0.16, 28, 1.6, -2.86, ironRust);
    // Two high-backed chairs for the knitting women
    addBox(group, 0.8, 0.12, 0.8, 26.4, 0.55, -1.1, woodMid);
    addBox(group, 0.8, 1.5, 0.14, 26.4, 1.25, -1.45, woodDark);
    addBox(group, 0.8, 0.12, 0.8, 29.6, 0.55, -1.1, woodMid);
    addBox(group, 0.8, 1.5, 0.14, 29.6, 1.25, -1.45, woodDark);

    hotspots.push({
      id: 'hs-company-door',
      anchorId: 'brussels-waiting',
      label: 'SAB Offices & Fresleven’s Vacancy (§2)',
      position: new THREE.Vector3(28.0, 1.8, -2.6),
      marginaliaId: 'm2',
    });

    // Anchor 4: Cranial Doctor's Study (x = 42)
    addBox(group, 9, 0.2, 8, 42, 0, 0, woodDark);
    addBox(group, 9, 5.2, 0.3, 42, 2.6, -2.9, stoneLight);
    addBox(group, 0.3, 5.2, 8, 37.6, 2.6, 0, woodMid);
    addBox(group, 0.3, 5.2, 8, 46.4, 2.6, 0, woodMid);
    // Desk + specimen jars + brass caliper arcs
    addBox(group, 3.0, 0.14, 1.4, 42, 0.9, -1.4, woodMid);
    addBox(group, 0.18, 0.9, 1.2, 40.7, 0.45, -1.4, woodDark);
    addBox(group, 0.18, 0.9, 1.2, 43.3, 0.45, -1.4, woodDark);
    addCylinder(group, 0.14, 0.14, 0.42, 10, 41.2, 1.18, -1.4, stoneLight);
    addCylinder(group, 0.11, 0.11, 0.35, 10, 41.6, 1.14, -1.55, ironRust);
    // Caliper arc on desk
    const caliper = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 14, Math.PI * 1.25), brassRedAccent);
    caliper.position.set(42.5, 1.05, -1.2);
    caliper.rotation.x = Math.PI * 0.45;
    group.add(caliper);

    animateFn = (t, d) => {
      hull.rotation.z = Math.sin(t * 0.85) * 0.015;
      hull.position.y = Math.sin(t * 1.1) * 0.04;
      thamesWaterMat.uniforms.uTime.value = t;
      thamesWaterMat.uniforms.uSpeed.value = 0.22;
      thamesWaterMat.uniforms.uDarkness.value = d;
    };
  } else if (sceneId === 'I.3') {
    anchors = [
      {
        id: 'station-hill',
        label: 'I · Outer Station Hillside',
        subtitle: 'Matadi Boiler, Derelict Truck & Blasting Cliff',
        triggerPassageId: 'p1_0034',
        position: [0, 2.2, 5.8],
        lookAt: [0, 1.5, -3.5],
        fov: 50,
        darkness: 0.35,
      },
      {
        id: 'grove-of-death',
        label: 'II · The Grove of Death',
        subtitle: 'Greenish Gloom Under the Trees',
        triggerPassageId: 'p1_0038',
        position: [15.0, 1.9, 5.0],
        lookAt: [15.0, 1.4, -3.6],
        fov: 48,
        darkness: 0.41,
        loupeHint: 'Use the Brass Loupe to pierce the shaded undergrowth.',
      },
      {
        id: 'accountants-office',
        label: 'III · Chief Accountant’s Desk',
        subtitle: 'Apple-Pie Order Beside Human Wastage',
        triggerPassageId: 'p1_0042',
        position: [30.0, 2.0, 3.6],
        lookAt: [30.0, 1.6, -2.5],
        fov: 46,
        darkness: 0.45,
      },
    ];

    // Anchor 1: Station Hillside (x = 0)
    addBox(group, 14, 0.3, 14, 0, -0.15, -2, stoneLight);
    // Rusted wallowing boiler
    addCylinder(group, 0.85, 0.85, 3.2, 14, -1.8, 0.65, -2.2, ironRust, Math.PI * 0.48, 0.2);
    // Overturned railway truck
    addBox(group, 2.0, 0.8, 1.3, 2.1, 0.42, -1.6, woodDark, 0.4, 0.15, 3.0);
    // Steep blasting cliff wall
    addBox(group, 12, 6.2, 2.4, 0, 2.8, -7.2, woodMid);
    addBox(group, 4.5, 4.5, 1.8, -3.2, 2.1, -6.2, ironRust, 0.18);

    hotspots.push({
      id: 'hs-matadi-trail',
      anchorId: 'station-hill',
      label: 'Matadi Portage & Cataract Railway (§3)',
      position: new THREE.Vector3(-1.8, 1.3, -2.2),
      marginaliaId: 'm3',
    });

    // Anchor 2: Grove of Death (x = 15)
    addBox(group, 14, 0.3, 14, 15, -0.15, -2, woodDark);
    const trunkCoords = [
      [12.2, -1.8, 0.42],
      [14.4, -3.4, 0.55],
      [17.6, -2.1, 0.48],
      [15.8, -4.8, 0.62],
    ];
    for (const [tx, tz, rad] of trunkCoords) {
      addCylinder(group, rad * 0.72, rad, 6.4, 10, tx, 3.0, tz, woodDark);
    }
    addFoliageCluster(group, bundle.foliageCards.canopy, foliageMat, 13.5, 0.2, -2.8, 6.8, 6.8, 0.15);
    addFoliageCluster(group, bundle.foliageCards.canopy, foliageMat, 16.5, 0.2, -3.4, 7.2, 7.2, -0.2);
    addFoliageCluster(group, bundle.foliageCards.reeds, foliageMat, 15.0, 0.0, -1.2, 4.8, 2.2, 0);

    // Anchor 3: Chief Accountant's Office (x = 30)
    addBox(group, 9, 0.2, 8, 30, 0, 0, woodMid);
    // Back wall with open window framing the exterior dust
    addBox(group, 3.1, 5.0, 0.25, 27.1, 2.5, -2.9, stoneLight);
    addBox(group, 3.1, 5.0, 0.25, 32.9, 2.5, -2.9, stoneLight);
    addBox(group, 3.0, 1.4, 0.25, 30.0, 0.7, -2.9, stoneLight);
    addBox(group, 3.0, 1.4, 0.25, 30.0, 4.3, -2.9, stoneLight);
    // Distant hillside outside window
    addBox(group, 6.5, 2.6, 1.2, 30.0, 1.3, -7.0, ironRust);
    // Immaculate desk + open ledger pages
    addBox(group, 2.9, 0.14, 1.4, 30.0, 0.9, -1.2, woodDark);
    addBox(group, 1.05, 0.06, 0.78, 30.0, 1.0, -1.2, stoneLight);
    addBox(group, 0.04, 0.08, 0.76, 30.0, 1.02, -1.2, woodDark);
  } else {
    // Scene I.5: The Brickmaker, The Torchbearer & The Eldorado Gang
    anchors = [
      {
        id: 'central-yard',
        label: 'I · Central Station Yard',
        subtitle: 'After the Grass-Shed Fire',
        triggerPassageId: 'p1_0056',
        position: [0, 2.15, 5.8],
        lookAt: [0, 1.6, -3.0],
        fov: 50,
        darkness: 0.55,
      },
      {
        id: 'brickmaker-cabin',
        label: 'II · The Brickmaker’s Candle',
        subtitle: 'Kurtz’s Sketch of the Blindfolded Torchbearer',
        triggerPassageId: 'p1_0058',
        position: [15.0, 2.0, 3.4],
        lookAt: [15.0, 1.85, -2.5],
        fov: 45,
        darkness: 0.57,
        loupeHint: 'Examine Kurtz’s oil-sketch hanging against the clay wall.',
      },
      {
        id: 'upriver-verandah',
        label: 'III · The Darkness Upriver',
        subtitle: 'Eldorado Campfires & Part I Curtain',
        triggerPassageId: 'p1_0069',
        position: [30.0, 2.2, 5.0],
        lookAt: [30.0, 1.65, -5.5],
        fov: 48,
        darkness: 0.60,
      },
    ];

    // Anchor 1: Central Yard at Dusk (x = 0)
    addBox(group, 14, 0.25, 14, 0, -0.1, -2, woodDark);
    addBox(group, 3.4, 2.8, 3.0, -3.2, 1.4, -3.5, woodMid);
    addBox(group, 4.0, 0.3, 3.6, -3.2, 2.95, -3.5, ironRust); // Shed roof
    // Broken reed palisade fence
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue; // Neglected gap
      addBox(group, 0.22, 2.1 + Math.abs(Math.sin(i)) * 0.4, 0.14, i * 0.85, 1.05, -5.8, woodDark, 0, 0, Math.sin(i * 1.7) * 0.08);
    }
    addFoliageCluster(group, bundle.foliageCards.canopy, foliageMat, 3.8, 0, -4.8, 6.2, 6.2, -0.3);

    // Anchor 2: Brickmaker's Candlelit Cabin (x = 15)
    addBox(group, 9, 0.2, 8, 15, 0, 0, woodDark);
    addBox(group, 9, 5.0, 0.3, 15, 2.5, -2.8, woodMid);
    addBox(group, 0.3, 5.0, 8, 10.6, 2.5, 0, woodDark);
    addBox(group, 0.3, 5.0, 8, 19.4, 2.5, 0, woodDark);
    // Table + bottle + lit candle (amber accent)
    addBox(group, 2.4, 0.14, 1.3, 14.3, 0.85, -1.2, woodMid);
    addCylinder(group, 0.08, 0.11, 0.36, 8, 13.7, 1.1, -1.1, ironRust);
    addCylinder(group, 0.035, 0.035, 0.24, 8, 13.7, 1.38, -1.1, stoneLight);
    const flame = addCylinder(group, 0.01, 0.05, 0.13, 6, 13.7, 1.54, -1.1, candleAmber);
    // Kurtz's Torchbearer Oil Sketch on wall
    addBox(group, 2.2, 2.8, 0.12, 15.2, 2.15, -2.6, woodDark);
    const sketchTex = loadTex('./assets/portraits/kurtz-torchbearer-raw.jpg');
    const sketchPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 2.45),
      trackMat(createArchivalPlateMaterial(sketchTex, 1.0, 0.18))
    );
    sketchPlane.position.set(15.2, 2.15, -2.53);
    group.add(sketchPlane);

    hotspots.push({
      id: 'hs-delcommune',
      anchorId: 'brickmaker-cabin',
      label: 'Central Station Rivalries & Kurtz’s Sketch (§5)',
      position: new THREE.Vector3(15.2, 2.15, -2.3),
      marginaliaId: 'm5',
    });

    // Anchor 3: Verandah Looking Upriver (x = 30)
    addBox(group, 10, 0.2, 6, 30, 0.1, 0, woodDark);
    addBox(group, 10, 0.14, 0.2, 30, 1.15, -1.6, woodMid); // Verandah rail
    for (let px = 26; px <= 34; px += 2) {
      addCylinder(group, 0.08, 0.09, 3.2, 8, px, 1.6, -1.6, woodDark);
    }
    // Looming upriver forest wall & faint Eldorado campfires
    addFoliageCluster(group, bundle.foliageCards.canopy, foliageMat, 27.0, -0.2, -9.5, 9.5, 9.5, 0.1);
    addFoliageCluster(group, bundle.foliageCards.canopy, foliageMat, 32.5, -0.2, -10.5, 10.0, 10.0, -0.15);
    addCylinder(group, 0.02, 0.16, 0.28, 6, 31.2, 0.2, -5.8, candleAmber);

    animateFn = (t) => {
      flame.scale.y = 0.85 + Math.sin(t * 9.5) * 0.18;
    };
  }

  return {
    group,
    anchors,
    hotspots,
    update: animateFn,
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
