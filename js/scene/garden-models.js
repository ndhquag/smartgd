/**
 * garden-models.js
 * Procedural CAD-grade 3D Smart Garden diorama (raised bed ~4.4 x 2.6, height ~2.9).
 * Hollow enclosures, multi-strata soil with roots/pebbles, detailed PCBs, optical NPK chamber,
 * sliding twin-wall polycarbonate roof, mist system, AI camera & "Hey Coconut" smart speaker.
 */

import * as THREE from "three";
import { createGardenMaterials } from "./garden-materials.js";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addMesh(parent, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], opts = {}) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = opts.receiveShadow !== false;
  if (opts.noRaycast) mesh.userData.noRaycast = true;
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}

function addBox(parent, w, h, d, mat, pos = [0, 0, 0], rot = [0, 0, 0], opts = {}) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), mat, pos, rot, opts);
}

function addCyl(parent, rt, rb, h, segs, mat, pos = [0, 0, 0], rot = [0, 0, 0], opts = {}) {
  return addMesh(parent, new THREE.CylinderGeometry(rt, rb, h, segs), mat, pos, rot, opts);
}

/**
 * Builds a truly hollow enclosure box with real wall thickness so cross-sections
 * reveal internal PCBs, wiring, standoffs, and mechanical components.
 */
function makeHollowBox(w, h, d, t, mat, opts = {}) {
  const g = new THREE.Group();
  const { openFront = false, openTop = false, openBack = false } = opts;
  // Left & Right walls
  addBox(g, t, h, d, mat, [-w / 2 + t / 2, 0, 0]);
  addBox(g, t, h, d, mat, [w / 2 - t / 2, 0, 0]);
  // Bottom
  addBox(g, w - 2 * t, t, d, mat, [0, -h / 2 + t / 2, 0]);
  // Top
  if (!openTop) addBox(g, w - 2 * t, t, d, mat, [0, h / 2 - t / 2, 0]);
  // Back
  if (!openBack) addBox(g, w - 2 * t, h - (openTop ? t : 2 * t), t, mat, [0, openTop ? t / 2 : 0, -d / 2 + t / 2]);
  // Front
  if (!openFront) addBox(g, w - 2 * t, h - (openTop ? t : 2 * t), t, mat, [0, openTop ? t / 2 : 0, d / 2 - t / 2]);
  return g;
}

/** Curved organic leaf geometry aligned outward from origin along +Z. */
function createLeafGeometry(length = 0.28, width = 0.14, arch = 0.05) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.65, length * 0.22, width * 0.58, length * 0.72, 0, length);
  shape.bezierCurveTo(-width * 0.58, length * 0.72, -width * 0.65, length * 0.22, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 8);
  // Rotate flat onto XZ & gently curve downward toward tip
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = Math.max(0, Math.min(1, -z / length));
    const v = Math.abs(x) / (width * 0.5);
    const y = Math.sin(u * Math.PI) * arch - u * u * arch * 0.65 + v * 0.012;
    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

function createPinRow(parent, count, pitch, matMetal, matPlastic, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.set(rot[0], rot[1], rot[2]);
  addBox(g, count * pitch, 0.018, 0.018, matPlastic, [0, 0.009, 0]);
  const pinGeo = new THREE.BoxGeometry(0.005, 0.036, 0.005);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitch;
    addMesh(g, pinGeo, matMetal, [x, 0.018, 0]);
  }
  parent.add(g);
  return g;
}

function addCable(parent, points, radius, mat) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, Math.max(12, points.length * 6), radius, 7, false);
  return addMesh(parent, geo, mat, [0, 0, 0], [0, 0, 0], { castShadow: false });
}

function tagSubtree(obj, partId, subsystemId) {
  obj.userData.partId = partId;
  obj.userData.subsystemId = subsystemId;
  obj.traverse((child) => {
    child.userData.partId = partId;
    child.userData.subsystemId = subsystemId;
  });
}

const SUBSYSTEM_IDS = [
  "structure-soil",
  "main-controller",
  "auto-roof",
  "mist-system",
  "npk-ec-probe",
  "ai-camera",
  "ai-voice",
];

const SYSTEM_EXPLODE = {
  "structure-soil": [0, -0.35, 0],
  "main-controller": [-0.95, 0.16, 0.85],
  "auto-roof": [0, 1.05, 0],
  "mist-system": [0.95, 0.28, -0.62],
  "npk-ec-probe": [0.22, 0.36, 1.05],
  "ai-camera": [0.82, 0.85, 0.52],
  "ai-voice": [1.05, 0.08, 0.82],
};

export function buildSmartGardenModel({ clippingPlanes = [] } = {}) {
  const { materials: M, dynamicTextures } = createGardenMaterials(clippingPlanes);
  const rng = mulberry32(202612);

  const rootGroup = new THREE.Group();
  rootGroup.name = "smart-garden-root";

  const subsystemGroups = new Map();
  for (const id of SUBSYSTEM_IDS) {
    const grp = new THREE.Group();
    grp.name = `sub-${id}`;
    grp.userData.subsystemId = id;
    rootGroup.add(grp);
    subsystemGroups.set(id, grp);
  }

  const partMap = new Map();

  function registerPart(partId, subsystemId, obj, subExplode = [0, 0, 0]) {
    const sysVec = SYSTEM_EXPLODE[subsystemId] || [0, 0, 0];
    obj.name = partId;
    obj.userData.partId = partId;
    obj.userData.subsystemId = subsystemId;
    obj.userData.basePosition = obj.position.clone();
    obj.userData.systemExplodeVec = new THREE.Vector3(sysVec[0], sysVec[1], sysVec[2]);
    obj.userData.subExplodeVec = new THREE.Vector3(subExplode[0], subExplode[1], subExplode[2]);
    tagSubtree(obj, partId, subsystemId);
    subsystemGroups.get(subsystemId).add(obj);
    partMap.set(partId, obj);
    return obj;
  }

  // Animated handles collected across subsystems
  const anim = {
    swayPlants: [],
    pestLeafPos: new THREE.Vector3(0.72, 1.15, 0.16),
    roofSlideGroup: null,
    leadScrew: null,
    nemaShaft: null,
    limitOpenLed: null,
    limitCloseLed: null,
    mistParticles: null,
    mistData: [],
    ulnLedMats: [],
    pumpGroup: null,
    waterVolume: null,
    npkLeds: [],
    npkBeams: [],
    rainDrops: null,
    rainData: [],
    rainGlowMat: null,
    aiScanGroup: null,
    aiReticle: null,
    voiceRings: [],
    voiceHalo: null,
    soilParticles: null,
    soilParticleBase: [],
    oledTimer: 0,
    voiceTimer: 0,
    roofProgress: 0,
    currentNpkBand: 0,
  };

  // =========================================================================
  // 1. SUBSYSTEM: structure-soil
  //    Raised bed footprint: X: -2.20..+2.20 (4.40m), Z: -1.30..+1.30 (2.60m)
  // =========================================================================
  const bedW = 4.4;
  const bedD = 2.6;
  const wallT = 0.11;

  // 1a. garden-frame
  {
    const g = new THREE.Group();
    // 4 rubberized leveling feet + corner aluminum extrusions
    const cornerXs = [-bedW / 2 + 0.08, bedW / 2 - 0.08];
    const cornerZs = [-bedD / 2 + 0.08, bedD / 2 - 0.08];
    for (const cx of cornerXs) {
      for (const cz of cornerZs) {
        addCyl(g, 0.09, 0.11, 0.06, 12, M.rubberBlack, [cx, 0.03, cz]);
        addBox(g, 0.13, 0.90, 0.13, M.darkMetal, [cx, 0.51, cz]);
        // L-gusset brackets at top & bottom corners
        addBox(g, 0.18, 0.06, 0.18, M.aluminum, [cx, 0.12, cz]);
        addBox(g, 0.18, 0.06, 0.18, M.aluminum, [cx, 0.93, cz]);
      }
    }
    // Bottom structural frame & tray floor plate (supports soil drainage)
    addBox(g, bedW - 0.12, 0.06, bedD - 0.12, M.darkMetal, [0, 0.11, 0]);
    // 4 wooden double-walled planks around perimeter (hollow interior!)
    for (let i = 0; i < 4; i++) {
      const py = 0.24 + i * 0.185;
      addBox(g, bedW - 0.24, 0.17, wallT, M.wood, [0, py, bedD / 2 - wallT / 2]);
      addBox(g, bedW - 0.24, 0.17, wallT, M.wood, [0, py, -bedD / 2 + wallT / 2]);
      addBox(g, wallT, 0.17, bedD - 0.24, M.wood, [-bedW / 2 + wallT / 2, py, 0]);
      addBox(g, wallT, 0.17, bedD - 0.24, M.wood, [bedW / 2 - wallT / 2, py, 0]);
    }
    // Interior waterproof HDPE liner strips on walls
    addBox(g, bedW - 0.26, 0.72, 0.02, M.enclosureDark, [0, 0.50, bedD / 2 - wallT - 0.01]);
    addBox(g, bedW - 0.26, 0.72, 0.02, M.enclosureDark, [0, 0.50, -bedD / 2 + wallT + 0.01]);
    addBox(g, 0.02, 0.72, bedD - 0.26, M.enclosureDark, [-bedW / 2 + wallT + 0.01, 0.50, 0]);
    addBox(g, 0.02, 0.72, bedD - 0.26, M.enclosureDark, [bedW / 2 - wallT - 0.01, 0.50, 0]);

    // Top wide aluminum-capped timber rim
    addBox(g, bedW + 0.06, 0.06, 0.16, M.aluminum, [0, 0.94, bedD / 2 - 0.04]);
    addBox(g, bedW + 0.06, 0.06, 0.16, M.aluminum, [0, 0.94, -bedD / 2 + 0.04]);
    addBox(g, 0.16, 0.06, bedD - 0.12, M.aluminum, [-bedW / 2 + 0.04, 0.94, 0]);
    addBox(g, 0.16, 0.06, bedD - 0.12, M.aluminum, [bedW / 2 - 0.04, 0.94, 0]);

    // Vertical mid stiffening ribs along front/back
    for (const rx of [-0.95, 0, 0.95]) {
      addBox(g, 0.06, 0.76, 0.04, M.darkMetal, [rx, 0.52, bedD / 2 + 0.015]);
      addBox(g, 0.06, 0.76, 0.04, M.darkMetal, [rx, 0.52, -bedD / 2 - 0.015]);
    }

    // Side utility shelf on right for mist tank
    addBox(g, 0.78, 0.05, 0.86, M.darkMetal, [2.52, 0.14, -0.35]);
    addBox(g, 0.06, 0.14, 0.06, M.aluminum, [2.84, 0.07, -0.72]);
    addBox(g, 0.06, 0.14, 0.06, M.aluminum, [2.84, 0.07, 0.02]);
    addBox(g, 0.06, 0.14, 0.06, M.aluminum, [2.22, 0.07, -0.72]);
    addBox(g, 0.06, 0.14, 0.06, M.aluminum, [2.22, 0.07, 0.02]);

    // Front school/team nameplate plaque
    addBox(g, 1.38, 0.34, 0.04, M.darkMetal, [0.22, 0.56, bedD / 2 + 0.04]);
    addMesh(g, new THREE.PlaneGeometry(1.30, 0.30), M.plaque, [0.22, 0.56, bedD / 2 + 0.063]);

    // Hex bolts along rim corners
    const boltGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.02, 6);
    for (const bx of [-2.05, -0.95, 0, 0.95, 2.05]) {
      addMesh(g, boltGeo, M.steel, [bx, 0.975, bedD / 2 - 0.04]);
      addMesh(g, boltGeo, M.steel, [bx, 0.975, -bedD / 2 + 0.04]);
    }
    registerPart("garden-frame", "structure-soil", g, [0, -0.22, 0]);
  }

  // 1b. soil-drainage (Y = 0.14..0.34)
  {
    const g = new THREE.Group();
    addBox(g, 4.12, 0.20, 2.32, M.soilDrainage, [0, 0.24, 0]);
    // Perforated horizontal drain pipe running lengthwise inside gravel bed
    addCyl(g, 0.055, 0.055, 3.92, 16, M.drainPipe, [0, 0.22, -0.25], [0, 0, Math.PI / 2]);
    addCyl(g, 0.058, 0.058, 0.12, 16, M.darkMetal, [2.04, 0.22, -0.25], [0, 0, Math.PI / 2]);
    // Perforation rings visually represented
    for (let x = -1.6; x <= 1.6; x += 0.32) {
      addBox(g, 0.02, 0.115, 0.018, M.enclosureDark, [x, 0.22, -0.25]);
    }
    // 72 instanced 3D pebbles & clay LECA spheres inside the drainage layer
    const pebbleGeo = new THREE.DodecahedronGeometry(0.045, 0);
    const greyInst = new THREE.InstancedMesh(pebbleGeo, M.pebbleGrey, 44);
    const clayInst = new THREE.InstancedMesh(pebbleGeo, M.pebbleClay, 36);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 44; i++) {
      dummy.position.set((rng() - 0.5) * 3.88, 0.17 + rng() * 0.15, (rng() - 0.5) * 2.08);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      dummy.scale.set(0.8 + rng() * 1.1, 0.55 + rng() * 0.6, 0.8 + rng() * 1.0);
      dummy.updateMatrix();
      greyInst.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < 36; i++) {
      dummy.position.set((rng() - 0.5) * 3.88, 0.17 + rng() * 0.15, (rng() - 0.5) * 2.08);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      const s = 0.65 + rng() * 0.7;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      clayInst.setMatrixAt(i, dummy.matrix);
    }
    greyInst.instanceMatrix.needsUpdate = true;
    clayInst.instanceMatrix.needsUpdate = true;
    g.add(greyInst, clayInst);
    registerPart("soil-drainage", "structure-soil", g, [0, -0.52, 0]);
  }

  // 1c. soil-bed-roots (Y = 0.34..0.64) + 3D branching roots + glowing moisture/nutrient particles
  {
    const g = new THREE.Group();
    addBox(g, 4.12, 0.30, 2.32, M.soilRoots, [0, 0.49, 0]);

    // Filter geotextile thin mat separating roots from drainage
    addBox(g, 4.10, 0.015, 2.30, M.enclosureGray, [0, 0.345, 0]);

    // 3D branching root systems under major plants
    const plantRoots = [
      [-1.35, -0.45], [-0.55, -0.32], [0.72, 0.16], [1.45, -0.38],
      [-1.12, 0.48], [-0.28, 0.52], [1.32, 0.52], [0.22, -0.55],
    ];
    for (const [rx, rz] of plantRoots) {
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2 + rng() * 0.6;
        const reach = 0.18 + rng() * 0.24;
        const midR = reach * 0.55;
        addCable(
          g,
          [
            [rx, 0.64, rz],
            [rx + Math.cos(ang) * midR, 0.53 - rng() * 0.05, rz + Math.sin(ang) * midR],
            [rx + Math.cos(ang + 0.3) * reach, 0.42 - rng() * 0.06, rz + Math.sin(ang + 0.3) * reach],
          ],
          0.008 + rng() * 0.006,
          M.rootFiber
        );
      }
    }

    // Glowing moisture (cyan) & NPK nutrient (violet/pink/orange) particles inside humus
    const pCount = 72;
    const pPositions = new Float32Array(pCount * 3);
    const pColors = new Float32Array(pCount * 3);
    const palette = [
      new THREE.Color(0x38bdf8), // H2O
      new THREE.Color(0xa78bfa), // N
      new THREE.Color(0xf472b6), // P
      new THREE.Color(0xfb923c), // K
    ];
    for (let i = 0; i < pCount; i++) {
      const px = (rng() - 0.5) * 3.85;
      const py = 0.38 + rng() * 0.26;
      const pz = (rng() - 0.5) * 2.02;
      pPositions[i * 3] = px;
      pPositions[i * 3 + 1] = py;
      pPositions[i * 3 + 2] = pz;
      anim.soilParticleBase.push({ x: px, y: py, z: pz, ph: rng() * Math.PI * 2 });
      const col = palette[i % palette.length];
      pColors[i * 3] = col.r;
      pColors[i * 3 + 1] = col.g;
      pColors[i * 3 + 2] = col.b;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(pColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      clippingPlanes,
      depthWrite: false,
    });
    const pts = new THREE.Points(pGeo, pMat);
    pts.userData.noRaycast = true;
    g.add(pts);
    anim.soilParticles = pts;

    registerPart("soil-bed-roots", "structure-soil", g, [0, -0.14, 0]);
  }

  // 1d. soil-bed-top (Y = 0.64..0.84) + lush garden crops (tomato, chili, lettuce, herbs, hero pest leaf)
  {
    const g = new THREE.Group();
    addBox(g, 4.12, 0.20, 2.32, M.soilTop, [0, 0.74, 0]);

    // Soft sculpted soil ridges/mounds along Z rows
    for (const mz of [-0.48, 0.18, 0.62]) {
      const mound = addCyl(g, 0.22, 0.30, 3.85, 8, M.soilTop, [0, 0.825, mz], [0, 0, Math.PI / 2]);
      mound.scale.set(0.32, 1, 1);
    }

    const leafGeo = createLeafGeometry(0.30, 0.16, 0.06);
    const smallLeafGeo = createLeafGeometry(0.20, 0.11, 0.04);
    const heroPestLeafGeo = createLeafGeometry(0.42, 0.24, 0.06);

    function addPlantCluster(x, z, { height = 0.56, kind = "tomato", leafCount = 9, heroPest = false } = {}) {
      const p = new THREE.Group();
      p.position.set(x, 0.84, z);
      // Main stem
      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3((rng() - 0.5) * 0.06, height * 0.45, (rng() - 0.5) * 0.06),
        new THREE.Vector3((rng() - 0.5) * 0.08, height, (rng() - 0.5) * 0.08),
      ]);
      addMesh(p, new THREE.TubeGeometry(stemCurve, 10, 0.022, 7, false), M.stem);

      // Branching leaves
      for (let i = 0; i < leafCount; i++) {
        const frac = 0.24 + (i / leafCount) * 0.72;
        const pt = stemCurve.getPoint(frac);
        const yaw = i * 2.399 + rng() * 0.35; // golden angle
        const tilt = 0.28 + (1 - frac) * 0.4;
        const useBright = i % 3 === 0;
        const lm = addMesh(
          p,
          kind === "lettuce" ? leafGeo : smallLeafGeo,
          useBright ? M.leafBright : M.leaf,
          [pt.x, pt.y, pt.z],
          [tilt, yaw, (rng() - 0.5) * 0.18]
        );
        if (kind === "lettuce") lm.scale.setScalar(1.05 + rng() * 0.25);
      }

      if (kind === "tomato") {
        // Bamboo stake
        addCyl(p, 0.014, 0.018, height + 0.28, 7, M.woodCut, [0.06, (height + 0.28) / 2, -0.04]);
        // Tomatoes (red & unripe green) + tiny yellow blossoms
        for (let t = 0; t < 4; t++) {
          const ang = t * 1.65 + 0.4;
          const yy = height * (0.42 + t * 0.12);
          addMesh(
            p,
            new THREE.SphereGeometry(0.048, 12, 10),
            t === 2 ? M.tomatoGreen : M.tomatoRed,
            [Math.cos(ang) * 0.11, yy, Math.sin(ang) * 0.11]
          );
        }
        for (let f = 0; f < 3; f++) {
          addMesh(p, new THREE.OctahedronGeometry(0.025, 0), M.flowerYellow, [(rng() - 0.5) * 0.2, height * 0.84 + rng() * 0.1, (rng() - 0.5) * 0.2]);
        }
      } else if (kind === "chili") {
        for (let c = 0; c < 4; c++) {
          const ang = c * 1.5 + 0.2;
          const yy = height * (0.44 + c * 0.1);
          const chili = addCyl(p, 0.008, 0.022, 0.11, 8, M.chiliRed, [Math.cos(ang) * 0.12, yy, Math.sin(ang) * 0.12], [0.22, ang, 0.15]);
          chili.rotation.x = Math.PI + 0.25;
        }
      } else if (kind === "lettuce") {
        for (let i = 0; i < 6; i++) {
          addMesh(p, leafGeo, i % 2 === 0 ? M.leafBright : M.leaf, [0, 0.05, 0], [0.55 - (i % 2) * 0.2, (i / 6) * Math.PI * 2, 0]);
        }
      }

      if (heroPest) {
        // Hero prominent leaf with subtle blight/pest lesion aimed cleanly at AI camera
        const pestLeaf = addMesh(p, heroPestLeafGeo, M.leafPest, [0.02, 0.34, 0.04], [0.22, 0.45, -0.06], {
          name: "hero-pest-leaf",
        });
        pestLeaf.scale.setScalar(1.08);
      }

      g.add(p);
      anim.swayPlants.push({ group: p, phase: rng() * Math.PI * 2, amp: 0.022 + rng() * 0.015 });
    }

    // Balanced lush crop layout leaving clear sightline for NPK PCB/PTFE at (0.38, 0.62) & EC probe (0.96, 0.76)
    addPlantCluster(-1.38, -0.45, { height: 0.68, kind: "tomato", leafCount: 12 });
    addPlantCluster(-0.56, -0.34, { height: 0.60, kind: "chili", leafCount: 10 });
    addPlantCluster(0.18, -0.46, { height: 0.50, kind: "herb", leafCount: 10 });
    addPlantCluster(1.42, -0.36, { height: 0.64, kind: "tomato", leafCount: 11 });
    addPlantCluster(-1.58, 0.35, { height: 0.24, kind: "lettuce", leafCount: 6 });
    addPlantCluster(-0.68, 0.52, { height: 0.22, kind: "lettuce", leafCount: 7 });
    addPlantCluster(1.42, 0.42, { height: 0.24, kind: "lettuce", leafCount: 6 });
    // Hero plant directly under AI camera frustum!
    addPlantCluster(0.72, 0.16, { height: 0.58, kind: "chili", leafCount: 9, heroPest: true });

    registerPart("soil-bed-top", "structure-soil", g, [0, 0.34, 0]);
  }

  // =========================================================================
  // 2. SUBSYSTEM: main-controller
  //    Mounted front-left at X = -1.60, Y = 0.76, Z = 1.44
  // =========================================================================
  const boxX = -1.58;
  const boxY = 0.76;
  const boxZ = 1.46;

  // 2a. main-box (hollow IP65 enclosure with smoky hinged lid, latches & glands)
  {
    const g = new THREE.Group();
    g.position.set(boxX, boxY, boxZ);
    const body = makeHollowBox(0.86, 0.62, 0.28, 0.032, M.enclosureGray, { openFront: true });
    g.add(body);
    // Rubber gasket rim
    addBox(g, 0.84, 0.02, 0.025, M.rubberBlack, [0, 0.30, 0.132]);
    addBox(g, 0.84, 0.02, 0.025, M.rubberBlack, [0, -0.30, 0.132]);
    addBox(g, 0.02, 0.60, 0.025, M.rubberBlack, [-0.42, 0, 0.132]);
    addBox(g, 0.02, 0.60, 0.025, M.rubberBlack, [0.42, 0, 0.132]);
    // Translucent smoky front lid (so ESP32 & OLED gleam clearly inside!)
    addBox(g, 0.82, 0.58, 0.022, M.smokyLid, [0, 0, 0.145], [0, 0, 0], { noRaycast: true });
    // Hinges on left, latches on right
    addCyl(g, 0.018, 0.018, 0.09, 10, M.darkMetal, [-0.435, 0.18, 0.13]);
    addCyl(g, 0.018, 0.018, 0.09, 10, M.darkMetal, [-0.435, -0.18, 0.13]);
    addBox(g, 0.04, 0.11, 0.045, M.steel, [0.44, 0.15, 0.12]);
    addBox(g, 0.04, 0.11, 0.045, M.steel, [0.44, -0.15, 0.12]);
    // Rear mounting flange attaching to garden frame
    addBox(g, 0.94, 0.08, 0.06, M.darkMetal, [0, 0.24, -0.16]);
    addBox(g, 0.94, 0.08, 0.06, M.darkMetal, [0, -0.24, -0.16]);
    // Internal backplate DIN rail & PCB standoffs
    addBox(g, 0.72, 0.045, 0.022, M.aluminum, [0, -0.19, -0.10]);
    for (const [sx, sy] of [[-0.28, -0.02], [0.06, -0.02], [-0.28, -0.14], [0.06, -0.14]]) {
      addCyl(g, 0.011, 0.011, 0.055, 8, M.brass, [sx, sy, -0.09], [Math.PI / 2, 0, 0]);
    }
    // 3 bottom cable glands + wires entering raised bed
    for (let i = 0; i < 3; i++) {
      const gx = -0.22 + i * 0.22;
      addCyl(g, 0.032, 0.038, 0.075, 10, M.darkMetal, [gx, -0.34, 0]);
      addCyl(g, 0.022, 0.022, 0.04, 8, M.rubberBlack, [gx, -0.38, 0]);
    }
    // Terminal screw block inside bottom
    addBox(g, 0.34, 0.065, 0.055, M.pcbGreen, [0.16, -0.19, -0.055]);
    for (let i = 0; i < 6; i++) {
      addCyl(g, 0.012, 0.012, 0.025, 8, M.brass, [0.03 + i * 0.052, -0.19, -0.025], [Math.PI / 2, 0, 0]);
    }
    // Color-coded wiring harnesses connecting glands -> frame
    addCable(g, [[-0.22, -0.39, 0], [-0.22, -0.50, -0.12], [-0.15, -0.44, -0.28]], 0.011, M.ledCyan);
    addCable(g, [[0, -0.39, 0], [0, -0.48, -0.10], [0.18, -0.42, -0.28]], 0.011, M.ledAmber);
    addCable(g, [[0.22, -0.39, 0], [0.22, -0.46, -0.12], [0.35, -0.40, -0.26]], 0.011, M.ledEmerald);

    registerPart("main-box", "main-controller", g, [-0.18, 0, -0.10]);
  }

  // 2b. main-esp32 (inside main-box left-lower zone)
  {
    const g = new THREE.Group();
    g.position.set(boxX - 0.14, boxY - 0.04, boxZ - 0.03);
    addBox(g, 0.36, 0.22, 0.016, M.pcbDark, [0, 0, 0]);
    // ESP-WROOM-32 metallic RF shield
    addBox(g, 0.135, 0.12, 0.028, M.rfShield, [-0.075, 0.01, 0.022]);
    // PCB antenna meandering end
    addBox(g, 0.045, 0.115, 0.018, M.pcbBlack, [-0.165, 0.01, 0.016]);
    // USB-C port
    addBox(g, 0.055, 0.06, 0.028, M.steel, [0.16, 0, 0.018]);
    // CP2102 bridge & regulator chips
    addBox(g, 0.04, 0.04, 0.014, M.chipBlack, [0.06, 0.02, 0.015]);
    addBox(g, 0.032, 0.028, 0.014, M.chipBlack, [0.05, -0.045, 0.015]);
    // Pin header rows
    createPinRow(g, 11, 0.026, M.brass, M.chipBlack, [0, 0.095, 0.01], [Math.PI / 2, 0, 0]);
    createPinRow(g, 11, 0.026, M.brass, M.chipBlack, [0, -0.095, 0.01], [Math.PI / 2, 0, 0]);
    // Status LEDs
    addBox(g, 0.016, 0.016, 0.014, M.ledEmerald, [0.11, 0.05, 0.016]);
    addBox(g, 0.016, 0.016, 0.014, M.ledRed, [0.11, -0.05, 0.016]);
    registerPart("main-esp32", "main-controller", g, [-0.18, -0.06, 0.28]);
  }

  // 2c. main-oled (0.96" SSD1306 display upper window inside main-box)
  {
    const g = new THREE.Group();
    g.position.set(boxX + 0.04, boxY + 0.16, boxZ + 0.035);
    addBox(g, 0.44, 0.22, 0.018, M.pcbBlue, [0, 0, -0.01]);
    addBox(g, 0.40, 0.19, 0.014, M.chipBlack, [0, -0.005, 0.005]);
    addMesh(g, new THREE.PlaneGeometry(0.37, 0.175), M.oledMat, [0, -0.005, 0.014]);
    // 4-pin I2C header (VCC GND SCL SDA)
    createPinRow(g, 4, 0.03, M.brass, M.chipBlack, [0, 0.098, -0.005], [Math.PI / 2, 0, 0]);
    registerPart("main-oled", "main-controller", g, [0.05, 0.18, 0.36]);
  }

  // 2d. main-setup-btn (brass/emerald tactile push button right bezel)
  {
    const g = new THREE.Group();
    g.position.set(boxX + 0.28, boxY - 0.04, boxZ + 0.07);
    addBox(g, 0.09, 0.09, 0.04, M.pcbGreen, [0, 0, -0.03]);
    addCyl(g, 0.046, 0.046, 0.07, 16, M.brass, [0, 0, 0.02], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.032, 0.032, 0.04, 16, M.ledEmerald, [0, 0, 0.055], [Math.PI / 2, 0, 0]);
    // Internal spring plunger contact behind bezel
    addCyl(g, 0.018, 0.018, 0.06, 10, M.steel, [0, 0, -0.05], [Math.PI / 2, 0, 0]);
    registerPart("main-setup-btn", "main-controller", g, [0.30, -0.04, 0.34]);
  }

  // 2e. sensor-dht11 (sky-blue louvered housing on front-left corner bracket)
  {
    const g = new THREE.Group();
    g.position.set(-2.28, 1.18, 1.08);
    // Bracket arm from post
    addBox(g, 0.20, 0.04, 0.05, M.aluminum, [0.10, -0.06, 0]);
    // Hollow louvered blue cage
    const shell = makeHollowBox(0.16, 0.22, 0.11, 0.015, M.dhtBlue, { openFront: true });
    g.add(shell);
    for (let i = 0; i < 4; i++) {
      addBox(g, 0.13, 0.012, 0.018, M.dhtBlue, [0, -0.065 + i * 0.044, 0.048]);
    }
    // Internal humidity sensing element + thermistor inside hollow cage!
    addBox(g, 0.09, 0.13, 0.016, M.pcbGreen, [0, 0.01, -0.015]);
    addBox(g, 0.065, 0.07, 0.018, M.rfShield, [0, 0.02, 0.004]);
    addMesh(g, new THREE.SphereGeometry(0.016, 8, 8), M.chipBlack, [0, -0.035, 0.012]);
    createPinRow(g, 3, 0.028, M.brass, M.chipBlack, [0, -0.125, -0.01]);
    registerPart("sensor-dht11", "main-controller", g, [-0.36, 0.12, 0.08]);
  }

  // 2f. sensor-soil-moist (capacitive blade probe plunged into soil front-left)
  {
    const g = new THREE.Group();
    g.position.set(-1.18, 0.80, 0.72);
    // Waterproof epoxy electronics head
    addBox(g, 0.11, 0.13, 0.032, M.enclosureDark, [0, 0.14, 0]);
    addBox(g, 0.075, 0.075, 0.016, M.chipBlack, [0, 0.14, 0.015]);
    // Capacitive blade extending down into topsoil & root layer
    addBox(g, 0.085, 0.44, 0.016, M.pcbBlack, [0, -0.12, 0]);
    // Copper sensing pads visible on cutaway!
    addBox(g, 0.024, 0.34, 0.019, M.copper, [-0.02, -0.14, 0]);
    addBox(g, 0.024, 0.34, 0.019, M.copper, [0.02, -0.14, 0]);
    // Lead cable curving toward main box
    addCable(g, [[0, 0.21, 0], [-0.05, 0.30, 0.28], [-0.30, -0.08, 0.62]], 0.010, M.rubberBlack);
    registerPart("sensor-soil-moist", "main-controller", g, [-0.12, 0.28, -0.12]);
  }

  // 2g. sensor-rain (tilted blue/gold interdigitated rain plate on left mast)
  {
    const g = new THREE.Group();
    g.position.set(-2.22, 1.44, 0.56);
    addCyl(g, 0.022, 0.022, 0.50, 10, M.aluminum, [0.02, -0.24, 0]);
    const plate = new THREE.Group();
    plate.rotation.set(-0.46, 0.18, 0);
    addBox(plate, 0.24, 0.022, 0.32, M.pcbBlue, [0, 0, 0]);
    addMesh(plate, new THREE.PlaneGeometry(0.22, 0.30), M.rainPlate, [0, 0.013, 0], [-Math.PI / 2, 0, 0]);
    // Glow rim when wet
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      clippingPlanes,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    anim.rainGlowMat = glowMat;
    addMesh(plate, new THREE.PlaneGeometry(0.25, 0.33), glowMat, [0, 0.018, 0], [-Math.PI / 2, 0, 0], { noRaycast: true });
    g.add(plate);
    registerPart("sensor-rain", "main-controller", g, [-0.36, 0.28, -0.12]);
  }

  // 2h. sensor-ldr (CdS photoresistor in clear weatherproof dome on sensor post)
  {
    const g = new THREE.Group();
    g.position.set(-2.28, 1.62, 0.96);
    addCyl(g, 0.018, 0.02, 0.36, 10, M.aluminum, [0, -0.18, 0]);
    addCyl(g, 0.072, 0.078, 0.045, 16, M.enclosureDark, [0, 0, 0]);
    addBox(g, 0.08, 0.012, 0.08, M.pcbBlue, [0, 0.025, 0]);
    // CdS serpentine head
    addCyl(g, 0.036, 0.036, 0.016, 16, M.fpcOrange, [0, 0.042, 0]);
    addMesh(g, new THREE.SphereGeometry(0.068, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.glassClear, [0, 0.022, 0], [0, 0, 0], { noRaycast: true });
    registerPart("sensor-ldr", "main-controller", g, [-0.36, 0.42, 0.14]);
  }

  // =========================================================================
  // 3. SUBSYSTEM: auto-roof
  //    Gantry rails, T8 lead-screw, NEMA14 stepper, telescoping twin-wall canopy,
  //    ESP32 + A4988 control box, limit switches D33 (open) & D32 (close).
  // =========================================================================

  // 3a. roof-rails-screw (pillars, linear rails, fixed truss, T8 threaded lead-screw)
  {
    const g = new THREE.Group();
    // 4 upper aluminum extrusion gantry pillars rising from rim (Y=0.96 -> Y=2.02)
    for (const px of [-2.12, 2.12]) {
      for (const pz of [-1.22, 1.22]) {
        addBox(g, 0.085, 1.08, 0.085, M.aluminum, [px, 1.50, pz]);
        addBox(g, 0.14, 0.04, 0.14, M.darkMetal, [px, 0.98, pz]);
        addBox(g, 0.12, 0.04, 0.12, M.darkMetal, [px, 2.02, pz]);
      }
      // End gable arches connecting front <-> back pillars
      addBox(g, 0.06, 0.06, 2.52, M.aluminum, [px, 2.02, 0]);
      // Side pitched roof rafters
      addBox(g, 0.055, 0.055, 1.38, M.aluminum, [px, 2.26, -0.62], [0.36, 0, 0]);
      addBox(g, 0.055, 0.055, 1.38, M.aluminum, [px, 2.26, 0.62], [-0.36, 0, 0]);
    }
    // Longitudinal linear guide rails (front & rear)
    addBox(g, 4.44, 0.075, 0.075, M.aluminum, [0, 2.02, 1.22]);
    addBox(g, 4.44, 0.075, 0.075, M.aluminum, [0, 2.02, -1.22]);
    // Polished steel round guide rods
    addCyl(g, 0.018, 0.018, 4.30, 12, M.steel, [0, 2.09, 1.15], [0, 0, Math.PI / 2]);
    addCyl(g, 0.018, 0.018, 4.30, 12, M.steel, [0, 2.09, -1.15], [0, 0, Math.PI / 2]);
    // Ridge beam
    addBox(g, 4.36, 0.055, 0.065, M.darkMetal, [0, 2.50, 0]);

    // Fixed left polycarbonate wing (X: -2.16..+0.04) slightly higher to let right wing tuck under!
    const fixedWing = new THREE.Group();
    const fixPolyF = addBox(fixedWing, 2.20, 0.022, 1.36, M.polycarbonate, [-1.06, 2.34, 0.63], [-0.34, 0, 0], { noRaycast: true });
    const fixPolyB = addBox(fixedWing, 2.20, 0.022, 1.36, M.polycarbonate, [-1.06, 2.34, -0.63], [0.34, 0, 0], { noRaycast: true });
    fixPolyF.castShadow = false;
    fixPolyB.castShadow = false;
    for (const mx of [-2.12, -1.40, -0.68, 0.04]) {
      addBox(fixedWing, 0.04, 0.05, 1.38, M.aluminum, [mx, 2.34, 0.63], [-0.34, 0, 0]);
      addBox(fixedWing, 0.04, 0.05, 1.38, M.aluminum, [mx, 2.34, -0.63], [0.34, 0, 0]);
    }
    g.add(fixedWing);

    // Central front T8 threaded lead-screw & pillow block bearings
    const screwGrp = new THREE.Group();
    screwGrp.position.set(0, 2.04, 1.07);
    addCyl(screwGrp, 0.020, 0.020, 4.18, 14, M.steel, [0, 0, 0], [0, 0, Math.PI / 2]);
    // Visual helical thread rings
    const ringGeo = new THREE.TorusGeometry(0.022, 0.005, 6, 12);
    for (let x = -1.96; x <= 1.96; x += 0.14) {
      addMesh(screwGrp, ringGeo, M.brass, [x, 0, 0], [0, Math.PI / 2, 0], { castShadow: false });
    }
    g.add(screwGrp);
    anim.leadScrew = screwGrp;

    // Pillow block bearings at ends
    addBox(g, 0.09, 0.10, 0.09, M.darkMetal, [-2.06, 2.04, 1.07]);
    addBox(g, 0.09, 0.10, 0.09, M.darkMetal, [2.06, 2.04, 1.07]);
    registerPart("roof-rails-screw", "auto-roof", g, [0, -0.05, 0]);
  }

  // 3b. roof-canopy (sliding right polycarbonate wing that travels left under fixed wing!)
  {
    const g = new THREE.Group();
    const slider = new THREE.Group();
    // Covers X: 0.02..+2.18 when closed (roofOpen=0); slides left -1.95m when open!
    addBox(slider, 2.18, 0.022, 1.32, M.polycarbonate, [1.10, 2.26, 0.61], [-0.34, 0, 0], { noRaycast: true, castShadow: false });
    addBox(slider, 2.18, 0.022, 1.32, M.polycarbonate, [1.10, 2.26, -0.61], [0.34, 0, 0], { noRaycast: true, castShadow: false });
    // Sliding perimeter aluminum frame & mullions
    addBox(slider, 2.22, 0.048, 0.055, M.aluminum, [1.10, 2.05, 1.21]);
    addBox(slider, 2.22, 0.048, 0.055, M.aluminum, [1.10, 2.05, -1.21]);
    addBox(slider, 2.22, 0.048, 0.055, M.darkMetal, [1.10, 2.47, 0]);
    for (const mx of [0.02, 0.74, 1.46, 2.16]) {
      addBox(slider, 0.042, 0.046, 1.33, M.aluminum, [mx, 2.26, 0.61], [-0.34, 0, 0]);
      addBox(slider, 0.042, 0.046, 1.33, M.aluminum, [mx, 2.26, -0.61], [0.34, 0, 0]);
    }
    // Linear bearing carriage blocks (front & rear)
    addBox(slider, 0.16, 0.085, 0.09, M.brass, [0.16, 2.08, 1.15]);
    addBox(slider, 0.16, 0.085, 0.09, M.brass, [2.04, 2.08, 1.15]);
    addBox(slider, 0.16, 0.085, 0.09, M.darkMetal, [0.16, 2.08, -1.15]);
    addBox(slider, 0.16, 0.085, 0.09, M.darkMetal, [2.04, 2.08, -1.15]);
    // Brass T8 lead-screw nut block attached to slider!
    addCyl(slider, 0.048, 0.048, 0.12, 16, M.brass, [0.18, 2.04, 1.07], [0, 0, Math.PI / 2]);
    addBox(slider, 0.03, 0.11, 0.11, M.brass, [0.12, 2.04, 1.07]);
    // Trigger striker tab for limit switches
    addBox(slider, 0.05, 0.08, 0.06, M.ledLime, [0.12, 2.04, 1.24]);
    addBox(slider, 0.05, 0.08, 0.06, M.ledAmber, [2.04, 2.04, 1.24]);

    g.add(slider);
    anim.roofSlideGroup = slider;
    registerPart("roof-canopy", "auto-roof", g, [0.35, 0.52, 0]);
  }

  // 3c. roof-nema14 (NEMA14 stepper motor + cooling fins + helical coupler)
  {
    const g = new THREE.Group();
    g.position.set(-2.28, 2.04, 1.07);
    // Mounting L-bracket
    addBox(g, 0.03, 0.24, 0.22, M.aluminum, [0.16, 0, 0]);
    // Anodized end-caps + black laminated stator stack
    addBox(g, 0.05, 0.21, 0.21, M.darkMetal, [0.06, 0, 0]);
    addBox(g, 0.16, 0.195, 0.195, M.enclosureDark, [-0.04, 0, 0]);
    addBox(g, 0.05, 0.21, 0.21, M.darkMetal, [-0.14, 0, 0]);
    // Cooling ribs along stator
    for (let i = -3; i <= 3; i++) {
      addBox(g, 0.14, 0.215, 0.008, M.aluminum, [-0.04, 0, i * 0.026]);
    }
    // 4-pin JST rear connector
    addBox(g, 0.05, 0.06, 0.09, M.enclosureCream, [-0.17, -0.08, 0]);
    // Spinning shaft & flexible aluminum helical coupler
    const shaft = new THREE.Group();
    shaft.position.set(0.14, 0, 0);
    addCyl(shaft, 0.020, 0.020, 0.14, 12, M.steel, [0.04, 0, 0], [0, 0, Math.PI / 2]);
    addCyl(shaft, 0.045, 0.045, 0.11, 16, M.aluminum, [0.08, 0, 0], [0, 0, Math.PI / 2]);
    addBox(shaft, 0.02, 0.094, 0.015, M.ledEmerald, [0.08, 0, 0]);
    g.add(shaft);
    anim.nemaShaft = shaft;
    registerPart("roof-nema14", "auto-roof", g, [-0.46, 0.16, 0.16]);
  }

  // 3d. roof-esp32-a4988 (hollow driver box on rear-left pillar with ESP32 + purple A4988 + heatsink!)
  {
    const g = new THREE.Group();
    g.position.set(-2.14, 1.56, -1.24);
    g.add(makeHollowBox(0.56, 0.40, 0.22, 0.026, M.enclosureGray, { openFront: true }));
    addBox(g, 0.52, 0.36, 0.018, M.smokyLid, [0, 0, 0.112], [0, 0, 0], { noRaycast: true });
    // Back carrier PCB
    addBox(g, 0.46, 0.30, 0.016, M.pcbGreen, [0, 0, -0.05]);
    // ESP32 DevKit inside left
    addBox(g, 0.18, 0.24, 0.014, M.pcbDark, [-0.11, 0, -0.02]);
    addBox(g, 0.11, 0.10, 0.024, M.rfShield, [-0.11, 0.04, 0]);
    // Signature PURPLE A4988 stepper driver breakout with finned heatsink!
    addBox(g, 0.15, 0.19, 0.014, M.pcbPurple, [0.12, 0.02, -0.02]);
    addBox(g, 0.075, 0.075, 0.05, M.aluminum, [0.12, 0.04, 0.018]);
    for (let f = -2; f <= 2; f++) {
      addBox(g, 0.075, 0.008, 0.055, M.steel, [0.12, 0.04 + f * 0.015, 0.025]);
    }
    // 100uF electrolytic decoupling cap + tiny trimpot
    addCyl(g, 0.032, 0.032, 0.09, 14, M.enclosureDark, [0.18, -0.09, 0.01], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.016, 0.016, 0.022, 12, M.brass, [0.08, -0.04, 0.0], [Math.PI / 2, 0, 0]);
    // Status LED
    addBox(g, 0.02, 0.02, 0.015, M.ledLime, [-0.04, -0.09, 0]);
    // Stepper harness up to NEMA14
    addCable(g, [[0.14, 0.20, 0], [0.12, 0.44, 0.4], [-0.18, 0.48, 1.85], [-0.18, 0.48, 2.30]], 0.012, M.rubberBlack);
    registerPart("roof-esp32-a4988", "auto-roof", g, [-0.46, 0.08, -0.28]);
  }

  // 3e. roof-limit-open (GPIO D33 micro limit switch on LEFT open stop)
  {
    const g = new THREE.Group();
    g.position.set(-1.90, 2.13, 1.24);
    addBox(g, 0.14, 0.08, 0.07, M.enclosureDark, [0, 0, 0]);
    // Metal roller lever arm
    addBox(g, 0.16, 0.012, 0.025, M.steel, [0.05, 0.055, 0], [0, 0, 0.24]);
    addCyl(g, 0.018, 0.018, 0.028, 12, M.brass, [0.12, 0.075, 0], [Math.PI / 2, 0, 0]);
    // D33 status LED (emerald when OPEN)
    const ledMat = M.ledEmerald.clone();
    anim.limitOpenLed = ledMat;
    addMesh(g, new THREE.SphereGeometry(0.022, 10, 10), ledMat, [0, 0.01, 0.045]);
    registerPart("roof-limit-open", "auto-roof", g, [-0.22, 0.22, 0.28]);
  }

  // 3f. roof-limit-close (GPIO D32 micro limit switch on RIGHT close stop)
  {
    const g = new THREE.Group();
    g.position.set(2.04, 2.13, 1.24);
    addBox(g, 0.14, 0.08, 0.07, M.enclosureDark, [0, 0, 0]);
    addBox(g, 0.16, 0.012, 0.025, M.steel, [-0.05, 0.055, 0], [0, 0, -0.24]);
    addCyl(g, 0.018, 0.018, 0.028, 12, M.brass, [-0.12, 0.075, 0], [Math.PI / 2, 0, 0]);
    // D32 status LED (amber when CLOSED)
    const ledMat = M.ledAmber.clone();
    anim.limitCloseLed = ledMat;
    addMesh(g, new THREE.SphereGeometry(0.022, 10, 10), ledMat, [0, 0.01, 0.045]);
    registerPart("roof-limit-close", "auto-roof", g, [0.24, 0.22, 0.28]);
  }

  // =========================================================================
  // 4. SUBSYSTEM: mist-system
  //    Right utility shelf tank + internal pump + riser tube + overhead brass nozzle rail
  //    + NodeMCU ESP8266 box + ULN2803A Darlington driver array
  // =========================================================================

  // 4a. mist-tank-pump (translucent emerald tank, animated water, internal pump, tubing)
  {
    const g = new THREE.Group();
    g.position.set(2.52, 0.17, -0.35);
    // Hollow translucent reservoir shell (open top rim + hollow walls!)
    addCyl(g, 0.31, 0.31, 0.03, 24, M.darkMetal, [0, 0.015, 0]);
    const tankWall = new THREE.Mesh(
      new THREE.CylinderGeometry(0.30, 0.30, 0.84, 28, 1, true),
      M.tankGlass
    );
    tankWall.position.y = 0.44;
    tankWall.castShadow = false;
    tankWall.userData.noRaycast = true;
    g.add(tankWall);
    // Graduated liter markings cylinder
    const scaleMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.304, 0.304, 0.72, 24, 1, true, -0.8, 1.6),
      M.tankScale
    );
    scaleMesh.position.y = 0.42;
    scaleMesh.userData.noRaycast = true;
    g.add(scaleMesh);
    // Top rim flange + fill cap
    addMesh(g, new THREE.TorusGeometry(0.30, 0.022, 10, 28), M.darkMetal, [0, 0.86, 0], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.12, 0.13, 0.07, 18, M.enclosureDark, [0.10, 0.88, 0.08]);

    // Animated internal water volume inside tank!
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.282, 0.282, 0.58, 24), M.water);
    water.position.y = 0.31;
    water.castShadow = false;
    g.add(water);
    anim.waterVolume = water;

    // Submerged 12V diaphragm/submersible pump cylinder inside tank bottom!
    const pump = new THREE.Group();
    pump.position.set(-0.04, 0.16, -0.02);
    addCyl(pump, 0.105, 0.115, 0.22, 18, M.darkMetal, [0, 0, 0]);
    addCyl(pump, 0.085, 0.095, 0.06, 16, M.brass, [0, 0.13, 0]);
    addBox(pump, 0.06, 0.04, 0.06, M.rubberBlack, [0.06, -0.08, 0]);
    addCyl(pump, 0.022, 0.022, 0.10, 10, M.brass, [0, 0.20, 0]);
    g.add(pump);
    anim.pumpGroup = pump;

    // Silicone riser tube rising from pump -> overhead nozzle rail
    addCable(
      g,
      [
        [-0.04, 0.40, -0.02],
        [-0.04, 0.96, -0.02],
        [-0.20, 1.56, -0.10],
        [-0.58, 1.68, -0.17],
      ],
      0.018,
      M.siliconeTube
    );
    registerPart("mist-tank-pump", "mist-system", g, [0.38, -0.10, -0.12]);
  }

  // 4b. mist-nozzle-rail (stainless boom pipe + 5 brass mist nozzles + animated spray plumes!)
  {
    const g = new THREE.Group();
    // Main misting header pipe running beneath rear-mid canopy
    addCyl(g, 0.022, 0.022, 3.85, 12, M.steel, [0, 1.84, -0.52], [0, 0, Math.PI / 2]);
    // Mounting clamps attaching pipe to rafters
    for (const cx of [-1.65, 0, 1.65]) {
      addBox(g, 0.05, 0.14, 0.05, M.darkMetal, [cx, 1.92, -0.52]);
    }
    const nozzleXs = [-1.50, -0.75, 0.0, 0.75, 1.50];
    const sprayPositions = [];
    for (const nx of nozzleXs) {
      addBox(g, 0.06, 0.05, 0.05, M.brass, [nx, 1.84, -0.52]);
      addCyl(g, 0.024, 0.016, 0.075, 12, M.brass, [nx, 1.79, -0.49], [0.45, 0, 0]);
      addCyl(g, 0.010, 0.008, 0.025, 10, M.steel, [nx, 1.75, -0.47], [0.45, 0, 0]);
      sprayPositions.push({ x: nx, y: 1.74, z: -0.46 });
    }
    // Animated mist spray particle system (180 soft droplets spraying downward in 5 cones)
    const count = 180;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const origin = sprayPositions[i % sprayPositions.length];
      const life = rng();
      const spread = 0.06 + life * 0.42;
      const ang = rng() * Math.PI * 2;
      anim.mistData.push({
        ox: origin.x,
        oy: origin.y,
        oz: origin.z,
        dx: Math.cos(ang) * spread,
        dz: 0.25 + Math.sin(ang) * spread,
        life,
        speed: 0.55 + rng() * 0.55,
      });
      pos[i * 3] = origin.x;
      pos[i * 3 + 1] = origin.y - life * 0.9;
      pos[i * 3 + 2] = origin.z + life * 0.45;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mMat = new THREE.PointsMaterial({
      color: 0xdffef6,
      size: 0.075,
      transparent: true,
      opacity: 0.0,
      clippingPlanes,
      depthWrite: false,
    });
    const mistPts = new THREE.Points(mGeo, mMat);
    mistPts.userData.noRaycast = true;
    mistPts.visible = false;
    g.add(mistPts);
    anim.mistParticles = mistPts;

    registerPart("mist-nozzle-rail", "mist-system", g, [0, 0.36, -0.18]);
  }

  // 4c. mist-nodemcu (hollow electronics box beside tank holding NodeMCU ESP8266)
  {
    const g = new THREE.Group();
    g.position.set(2.52, 1.32, -0.78);
    g.add(makeHollowBox(0.46, 0.34, 0.22, 0.024, M.enclosureGray, { openFront: true }));
    addBox(g, 0.42, 0.30, 0.016, M.smokyLid, [0, 0, 0.112], [0, 0, 0], { noRaycast: true });
    // NodeMCU ESP8266 PCB inside
    addBox(g, 0.32, 0.18, 0.014, M.pcbDark, [0, 0.01, -0.02]);
    addBox(g, 0.11, 0.10, 0.024, M.rfShield, [-0.07, 0.01, 0.002]);
    addBox(g, 0.04, 0.05, 0.022, M.steel, [0.14, 0.01, 0.002]);
    createPinRow(g, 10, 0.026, M.brass, M.chipBlack, [0, 0.08, -0.01], [Math.PI / 2, 0, 0]);
    createPinRow(g, 10, 0.026, M.brass, M.chipBlack, [0, -0.06, -0.01], [Math.PI / 2, 0, 0]);
    addBox(g, 0.016, 0.016, 0.014, M.ledCyan, [0.06, 0.04, 0.002]);
    registerPart("mist-nodemcu", "mist-system", g, [0.36, 0.22, -0.30]);
  }

  // 4d. mist-uln2803 (ULN2803A Darlington driver array PCB + status LEDs)
  {
    const g = new THREE.Group();
    g.position.set(2.52, 1.32, -0.44);
    addBox(g, 0.32, 0.22, 0.018, M.pcbGreen, [0, 0, 0]);
    // 18-pin DIP ULN2803A IC package
    addBox(g, 0.16, 0.062, 0.028, M.chipBlack, [-0.02, 0.01, 0.022]);
    // IC legs both sides
    for (let i = 0; i < 9; i++) {
      const lx = -0.092 + i * 0.018;
      addBox(g, 0.006, 0.016, 0.022, M.steel, [lx, 0.048, 0.012]);
      addBox(g, 0.006, 0.016, 0.022, M.steel, [lx, -0.028, 0.012]);
    }
    // Flyback indicator LED bank (glows emerald when mist is ON)
    for (let i = 0; i < 4; i++) {
      const lMat = M.ledEmerald.clone();
      anim.ulnLedMats.push(lMat);
      addMesh(g, new THREE.SphereGeometry(0.012, 8, 8), lMat, [0.09 + i * 0.012, -0.055 + i * 0.032, 0.018]);
    }
    // Screw terminals for 12V pump
    addBox(g, 0.06, 0.12, 0.045, M.pcbBlue, [-0.12, -0.01, 0.024]);
    addCable(g, [[-0.12, -0.07, 0.02], [-0.10, -0.35, 0.06], [-0.04, -0.60, 0.08]], 0.011, M.ledRed);
    registerPart("mist-uln2803", "mist-system", g, [0.46, 0.08, 0.08]);
  }

  // =========================================================================
  // 5. SUBSYSTEM: npk-ec-probe (HERO Optical Analysis Station at X=0.38, Z=0.62)
  //    Hollow white PTFE optical chamber, 3-wave LEDs (470/625/890nm) + cones,
  //    BPW34 photodiode + MCP6002 TIA, centerpiece 7×9cm 2-layer PCB,
  //    ESP32-C3, ADS1115 blue ADC, stainless EC + waterproof DS18B20 probes.
  // =========================================================================
  const npkX = 0.34;
  const npkZ = 0.62;

  // 5a. npk-ptfe-chamber (hollow matte-white PTFE optical block sitting on soil!)
  {
    const g = new THREE.Group();
    g.position.set(npkX, 0.99, npkZ);
    // Stainless mounting feet pinning chamber onto topsoil
    addBox(g, 0.56, 0.025, 0.44, M.aluminum, [0, -0.145, 0]);
    for (const [fx, fz] of [[-0.24, 0.18], [0.24, 0.18], [-0.24, -0.18], [0.24, -0.18]]) {
      addCyl(g, 0.012, 0.012, 0.24, 8, M.steel, [fx, -0.24, fz]);
    }
    // Hollow thick-walled PTFE white chamber (open bottom optical window + cutaway-visible cavity!)
    const ptfeBody = makeHollowBox(0.46, 0.28, 0.36, 0.048, M.ptfeWhite, { openFront: false });
    g.add(ptfeBody);
    // Internal matte reflective white cavity liner & optical baffle wall
    addBox(g, 0.35, 0.17, 0.022, M.ptfeInner, [0, -0.02, -0.01]);
    // Recessed soil optical sapphire sampling window on bottom face
    addCyl(g, 0.085, 0.085, 0.036, 20, M.glassClear, [0, -0.135, 0.02], [0, 0, 0], { noRaycast: true });
    addMesh(g, new THREE.TorusGeometry(0.088, 0.012, 8, 20), M.brass, [0, -0.125, 0.02], [Math.PI / 2, 0, 0]);
    // Sample soil extract puck visible beneath sapphire window
    addCyl(g, 0.082, 0.082, 0.028, 18, M.soilTop, [0, -0.165, 0.02]);
    // 4 vertical brass standoffs supporting the 7×9 PCB above
    for (const [sx, sz] of [[-0.20, -0.12], [0.20, -0.12], [-0.20, 0.12], [0.20, 0.12]]) {
      addCyl(g, 0.011, 0.011, 0.18, 6, M.brass, [sx, 0.22, sz]);
    }
    registerPart("npk-ptfe-chamber", "npk-ec-probe", g, [0, -0.18, 0.16]);
  }

  // 5b. npk-leds-3wave (470nm Blue N, 625nm Red-Orange P, 890nm Deep IR-Crimson K + cones!)
  {
    const g = new THREE.Group();
    g.position.set(npkX - 0.11, 1.03, npkZ + 0.02);
    // Emitter carrier strip mounted angled inside left wall of PTFE chamber
    addBox(g, 0.03, 0.09, 0.22, M.pcbDark, [-0.04, 0.02, 0], [0, 0, 0.35]);
    const specs = [
      { z: -0.068, mat: M.npk470Mat, beamCol: 0x3b82f6, name: "led-470nm" },
      { z: 0.0, mat: M.npk625Mat, beamCol: 0xf97316, name: "led-625nm" },
      { z: 0.068, mat: M.npk890Mat, beamCol: 0xdc2626, name: "led-890nm" },
    ];
    for (const sp of specs) {
      const lMat = sp.mat.clone();
      const ledHead = addCyl(g, 0.020, 0.022, 0.048, 12, lMat, [0, 0.01, sp.z], [0, 0, -0.95]);
      ledHead.name = sp.name;
      // Glowing light cone shooting down-right toward soil optical window!
      const bMat = new THREE.MeshBasicMaterial({
        color: sp.beamCol,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        clippingPlanes,
      });
      const cone = addMesh(
        g,
        new THREE.ConeGeometry(0.065, 0.22, 16, 1, true),
        bMat,
        [0.085, -0.055, sp.z * 0.5],
        [0, 0, 2.25],
        { castShadow: false, receiveShadow: false, noRaycast: true }
      );
      anim.npkLeds.push(lMat);
      anim.npkBeams.push(bMat);
      cone.userData.noRaycast = true;
    }
    registerPart("npk-leds-3wave", "npk-ec-probe", g, [-0.26, 0.04, 0.26]);
  }

  // 5c. npk-bpw34-mcp6002 (opposing BPW34 silicon photodiode + MCP6002 SOIC-8 TIA op-amp)
  {
    const g = new THREE.Group();
    g.position.set(npkX + 0.11, 1.03, npkZ + 0.02);
    // Small green carrier daughterboard angled toward sapphire window
    addBox(g, 0.025, 0.10, 0.18, M.pcbGreen, [0.02, 0.01, 0], [0, 0, -0.35]);
    // Iconic clear flat square BPW34 photodiode package with silver silicon die!
    addBox(g, 0.020, 0.056, 0.062, M.glassClear, [0, 0.01, -0.02], [0, 0, -0.35]);
    addBox(g, 0.008, 0.036, 0.038, M.steel, [0.004, 0.01, -0.02], [0, 0, -0.35]);
    // MCP6002 SOIC-8 dual op-amp transimpedance amplifier + feedback RC network
    addBox(g, 0.018, 0.036, 0.042, M.chipBlack, [0.038, 0.02, 0.045], [0, 0, -0.35]);
    addBox(g, 0.014, 0.016, 0.028, M.fpcOrange, [0.038, -0.018, 0.045], [0, 0, -0.35]);
    // Shielded signal cable up to ADS1115 on 7x9 PCB
    addCable(g, [[0.04, 0.06, 0.04], [0.06, 0.18, 0.08], [0.05, 0.30, 0.14]], 0.009, M.ledCyan);
    registerPart("npk-bpw34-mcp6002", "npk-ec-probe", g, [0.28, 0.06, 0.24]);
  }

  // 5d. npk-pcb-7x9 (centerpiece 7x9cm 2-layer green PCB with front & back copper textures!)
  const pcbGroupPos = new THREE.Vector3(npkX, 1.38, npkZ + 0.04);
  const pcbTiltX = -0.58; // Tilted toward viewer so silkscreen & modules read brilliantly!
  {
    const g = new THREE.Group();
    g.position.copy(pcbGroupPos);
    g.rotation.set(pcbTiltX, 0, 0);
    // FR4 core substrate (9 x 7 proportional = 0.72 x 0.54 scene units)
    addBox(g, 0.72, 0.54, 0.018, M.pcbGreen, [0, 0, 0]);
    // Procedural front & back silkscreen / copper planes
    addMesh(g, new THREE.PlaneGeometry(0.716, 0.536), M.npkPcbFront, [0, 0, 0.010]);
    addMesh(g, new THREE.PlaneGeometry(0.716, 0.536), M.npkPcbBack, [0, 0, -0.010], [0, Math.PI, 0]);
    // 4 corner brass standoffs nuts
    for (const [cx, cy] of [[-0.32, 0.23], [0.32, 0.23], [-0.32, -0.23], [0.32, -0.23]]) {
      addCyl(g, 0.016, 0.016, 0.03, 6, M.brass, [cx, cy, 0.006], [Math.PI / 2, 0, 0]);
    }
    // Resistor/capacitor banks + screw terminal block + electrolytic cap
    for (let i = 0; i < 6; i++) {
      addBox(g, 0.014, 0.028, 0.014, i % 2 === 0 ? M.pcbBlue : M.fpcOrange, [-0.05 + i * 0.032, -0.10, 0.016]);
    }
    addCyl(g, 0.028, 0.028, 0.075, 14, M.enclosureDark, [-0.05, 0.14, 0.044], [Math.PI / 2, 0, 0]);
    addBox(g, 0.18, 0.065, 0.055, M.pcbBlue, [0.16, -0.17, 0.036]);
    for (let i = 0; i < 4; i++) {
      addCyl(g, 0.012, 0.012, 0.022, 8, M.brass, [0.10 + i * 0.04, -0.17, 0.062], [Math.PI / 2, 0, 0]);
    }
    registerPart("npk-pcb-7x9", "npk-ec-probe", g, [0, 0.22, 0.18]);
  }

  // 5e. npk-esp32c3 (socketed ESP32-C3 SuperMini/WROOM on left headers of 7x9 PCB)
  {
    const g = new THREE.Group();
    g.position.copy(pcbGroupPos);
    g.rotation.set(pcbTiltX, 0, 0);
    const local = new THREE.Group();
    local.position.set(-0.21, 0.02, 0.046);
    addBox(local, 0.15, 0.23, 0.014, M.pcbDark, [0, 0, 0]);
    addBox(local, 0.095, 0.095, 0.022, M.rfShield, [0, 0.03, 0.018]);
    // Ceramic 2.4GHz antenna tip
    addBox(local, 0.055, 0.028, 0.016, M.enclosureCream, [0, 0.095, 0.015]);
    // USB-C port at bottom
    addBox(local, 0.052, 0.042, 0.024, M.steel, [0, -0.105, 0.016]);
    createPinRow(local, 8, 0.022, M.brass, M.chipBlack, [-0.062, 0, -0.022], [Math.PI / 2, 0, Math.PI / 2]);
    createPinRow(local, 8, 0.022, M.brass, M.chipBlack, [0.062, 0, -0.022], [Math.PI / 2, 0, Math.PI / 2]);
    addBox(local, 0.016, 0.016, 0.012, M.ledCyan, [0.03, -0.05, 0.014]);
    g.add(local);
    registerPart("npk-esp32c3", "npk-ec-probe", g, [-0.28, 0.42, 0.36]);
  }

  // 5f. npk-ads1115 (royal blue 16-bit I2C ADC breakout on right headers of 7x9 PCB)
  {
    const g = new THREE.Group();
    g.position.copy(pcbGroupPos);
    g.rotation.set(pcbTiltX, 0, 0);
    const local = new THREE.Group();
    local.position.set(0.16, 0.08, 0.046);
    addBox(local, 0.17, 0.145, 0.014, M.pcbBlue, [0, 0, 0]);
    // TSSOP-10 ADS1115 IC
    addBox(local, 0.038, 0.046, 0.014, M.chipBlack, [0, 0, 0.014]);
    // Pull-up resistors + decoupling cap
    addBox(local, 0.022, 0.012, 0.012, M.fpcOrange, [-0.042, 0.025, 0.012]);
    addBox(local, 0.022, 0.012, 0.012, M.fpcOrange, [0.042, -0.025, 0.012]);
    createPinRow(local, 7, 0.020, M.brass, M.chipBlack, [0, -0.058, -0.020], [Math.PI / 2, 0, 0]);
    createPinRow(local, 5, 0.020, M.brass, M.chipBlack, [0, 0.058, -0.020], [Math.PI / 2, 0, 0]);
    g.add(local);
    registerPart("npk-ads1115", "npk-ec-probe", g, [0.28, 0.44, 0.34]);
  }

  // 5g. npk-ec-ds18b20 (dual stainless EC conductivity prongs + DS18B20 waterproof steel probe)
  {
    const g = new THREE.Group();
    g.position.set(0.96, 0.86, 0.78);
    // Waterproof potting collar resting on soil
    addBox(g, 0.22, 0.09, 0.12, M.enclosureDark, [0, 0.06, 0]);
    // Brass strain relief glands
    addCyl(g, 0.018, 0.020, 0.05, 10, M.brass, [-0.05, 0.12, 0]);
    addCyl(g, 0.018, 0.020, 0.05, 10, M.brass, [0.05, 0.12, 0]);
    // Dual stainless EC prongs plunging down through soil-bed-top into roots!
    addCyl(g, 0.012, 0.008, 0.50, 12, M.steel, [-0.065, -0.22, 0]);
    addCyl(g, 0.012, 0.008, 0.50, 12, M.steel, [-0.005, -0.22, 0]);
    // Waterproof stainless DS18B20 temperature probe cylinder alongside EC prongs
    addCyl(g, 0.022, 0.022, 0.38, 14, M.rfShield, [0.065, -0.16, 0]);
    addCyl(g, 0.018, 0.018, 0.05, 12, M.rubberBlack, [0.065, 0.03, 0]);
    // Connecting cables -> NPK 7x9 PCB terminal block
    addCable(g, [[-0.05, 0.14, 0], [-0.14, 0.34, -0.02], [-0.40, 0.36, -0.06]], 0.009, M.rubberBlack);
    addCable(g, [[0.05, 0.14, 0], [0.0, 0.30, -0.04], [-0.36, 0.34, -0.08]], 0.009, M.ledAmber);
    registerPart("npk-ec-ds18b20", "npk-ec-probe", g, [0.42, 0.18, 0.18]);
  }

  // =========================================================================
  // 6. SUBSYSTEM: ai-camera
  //    Angled mast + hollow weatherproof hood aiming at hero pest leaf (0.72, 1.15, 0.16)
  // =========================================================================
  const camHeadPos = new THREE.Vector3(1.56, 1.72, 0.88);
  const camTarget = anim.pestLeafPos;

  // 6a. cam-mast-housing (mast, swivel joint, hollow angled housing, sun visor & AI scan cone!)
  {
    const g = new THREE.Group();
    // Base clamp plate on front-right rim
    addBox(g, 0.16, 0.04, 0.16, M.darkMetal, [1.56, 0.98, 1.18]);
    // Vertical anodized mast rising up
    addCyl(g, 0.032, 0.036, 0.78, 14, M.aluminum, [1.56, 1.36, 1.18]);
    // Boom arm extending forward-inward
    addCable(g, [[1.56, 1.72, 1.18], [1.56, 1.76, 1.04], [camHeadPos.x, camHeadPos.y, camHeadPos.z]], 0.026, M.darkMetal);
    addMesh(g, new THREE.SphereGeometry(0.052, 14, 14), M.brass, [camHeadPos.x, camHeadPos.y, camHeadPos.z]);

    // Hollow camera enclosure oriented accurately toward hero pest leaf
    const head = new THREE.Group();
    head.position.copy(camHeadPos);
    head.lookAt(camTarget);
    const hood = makeHollowBox(0.28, 0.24, 0.34, 0.026, M.enclosureCream, { openFront: true });
    head.add(hood);
    // Sun visor brow extending forward on top
    addBox(head, 0.30, 0.024, 0.14, M.darkMetal, [0, 0.115, 0.21], [0.15, 0, 0]);
    // Side cooling louvers
    for (let i = -1; i <= 1; i++) {
      addBox(head, 0.014, 0.022, 0.16, M.darkMetal, [0.142, i * 0.045, -0.02]);
      addBox(head, 0.014, 0.022, 0.16, M.darkMetal, [-0.142, i * 0.045, -0.02]);
    }
    // Front clear sapphire window pane
    addBox(head, 0.24, 0.20, 0.014, M.glassClear, [0, 0, 0.168], [0, 0, 0], { noRaycast: true });
    // Rear weatherproof cable gland
    addCyl(head, 0.028, 0.032, 0.06, 10, M.rubberBlack, [0, -0.04, -0.19], [Math.PI / 2, 0, 0]);
    g.add(head);

    // AI detection scanning frustum cone + bounding reticle over hero pest leaf
    const dist = camHeadPos.distanceTo(camTarget);
    const scanGrp = new THREE.Group();
    scanGrp.position.copy(camHeadPos);
    scanGrp.lookAt(camTarget);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      clippingPlanes,
    });
    const frustum = new THREE.Mesh(new THREE.ConeGeometry(0.28, dist, 4, 1, true), coneMat);
    frustum.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
    frustum.position.set(0, 0, dist / 2 + 0.14);
    frustum.userData.noRaycast = true;
    scanGrp.add(frustum);
    scanGrp.userData.coneMat = coneMat;

    // Bounding reticle ring hovering right around the pest leaf!
    const retMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      clippingPlanes,
    });
    const retGeo = new THREE.RingGeometry(0.18, 0.205, 4);
    const ret = new THREE.Mesh(retGeo, retMat);
    ret.position.set(0, 0, dist);
    ret.rotation.z = Math.PI / 4;
    ret.userData.noRaycast = true;
    scanGrp.add(ret);
    anim.aiScanGroup = scanGrp;
    anim.aiReticle = ret;
    g.add(scanGrp);

    registerPart("cam-mast-housing", "ai-camera", g, [-0.14, 0.06, -0.10]);
  }

  // 6b. cam-esp32s3-ov5640 (board + heatsink + orange FPC ribbon + brass OV5640 lens stack!)
  {
    const g = new THREE.Group();
    g.position.copy(camHeadPos);
    g.lookAt(camTarget);
    // ESP32-S3-CAM carrier board nestled inside hollow hood
    addBox(g, 0.19, 0.16, 0.016, M.pcbDark, [0, 0, -0.05]);
    addBox(g, 0.10, 0.10, 0.022, M.rfShield, [0, 0.01, -0.025]);
    // Dark anodized finned heatsink mounted on rear face
    addBox(g, 0.13, 0.11, 0.045, M.darkMetal, [0, 0, -0.095]);
    for (let i = -2; i <= 2; i++) {
      addBox(g, 0.012, 0.11, 0.052, M.steel, [i * 0.026, 0, -0.10]);
    }
    // Flat orange-copper FPC ribbon cable looping to lens
    addCable(g, [[0, 0.05, -0.03], [0, 0.07, 0.04], [0, 0.02, 0.08]], 0.010, M.fpcOrange);
    // OV5640 5MP brass-rimmed multi-element lens barrel stack!
    addBox(g, 0.08, 0.08, 0.04, M.enclosureDark, [0, 0, 0.065]);
    addCyl(g, 0.044, 0.048, 0.065, 20, M.brass, [0, 0, 0.11], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.032, 0.032, 0.03, 20, M.enclosureDark, [0, 0, 0.14], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.022, 0.022, 0.016, 20, M.ledCyan, [0, 0, 0.152], [Math.PI / 2, 0, 0]);
    // Tiny warm-white flash LED
    addMesh(g, new THREE.SphereGeometry(0.014, 10, 10), M.flowerYellow, [0.065, 0.055, 0.09]);
    registerPart("cam-esp32s3-ov5640", "ai-camera", g, [0.22, 0.18, 0.34]);
  }

  // =========================================================================
  // 7. SUBSYSTEM: ai-voice ("Hey Coconut" smart-speaker kiosk front-right)
  //    Standing at X=2.52, Y=0, Z=0.88 angled toward front hero camera!
  // =========================================================================
  const voicePos = new THREE.Vector3(2.52, 0.0, 0.88);
  const voiceYaw = -0.44;

  // 7a. voice-esp32s3-core (hollow chamfered kiosk shell + internal ESP32-S3 N16R8 + PSRAM + halo)
  {
    const g = new THREE.Group();
    g.position.copy(voicePos);
    g.rotation.y = voiceYaw;
    // Weighted brushed-aluminum pedestal base
    addCyl(g, 0.30, 0.33, 0.06, 24, M.darkMetal, [0, 0.03, 0]);
    // Glowing emerald status halo ring around pedestal
    const haloMat = M.ledEmerald.clone();
    anim.voiceHalo = haloMat;
    addMesh(g, new THREE.TorusGeometry(0.29, 0.014, 10, 32), haloMat, [0, 0.065, 0], [Math.PI / 2, 0, 0]);

    // Hollow main smart-speaker cabinet (thick walls reveal speaker + ESP32-S3 when sliced!)
    const body = makeHollowBox(0.56, 0.88, 0.42, 0.036, M.enclosureDark, { openFront: true });
    body.position.set(0, 0.50, 0);
    g.add(body);
    // Chamfered emerald accent trim bezel around front face
    addBox(g, 0.58, 0.025, 0.44, M.aluminum, [0, 0.94, 0]);
    addBox(g, 0.025, 0.88, 0.025, M.ledEmerald, [-0.27, 0.50, 0.21]);
    addBox(g, 0.025, 0.88, 0.025, M.ledEmerald, [0.27, 0.50, 0.21]);
    // Internal horizontal acoustic baffle separating TFT bay from speaker cavity
    addBox(g, 0.48, 0.028, 0.34, M.enclosureGray, [0, 0.52, -0.01]);
    // Rear USB-C power port
    addBox(g, 0.06, 0.035, 0.03, M.steel, [0, 0.16, -0.21]);

    // Internal ESP32-S3 N16R8 dual-core module with PSRAM chip inside rear cavity!
    addBox(g, 0.30, 0.24, 0.018, M.pcbDark, [0, 0.68, -0.09]);
    addBox(g, 0.12, 0.11, 0.024, M.rfShield, [-0.06, 0.70, -0.065]);
    // Dedicated PSRAM IC & audio codec chip
    addBox(g, 0.048, 0.048, 0.016, M.chipBlack, [0.06, 0.71, -0.07]);
    addBox(g, 0.042, 0.038, 0.016, M.chipBlack, [0.06, 0.64, -0.07]);
    createPinRow(g, 9, 0.024, M.brass, M.chipBlack, [-0.12, 0.68, -0.07], [Math.PI / 2, 0, Math.PI / 2]);
    registerPart("voice-esp32s3-core", "ai-voice", g, [0.08, 0.04, -0.14]);
  }

  // 7b. voice-st7789-tft (2.0" IPS TFT display showing "Hey Coconut" waveform & face!)
  {
    const g = new THREE.Group();
    g.position.copy(voicePos);
    g.rotation.y = voiceYaw;
    const screenBay = new THREE.Group();
    screenBay.position.set(0, 0.73, 0.205);
    addBox(screenBay, 0.49, 0.38, 0.036, M.enclosureGray, [0, 0, 0]);
    addBox(screenBay, 0.44, 0.33, 0.014, M.chipBlack, [0, 0, 0.018]);
    addMesh(screenBay, new THREE.PlaneGeometry(0.41, 0.305), M.voiceTftMat, [0, 0, 0.027]);
    // FPC flex cable behind TFT heading to ESP32-S3
    addBox(screenBay, 0.14, 0.012, 0.14, M.fpcOrange, [0, -0.08, -0.09]);
    g.add(screenBay);
    registerPart("voice-st7789-tft", "ai-voice", g, [0, 0.26, 0.36]);
  }

  // 7c. voice-i2s-audio (perforated grille + dual INMP441 MEMS mics + internal 4Ω speaker magnet/cone!)
  {
    const g = new THREE.Group();
    g.position.copy(voicePos);
    g.rotation.y = voiceYaw;
    // Lower front perforated speaker grille (semi-cutaway visibility via thin frame)
    addMesh(g, new THREE.PlaneGeometry(0.48, 0.39), M.speakerGrille, [0, 0.29, 0.208]);
    // Detailed internal 4Ω 3W speaker driver behind grille!
    addCyl(g, 0.15, 0.13, 0.075, 24, M.darkMetal, [0, 0.29, 0.09], [Math.PI / 2, 0, 0]);
    // Stamped cone surround & dust cap
    addCyl(g, 0.13, 0.055, 0.055, 24, M.rubberBlack, [0, 0.29, 0.13], [Math.PI / 2, 0, 0]);
    addMesh(g, new THREE.SphereGeometry(0.045, 16, 12), M.enclosureDark, [0, 0.29, 0.145]);
    // Copper voice coil ring & heavy ferrite magnet slug on rear
    addCyl(g, 0.058, 0.058, 0.05, 18, M.copper, [0, 0.29, 0.055], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.095, 0.095, 0.07, 20, M.chipBlack, [0, 0.29, -0.01], [Math.PI / 2, 0, 0]);

    // Dual INMP441 I2S MEMS microphones mounted on top bezel chamfer
    for (const mx of [-0.14, 0.14]) {
      addCyl(g, 0.030, 0.030, 0.018, 14, M.rfShield, [mx, 0.955, 0.09]);
      addCyl(g, 0.012, 0.012, 0.022, 10, M.chipBlack, [mx, 0.958, 0.09]);
    }

    // Animated outward acoustic ripple rings when voiceActive = true
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x34d399 : 0xa3e635,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        clippingPlanes,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.18, 32), rMat);
      ring.position.set(0, 0.42, 0.25);
      ring.userData.noRaycast = true;
      ring.visible = false;
      g.add(ring);
      anim.voiceRings.push({ mesh: ring, mat: rMat, phase: i * 0.33 });
    }
    registerPart("voice-i2s-audio", "ai-voice", g, [0.22, -0.10, 0.34]);
  }

  // =========================================================================
  // 8. RAIN SIMULATION VFX (global overlay tied to rootGroup, noRaycast)
  // =========================================================================
  {
    const rainCount = 260;
    const rPos = new Float32Array(rainCount * 6); // 2 vertices per streak line segment
    for (let i = 0; i < rainCount; i++) {
      const x = (rng() - 0.5) * 4.8;
      const y = 0.85 + rng() * 2.55;
      const z = (rng() - 0.5) * 2.9;
      anim.rainData.push({ x, y, z, speed: 3.4 + rng() * 1.4 });
      rPos[i * 6] = x;
      rPos[i * 6 + 1] = y;
      rPos[i * 6 + 2] = z;
      rPos[i * 6 + 3] = x;
      rPos[i * 6 + 4] = y - 0.19;
      rPos[i * 6 + 5] = z;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.72,
      clippingPlanes,
      depthWrite: false,
    });
    const rainLines = new THREE.LineSegments(rGeo, rMat);
    rainLines.visible = false;
    rainLines.userData.noRaycast = true;
    rootGroup.add(rainLines);
    anim.rainDrops = rainLines;
  }

  // Compute accurate initial model bounds
  rootGroup.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(rootGroup);

  // =========================================================================
  // 9. REAL-TIME SIMULATION UPDATE
  // =========================================================================
  function updateSimulation(dt = 0.016, elapsed = 0, simState = {}) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const rainOn = Boolean(simState.rain);
    const mistOn = Boolean(simState.mist);
    const npkOn = Boolean(simState.npkScan);
    const aiCamOn = Boolean(simState.aiCamScan);
    const voiceOn = Boolean(simState.voiceActive);

    // Smooth roof open target (boolean or 0..1 float)
    const roofTarget =
      typeof simState.roofOpen === "number"
        ? Math.max(0, Math.min(1, simState.roofOpen))
        : simState.roofOpen
        ? 1
        : 0;
    const prevRoof = anim.roofProgress;
    anim.roofProgress += (roofTarget - anim.roofProgress) * Math.min(1, safeDt * 3.8);
    if (Math.abs(roofTarget - anim.roofProgress) < 0.001) anim.roofProgress = roofTarget;

    // Slide right arched roof wing left under left wing (-1.92m travel)
    if (anim.roofSlideGroup) {
      anim.roofSlideGroup.position.x = -anim.roofProgress * 1.92;
    }
    // Spin lead-screw & NEMA14 shaft proportionally to roof motion
    const deltaRoof = anim.roofProgress - prevRoof;
    const spin = deltaRoof * 38;
    if (anim.leadScrew) anim.leadScrew.rotation.x += spin;
    if (anim.nemaShaft) anim.nemaShaft.rotation.x += spin;

    // Limit switch LEDs (D33 open / D32 close)
    if (anim.limitOpenLed) {
      const activeOpen = anim.roofProgress > 0.9;
      anim.limitOpenLed.emissiveIntensity = activeOpen ? 2.1 + Math.sin(elapsed * 8) * 0.4 : 0.12;
    }
    if (anim.limitCloseLed) {
      const activeClose = anim.roofProgress < 0.1;
      anim.limitCloseLed.emissiveIntensity = activeClose ? 2.1 + Math.sin(elapsed * 8) * 0.4 : 0.12;
    }

    // Rain drops & roof shelter collision (drops stop on canopy when closed!)
    if (anim.rainDrops) {
      anim.rainDrops.visible = rainOn;
      if (rainOn) {
        const attr = anim.rainDrops.geometry.attributes.position;
        const arr = attr.array;
        const openBoundaryX = 2.18 - anim.roofProgress * 1.92;
        for (let i = 0; i < anim.rainData.length; i++) {
          const d = anim.rainData[i];
          d.y -= d.speed * safeDt;
          const sheltered =
            d.z > -1.26 &&
            d.z < 1.26 &&
            d.x > -2.18 &&
            d.x < openBoundaryX;
          const floorY = sheltered ? 2.26 : 0.86;
          if (d.y < floorY) {
            d.y = 3.25 + (i % 7) * 0.08;
          }
          arr[i * 6] = d.x;
          arr[i * 6 + 1] = d.y;
          arr[i * 6 + 2] = d.z;
          arr[i * 6 + 3] = d.x;
          arr[i * 6 + 4] = d.y - 0.19;
          arr[i * 6 + 5] = d.z;
        }
        attr.needsUpdate = true;
      }
    }
    if (anim.rainGlowMat) {
      anim.rainGlowMat.opacity = rainOn ? 0.34 + 0.14 * Math.sin(elapsed * 6) : 0;
    }

    // Mist plumes, pump vibration, water level gentle ripple, ULN2803 LEDs
    if (anim.mistParticles) {
      anim.mistParticles.visible = mistOn;
      if (mistOn) {
        anim.mistParticles.material.opacity = 0.68;
        const attr = anim.mistParticles.geometry.attributes.position;
        const arr = attr.array;
        for (let i = 0; i < anim.mistData.length; i++) {
          const p = anim.mistData[i];
          p.life += p.speed * safeDt;
          if (p.life > 1) p.life -= 1;
          const t = p.life;
          arr[i * 3] = p.ox + p.dx * t * 1.4;
          arr[i * 3 + 1] = p.oy - t * 0.96;
          arr[i * 3 + 2] = p.oz + p.dz * t * 1.15;
        }
        attr.needsUpdate = true;
      }
    }
    if (anim.pumpGroup) {
      anim.pumpGroup.position.x = -0.04 + (mistOn ? Math.sin(elapsed * 55) * 0.005 : 0);
    }
    if (anim.waterVolume) {
      const ripple = 1 + Math.sin(elapsed * (mistOn ? 7 : 1.6)) * (mistOn ? 0.02 : 0.006);
      anim.waterVolume.scale.set(1, ripple, 1);
    }
    for (let i = 0; i < anim.ulnLedMats.length; i++) {
      const m = anim.ulnLedMats[i];
      m.emissiveIntensity = mistOn ? 1.6 + 0.7 * Math.sin(elapsed * 10 + i * 1.1) : 0.12;
    }

    // NPK 3-wavelength optical scan cycling (470nm -> 625nm -> 890nm)
    const activeBand = Math.floor(elapsed * 1.8) % 3;
    for (let i = 0; i < anim.npkLeds.length; i++) {
      const isLit = npkOn && i === activeBand;
      const idle = !npkOn ? 0.35 + 0.15 * Math.sin(elapsed * 1.5 + i) : 0.14;
      anim.npkLeds[i].emissiveIntensity = isLit ? 3.2 : idle;
      anim.npkBeams[i].opacity = isLit ? 0.42 + 0.16 * Math.sin(elapsed * 14) : npkOn ? 0.04 : 0.08;
    }

    // AI Camera scan frustum + yellow bounding reticle sweep over pest leaf
    if (anim.aiScanGroup && anim.aiReticle) {
      const coneMat = anim.aiScanGroup.userData.coneMat;
      coneMat.opacity = aiCamOn ? 0.16 + 0.06 * Math.sin(elapsed * 5.2) : 0;
      anim.aiReticle.material.opacity = aiCamOn ? 0.85 : 0;
      if (aiCamOn) {
        const s = 0.96 + 0.10 * Math.sin(elapsed * 6);
        anim.aiReticle.scale.set(s, s, 1);
        anim.aiReticle.rotation.z = Math.PI / 4 + Math.sin(elapsed * 2.4) * 0.14;
      }
    }

    // Voice halo & acoustic ripple rings
    if (anim.voiceHalo) {
      anim.voiceHalo.emissiveIntensity = voiceOn ? 1.8 + 0.8 * Math.sin(elapsed * 7) : 0.45;
    }
    for (const r of anim.voiceRings) {
      r.mesh.visible = voiceOn;
      if (voiceOn) {
        const ph = (elapsed * 1.3 + r.phase) % 1;
        const sc = 0.65 + ph * 2.2;
        r.mesh.scale.set(sc, sc, 1);
        r.mesh.position.z = 0.25 + ph * 0.42;
        r.mat.opacity = (1 - ph) * 0.62;
      }
    }

    // Subtle glowing soil moisture/nutrient float inside root layer
    if (anim.soilParticles) {
      const attr = anim.soilParticles.geometry.attributes.position;
      const arr = attr.array;
      for (let i = 0; i < anim.soilParticleBase.length; i++) {
        const b = anim.soilParticleBase[i];
        arr[i * 3 + 1] = b.y + Math.sin(elapsed * 1.2 + b.ph) * 0.018;
      }
      attr.needsUpdate = true;
    }

    // Gentle idle plant sway
    for (const p of anim.swayPlants) {
      const boost = mistOn || rainOn ? 1.9 : 1.0;
      p.group.rotation.z = Math.sin(elapsed * 1.35 + p.phase) * p.amp * boost;
      p.group.rotation.x = Math.cos(elapsed * 0.95 + p.phase) * p.amp * 0.6 * boost;
    }

    // Throttled live canvas texture updates for OLED & ST7789 "Hey Coconut" display
    anim.oledTimer += safeDt;
    if (anim.oledTimer > 0.25) {
      anim.oledTimer = 0;
      dynamicTextures.oledScreen.draw({
        elapsed,
        rain: rainOn,
        roofOpen: anim.roofProgress > 0.45,
        mist: mistOn,
      });
      dynamicTextures.oledScreen.texture.needsUpdate = true;
    }
    anim.voiceTimer += safeDt;
    if (anim.voiceTimer > (voiceOn ? 0.06 : 0.22)) {
      anim.voiceTimer = 0;
      dynamicTextures.voiceTft.draw({
        elapsed,
        voiceActive: voiceOn,
      });
      dynamicTextures.voiceTft.texture.needsUpdate = true;
    }
  }

  return {
    rootGroup,
    subsystemGroups,
    partMap,
    bounds,
    updateSimulation,
  };
}
