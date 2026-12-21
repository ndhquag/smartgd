/**
 * garden-models.js
 * Procedural CAD-grade 3D Smart Garden prototype matching the physical 2-tier
 * white ABS enclosure: left electronics bay under a warm brown wood-grain lid,
 * right/center open-top garden bay with front window & lower stepped tray,
 * twin horizontal chrome linear rods + GT2 belt + translucent PE plastic sliding sheet,
 * side power adapter, white rocker switch, cooling fan, clear bottle reservoir,
 * green perfboards + blue 7-segment Buck converter, and all 7 subsystems / 34 exact partIds.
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

/** Hollow box with real wall thickness so cross-sections expose internal parts. */
function makeHollowBox(w, h, d, t, mat, opts = {}) {
  const g = new THREE.Group();
  const { openFront = false, openTop = false, openBack = false, openBottom = false } = opts;
  addBox(g, t, h, d, mat, [-w / 2 + t / 2, 0, 0]);
  addBox(g, t, h, d, mat, [w / 2 - t / 2, 0, 0]);
  if (!openBottom) addBox(g, w - 2 * t, t, d, mat, [0, -h / 2 + t / 2, 0]);
  if (!openTop) addBox(g, w - 2 * t, t, d, mat, [0, h / 2 - t / 2, 0]);
  const innerH = h - (openTop ? t : 2 * t);
  const innerY = openTop ? t / 2 : 0;
  if (!openBack) addBox(g, w - 2 * t, innerH, t, mat, [0, innerY, -d / 2 + t / 2]);
  if (!openFront) addBox(g, w - 2 * t, innerH, t, mat, [0, innerY, d / 2 - t / 2]);
  return g;
}

function createLeafGeometry(length = 0.24, width = 0.13, arch = 0.045) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.65, length * 0.22, width * 0.58, length * 0.72, 0, length);
  shape.bezierCurveTo(-width * 0.58, length * 0.72, -width * 0.65, length * 0.22, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 8);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const u = Math.max(0, Math.min(1, -z / length));
    const v = Math.abs(x) / (width * 0.5);
    pos.setY(i, Math.sin(u * Math.PI) * arch - u * u * arch * 0.65 + v * 0.01);
  }
  geo.computeVertexNormals();
  return geo;
}

function createPinRow(parent, count, pitch, matMetal, matPlastic, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.set(rot[0], rot[1], rot[2]);
  addBox(g, count * pitch, 0.014, 0.014, matPlastic, [0, 0.007, 0]);
  const pinGeo = new THREE.BoxGeometry(0.004, 0.028, 0.004);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitch;
    addMesh(g, pinGeo, matMetal, [x, 0.014, 0]);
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
  "structure-soil": [0, -0.28, 0],
  "main-controller": [-0.88, 0.24, 0.62],
  "auto-roof": [0, 0.78, 0],
  "mist-system": [0.92, 0.22, -0.45],
  "npk-ec-probe": [0.22, 0.30, 0.85],
  "ai-camera": [0.78, 0.56, 0.45],
  "ai-voice": [0.95, 0.06, 0.65],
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

  // Shared prototype geometry constants (real 2-tier white ABS box)
  // Overall main chassis: X [-1.52..+1.36] (2.88 wide), Z [-0.90..+0.90] (1.80 deep), Y [0..1.06]
  //   Left electronics bay: X [-1.52..-0.48] (1.04 wide = ~36% of top), topped by brown wood-grain lid
  //   Right/center garden bay: X [-0.48..+1.36] (1.84 wide), open top with soil tray
  //   Lower front stepped tray protrudes forward to Z = +1.14
  const wallT = 0.055;
  const elecLeft = -1.52;
  const elecRight = -0.48;
  const elecCX = (elecLeft + elecRight) / 2; // -1.00
  const elecW = elecRight - elecLeft; // 1.04
  const bayLeft = -0.48;
  const bayRight = 1.36;
  const bayCX = (bayLeft + bayRight) / 2; // +0.44
  const bayW = bayRight - bayLeft; // 1.84
  const boxZ0 = -0.88;
  const boxZ1 = 0.88;
  const boxD = boxZ1 - boxZ0; // 1.76
  const topY = 1.02;

  const anim = {
    swayPlants: [],
    pestLeafPos: new THREE.Vector3(0.76, 0.86, 0.06),
    roofSlideGroup: null,
    nemaPulley: null,
    beltRollerRight: null,
    fanBlades: null,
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
  };

  // =========================================================================
  // 1. SUBSYSTEM: structure-soil
  //    Custom-cut white ABS 2-tier enclosure + stepped front tray + rear-right
  //    cooling fan bay + side white rocker switch & power adapter + 3-tier soil
  // =========================================================================

  // 1a. garden-frame
  {
    const g = new THREE.Group();

    // Rubberized base pads so prototype sits cleanly on Y=0
    for (const [fx, fz] of [[-1.38, -0.74], [1.22, -0.74], [-1.38, 0.74], [1.22, 0.98], [-0.42, 0.98]]) {
      addCyl(g, 0.055, 0.062, 0.035, 12, M.rubberBlack, [fx, 0.0175, fz]);
    }

    // --- Lower White Stepped Base Tray (Y: 0.035..0.16) ---
    // Full chassis floor plate
    addBox(g, 2.88, 0.045, boxD, M.absOffWhite, [-0.08, 0.058, 0]);
    // Forward stepped tray extension under front garden bay (Z: 0.88..1.14)
    addBox(g, 1.88, 0.045, 0.30, M.absWhite, [bayCX, 0.058, 1.00]);
    addBox(g, 1.88, 0.14, wallT * 0.85, M.absWhite, [bayCX, 0.115, 1.13]);
    addBox(g, wallT * 0.85, 0.14, 0.30, M.absWhite, [bayLeft - 0.01, 0.115, 1.00]);
    addBox(g, wallT * 0.85, 0.14, 0.30, M.absWhite, [bayRight + 0.01, 0.115, 1.00]);
    // Slight step-down white inner skirt behind cutout window
    addBox(g, bayW - 0.08, 0.03, 0.24, M.absOffWhite, [bayCX, 0.14, 0.96]);

    // --- Outer White ABS Chassis Walls (hollow interior!) ---
    // Back full wall
    addBox(g, 2.88, topY - 0.04, wallT, M.absWhite, [-0.08, 0.04 + (topY - 0.04) / 2, boxZ0 + wallT / 2]);
    // Left full outer wall (slightly stepped chamfer lip at top)
    addBox(g, wallT, topY - 0.04, boxD, M.absWhite, [elecLeft + wallT / 2, 0.04 + (topY - 0.04) / 2, 0]);
    addBox(g, 0.09, 0.045, boxD + 0.04, M.absOffWhite, [elecLeft + 0.025, topY + 0.01, 0]);
    // Right outer wall (stepped profile: slightly lower at rear-right for fan duct)
    addBox(g, wallT, topY - 0.04, boxD, M.absWhite, [bayRight - wallT / 2, 0.04 + (topY - 0.04) / 2, 0]);
    addBox(g, 0.09, 0.045, boxD + 0.04, M.absOffWhite, [bayRight - 0.025, topY + 0.01, 0]);

    // Interior divider wall between Left Electronics Bay and Right Garden Bay
    addBox(g, wallT, topY - 0.06, boxD - wallT * 2, M.absOffWhite, [elecRight, 0.06 + (topY - 0.06) / 2, 0]);

    // Front wall — LEFT solid panel (electronics bay front)
    addBox(g, elecW, topY - 0.04, wallT, M.absWhite, [elecCX, 0.04 + (topY - 0.04) / 2, boxZ1 - wallT / 2]);

    // Front wall — RIGHT garden bay with REAL rectangular cutout window!
    // Left pillar beside cutout
    addBox(g, 0.30, topY - 0.04, wallT, M.absWhite, [bayLeft + 0.15, 0.04 + (topY - 0.04) / 2, boxZ1 - wallT / 2]);
    // Right pillar beside cutout
    addBox(g, 0.30, topY - 0.04, wallT, M.absWhite, [bayRight - 0.15, 0.04 + (topY - 0.04) / 2, boxZ1 - wallT / 2]);
    // Upper lintel strip above cutout window (Y: 0.72..1.02)
    addBox(g, bayW - 0.60, 0.30, wallT, M.absWhite, [bayCX, 0.87, boxZ1 - wallT / 2]);
    // Lower sill strip below cutout window (Y: 0.04..0.24)
    addBox(g, bayW - 0.60, 0.20, wallT, M.absWhite, [bayCX, 0.14, boxZ1 - wallT / 2]);
    // Subtle dark rubber trim framing the front rectangular window opening
    const winW = bayW - 0.60; // 1.24
    addBox(g, winW, 0.022, wallT + 0.012, M.rubberBlack, [bayCX, 0.715, boxZ1 - wallT / 2]);
    addBox(g, winW, 0.022, wallT + 0.012, M.rubberBlack, [bayCX, 0.245, boxZ1 - wallT / 2]);
    addBox(g, 0.022, 0.49, wallT + 0.012, M.rubberBlack, [bayLeft + 0.30, 0.48, boxZ1 - wallT / 2]);
    addBox(g, 0.022, 0.49, wallT + 0.012, M.rubberBlack, [bayRight - 0.30, 0.48, boxZ1 - wallT / 2]);

    // Front subtle stepped edge bevel / lip along garden bay top rim
    addBox(g, bayW + 0.04, 0.042, 0.09, M.absOffWhite, [bayCX, topY + 0.01, boxZ1 - 0.02]);
    addBox(g, bayW + 0.04, 0.042, 0.09, M.absOffWhite, [bayCX, topY + 0.01, boxZ0 + 0.02]);

    // Waterproof inner tray shelf supporting soil strata inside garden bay (Y: 0.24)
    // Positioned so cutaway through the front rectangular window exposes lower plumbing & drainage!
    addBox(g, bayW - 0.12, 0.035, boxD - 0.12, M.enclosureDark, [bayCX, 0.24, 0]);
    // 4 short inner corner support columns under soil tray
    for (const [cx, cz] of [[bayLeft + 0.12, -0.72], [bayRight - 0.12, -0.72], [bayLeft + 0.12, 0.72], [bayRight - 0.12, 0.72]]) {
      addBox(g, 0.06, 0.20, 0.06, M.absOffWhite, [cx, 0.14, cz]);
    }

    // Small front-left nameplate plaque mounted neatly on lower white front wall
    addBox(g, 0.82, 0.20, 0.024, M.darkMetal, [elecCX, 0.32, boxZ1 + 0.012]);
    addMesh(g, new THREE.PlaneGeometry(0.76, 0.165), M.plaque, [elecCX, 0.32, boxZ1 + 0.026]);

    // --- Rear-Right Cooling Fan Extension Housing (black mini 80mm fan!) ---
    const fanBox = new THREE.Group();
    fanBox.position.set(bayRight + 0.12, 0.62, -0.52);
    fanBox.add(makeHollowBox(0.24, 0.42, 0.42, 0.028, M.absOffWhite, { openFront: false }));
    // Black square fan frame mounted cleanly on outer (+X) face
    addBox(fanBox, 0.045, 0.34, 0.34, M.enclosureDark, [0.125, 0, 0]);
    // Dark recessed circular air shroud backing
    addCyl(fanBox, 0.145, 0.145, 0.028, 22, M.chipBlack, [0.136, 0, 0], [0, 0, Math.PI / 2]);
    // Spinning 7-blade fan rotor visible cleanly in front of shroud
    const blades = new THREE.Group();
    blades.position.set(0.152, 0, 0);
    addCyl(blades, 0.052, 0.052, 0.036, 14, M.darkMetal, [0, 0, 0], [0, 0, Math.PI / 2]);
    for (let i = 0; i < 7; i++) {
      const pivot = new THREE.Group();
      pivot.rotation.x = (i / 7) * Math.PI * 2;
      addBox(pivot, 0.012, 0.12, 0.044, M.enclosureGray, [0, 0.088, 0], [0, 0.42, 0]);
      blades.add(pivot);
    }
    fanBox.add(blades);
    anim.fanBlades = blades;
    // Wire finger guard rings outside spinning blades
    addMesh(fanBox, new THREE.TorusGeometry(0.145, 0.008, 6, 22), M.steel, [0.172, 0, 0], [0, Math.PI / 2, 0]);
    addMesh(fanBox, new THREE.TorusGeometry(0.095, 0.007, 6, 18), M.steel, [0.172, 0, 0], [0, Math.PI / 2, 0]);
    addBox(fanBox, 0.010, 0.30, 0.010, M.steel, [0.172, 0, 0]);
    addBox(fanBox, 0.010, 0.010, 0.30, M.steel, [0.172, 0, 0]);
    g.add(fanBox);

    // --- Right Outer Wall Hardware: White Rocker Switch + Black Power Adapter Block ---
    // White wall-style rocker switch near front-right
    const sw = new THREE.Group();
    sw.position.set(bayRight + 0.036, 0.56, 0.48);
    addBox(sw, 0.068, 0.24, 0.16, M.switchWhite, [0, 0, 0]);
    addBox(sw, 0.042, 0.10, 0.072, M.absOffWhite, [0.028, 0.02, 0], [0, 0, -0.14]);
    addBox(sw, 0.016, 0.016, 0.032, M.ledRed, [0.042, -0.06, 0]);
    g.add(sw);

    // Black 12V DC power adapter block mounted beside lower right wall
    const psu = new THREE.Group();
    psu.position.set(bayRight + 0.08, 0.26, 0.46);
    addBox(psu, 0.14, 0.28, 0.20, M.rubberBlack, [0, 0, 0]);
    addBox(psu, 0.02, 0.03, 0.03, M.ledEmerald, [0.072, 0.08, 0.05]);
    addCable(psu, [[0, 0.14, 0], [0, 0.24, 0.02], [-0.06, 0.30, 0.02]], 0.012, M.rubberBlack);
    addCable(psu, [[0, -0.12, -0.08], [0.06, -0.22, -0.28], [0.12, -0.22, -0.58]], 0.011, M.rubberBlack);
    g.add(psu);

    // Small shelf platform on right supporting clear plastic water bottle reservoir
    addBox(g, 0.44, 0.04, 0.44, M.absOffWhite, [bayRight + 0.24, 0.03, -0.04]);

    registerPart("garden-frame", "structure-soil", g, [0, -0.16, 0]);
  }

  // 1b. soil-drainage (Y = 0.26..0.38 inside right garden bay)
  {
    const g = new THREE.Group();
    addBox(g, bayW - 0.14, 0.12, boxD - 0.16, M.soilDrainage, [bayCX, 0.32, 0]);
    // Perforated horizontal drain pipe
    addCyl(g, 0.038, 0.038, bayW - 0.26, 14, M.drainPipe, [bayCX, 0.31, -0.22], [0, 0, Math.PI / 2]);
    // Instanced 3D pebbles & LECA clay balls
    const pebbleGeo = new THREE.DodecahedronGeometry(0.036, 0);
    const greyInst = new THREE.InstancedMesh(pebbleGeo, M.pebbleGrey, 36);
    const clayInst = new THREE.InstancedMesh(pebbleGeo, M.pebbleClay, 28);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 36; i++) {
      dummy.position.set(bayLeft + 0.16 + rng() * (bayW - 0.32), 0.275 + rng() * 0.085, (rng() - 0.5) * 1.44);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      dummy.scale.set(0.8 + rng() * 0.9, 0.55 + rng() * 0.55, 0.8 + rng() * 0.9);
      dummy.updateMatrix();
      greyInst.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < 28; i++) {
      dummy.position.set(bayLeft + 0.16 + rng() * (bayW - 0.32), 0.275 + rng() * 0.085, (rng() - 0.5) * 1.44);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      const s = 0.65 + rng() * 0.65;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      clayInst.setMatrixAt(i, dummy.matrix);
    }
    greyInst.instanceMatrix.needsUpdate = true;
    clayInst.instanceMatrix.needsUpdate = true;
    g.add(greyInst, clayInst);
    registerPart("soil-drainage", "structure-soil", g, [0, -0.44, 0]);
  }

  // 1c. soil-bed-roots (Y = 0.38..0.54)
  {
    const g = new THREE.Group();
    addBox(g, bayW - 0.14, 0.16, boxD - 0.16, M.soilRoots, [bayCX, 0.46, 0]);
    // Thin geotextile filter mat between roots and drainage
    addBox(g, bayW - 0.16, 0.012, boxD - 0.18, M.enclosureGray, [bayCX, 0.382, 0]);
    // 3D branching roots
    const rootSpots = [
      [-0.08, -0.34], [0.42, -0.44], [0.92, -0.32], [0.76, 0.06],
      [-0.12, 0.36], [0.98, 0.42],
    ];
    for (const [rx, rz] of rootSpots) {
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2 + rng() * 0.5;
        const reach = 0.14 + rng() * 0.18;
        addCable(
          g,
          [
            [rx, 0.54, rz],
            [rx + Math.cos(ang) * reach * 0.55, 0.47 - rng() * 0.03, rz + Math.sin(ang) * reach * 0.55],
            [rx + Math.cos(ang + 0.25) * reach, 0.40 - rng() * 0.02, rz + Math.sin(ang + 0.25) * reach],
          ],
          0.007 + rng() * 0.004,
          M.rootFiber
        );
      }
    }
    // Moisture / NPK particles inside root layer
    const pCount = 56;
    const pPos = new Float32Array(pCount * 3);
    const pCol = new Float32Array(pCount * 3);
    const pal = [new THREE.Color(0x38bdf8), new THREE.Color(0xa78bfa), new THREE.Color(0xf472b6), new THREE.Color(0xfb923c)];
    for (let i = 0; i < pCount; i++) {
      const px = bayLeft + 0.16 + rng() * (bayW - 0.32);
      const py = 0.40 + rng() * 0.14;
      const pz = (rng() - 0.5) * 1.42;
      pPos[i * 3] = px; pPos[i * 3 + 1] = py; pPos[i * 3 + 2] = pz;
      anim.soilParticleBase.push({ x: px, y: py, z: pz, ph: rng() * Math.PI * 2 });
      const c = pal[i % pal.length];
      pCol[i * 3] = c.r; pCol[i * 3 + 1] = c.g; pCol[i * 3 + 2] = c.b;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
    const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({
      size: 0.044,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      clippingPlanes,
      depthWrite: false,
    }));
    pts.userData.noRaycast = true;
    g.add(pts);
    anim.soilParticles = pts;
    registerPart("soil-bed-roots", "structure-soil", g, [0, -0.14, 0]);
  }

  // 1d. soil-bed-top (Y = 0.54..0.68) + lush seedlings & hero pest leaf inside white garden bay
  {
    const g = new THREE.Group();
    addBox(g, bayW - 0.14, 0.14, boxD - 0.16, M.soilTop, [bayCX, 0.61, 0]);

    const leafGeo = createLeafGeometry(0.24, 0.13, 0.048);
    const smallLeafGeo = createLeafGeometry(0.16, 0.09, 0.035);
    const heroPestLeafGeo = createLeafGeometry(0.32, 0.19, 0.05);

    function addPlant(x, z, { height = 0.38, kind = "herb", leafCount = 8, heroPest = false } = {}) {
      const p = new THREE.Group();
      p.position.set(x, 0.68, z);
      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3((rng() - 0.5) * 0.04, height * 0.5, (rng() - 0.5) * 0.04),
        new THREE.Vector3((rng() - 0.5) * 0.06, height, (rng() - 0.5) * 0.06),
      ]);
      addMesh(p, new THREE.TubeGeometry(stemCurve, 9, 0.017, 6, false), M.stem);
      for (let i = 0; i < leafCount; i++) {
        const frac = 0.25 + (i / leafCount) * 0.72;
        const pt = stemCurve.getPoint(frac);
        const lm = addMesh(
          p,
          kind === "lettuce" ? leafGeo : smallLeafGeo,
          i % 3 === 0 ? M.leafBright : M.leaf,
          [pt.x, pt.y, pt.z],
          [0.28 + (1 - frac) * 0.36, i * 2.399 + rng() * 0.3, (rng() - 0.5) * 0.16]
        );
        if (kind === "lettuce") lm.scale.setScalar(0.95 + rng() * 0.2);
      }
      if (kind === "tomato") {
        addCyl(p, 0.011, 0.014, height + 0.18, 6, M.woodCut, [0.05, (height + 0.18) / 2, -0.03]);
        for (let t = 0; t < 3; t++) {
          const ang = t * 2.1 + 0.3;
          addMesh(p, new THREE.SphereGeometry(0.036, 10, 8), t === 1 ? M.tomatoGreen : M.tomatoRed, [Math.cos(ang) * 0.09, height * (0.45 + t * 0.14), Math.sin(ang) * 0.09]);
        }
      } else if (kind === "chili") {
        for (let c = 0; c < 3; c++) {
          const ang = c * 1.9 + 0.4;
          const ch = addCyl(p, 0.006, 0.017, 0.085, 8, M.chiliRed, [Math.cos(ang) * 0.09, height * (0.48 + c * 0.1), Math.sin(ang) * 0.09], [0.22, ang, 0.14]);
          ch.rotation.x = Math.PI + 0.22;
        }
      }
      if (heroPest) {
        addMesh(p, heroPestLeafGeo, M.leafPest, [0.02, 0.18, 0.03], [0.20, 0.38, -0.05], { name: "hero-pest-leaf" });
      }
      g.add(p);
      anim.swayPlants.push({ group: p, phase: rng() * Math.PI * 2, amp: 0.02 + rng() * 0.012 });
    }

    addPlant(-0.08, -0.34, { height: 0.42, kind: "tomato", leafCount: 9 });
    addPlant(0.42, -0.44, { height: 0.38, kind: "chili", leafCount: 8 });
    addPlant(0.92, -0.32, { height: 0.36, kind: "tomato", leafCount: 9 });
    addPlant(-0.12, 0.36, { height: 0.20, kind: "lettuce", leafCount: 6 });
    addPlant(0.98, 0.42, { height: 0.20, kind: "lettuce", leafCount: 6 });
    // Hero plant aligned cleanly under OV5640 AI camera frustum
    addPlant(0.76, 0.06, { height: 0.36, kind: "chili", leafCount: 8, heroPest: true });

    registerPart("soil-bed-top", "structure-soil", g, [0, 0.26, 0]);
  }

  // =========================================================================
  // 2. SUBSYSTEM: main-controller
  //    Left Electronics Bay (X: -1.52..-0.48) topped by warm brown wood lid!
  //    Inside: cardboard insulator base, green perfboards, blue DC-DC Buck
  //    converter with glowing 7-seg voltage readout, ESP32-WROOM-32, OLED,
  //    red/white/blue jumper wires, DHT11 on inner wall, MH-RD rain sensor at
  //    outer top edge next to brown wood lid.
  // =========================================================================

  // 2a. main-box (brown wood-grain top lid + cardboard base + green perfboards + blue Buck 12.0V!)
  {
    const g = new THREE.Group();
    // Warm brown beveled wood-grain lid panel sitting neatly over left electronics bay
    // Slightly translucent? No, keep solid wood lid raised slightly on front-hinge or clean flush
    // Wait: user photos show brown wood lid sitting flat on top of left bay; when sliced or exploded,
    // all perfboards/Buck/ESP32/OLED appear crisply inside!
    addBox(g, elecW + 0.04, 0.036, boxD - 0.04, M.wood, [elecCX, topY + 0.018, 0]);
    // Thin dark bevel edge band around wood lid
    addBox(g, elecW + 0.05, 0.012, boxD - 0.03, M.woodCut, [elecCX, topY + 0.004, 0]);
    // Small lift notch / finger slot along divider seam
    addBox(g, 0.08, 0.018, 0.14, M.enclosureDark, [elecRight - 0.04, topY + 0.034, 0.18]);

    // Cardboard insulator sheet on bay floor (matches real close-up photo!)
    addBox(g, elecW - 0.12, 0.018, boxD - 0.16, M.cardboard, [elecCX, 0.10, 0]);

    // Perforated green perfboard #1 (main controller carrier, rear-left)
    addBox(g, 0.72, 0.018, 0.56, M.perfboard, [elecCX - 0.04, 0.18, -0.32]);
    // Brass/nylon standoffs lifting perfboards off cardboard
    for (const [sx, sz] of [[-1.34, -0.54], [-0.72, -0.54], [-1.34, -0.08], [-0.72, -0.08]]) {
      addCyl(g, 0.012, 0.012, 0.08, 6, M.brass, [sx, 0.14, sz]);
    }

    // Perforated green perfboard #2 (power distribution & headers, front-left)
    addBox(g, 0.70, 0.018, 0.52, M.perfboard, [elecCX - 0.04, 0.18, 0.34]);

    // Iconic BLUE DC-DC Buck converter module with 3-digit glowing BLUE 7-segment display!
    const buck = new THREE.Group();
    buck.position.set(elecCX + 0.14, 0.24, 0.34);
    addBox(buck, 0.34, 0.022, 0.22, M.pcbBlue, [0, -0.02, 0]);
    addMesh(buck, new THREE.PlaneGeometry(0.18, 0.09), M.buckDisplay, [-0.04, 0.022, 0.01], [-Math.PI / 2, 0, 0]);
    addBox(buck, 0.20, 0.032, 0.11, M.chipBlack, [-0.04, 0.005, 0.01]);
    // Toroid copper inductor + 2 electrolytic caps + blue trimpot
    addMesh(buck, new THREE.TorusGeometry(0.036, 0.016, 8, 16), M.copper, [0.10, 0.012, -0.04], [Math.PI / 2, 0, 0]);
    addCyl(buck, 0.026, 0.026, 0.068, 12, M.enclosureDark, [0.11, 0.016, 0.055]);
    addCyl(buck, 0.026, 0.026, 0.068, 12, M.enclosureDark, [-0.14, 0.016, -0.055]);
    addBox(buck, 0.04, 0.042, 0.024, M.pcbBlue, [0.04, 0.01, -0.07]);
    g.add(buck);

    // Classic red / white / blue Dupont jumper wires tying boards together
    addCable(g, [[-1.18, 0.22, 0.16], [-1.14, 0.34, -0.04], [-1.06, 0.23, -0.22]], 0.008, M.ledRed);
    addCable(g, [[-1.08, 0.22, 0.18], [-0.98, 0.36, -0.02], [-0.92, 0.23, -0.20]], 0.008, M.switchWhite);
    addCable(g, [[-0.96, 0.22, 0.18], [-0.88, 0.32, 0.02], [-0.82, 0.23, -0.18]], 0.008, M.ledCyan);
    addCable(g, [[-0.78, 0.22, 0.26], [-0.62, 0.28, 0.18], [-0.46, 0.24, 0.12]], 0.009, M.ledRed);

    // Side cable grommet passing wiring through divider wall into garden bay
    addCyl(g, 0.042, 0.042, 0.08, 12, M.rubberBlack, [elecRight, 0.38, 0.12], [0, 0, Math.PI / 2]);

    registerPart("main-box", "main-controller", g, [-0.12, 0.32, 0]);
  }

  // 2b. main-esp32 (ESP32-WROOM-32 socketed on rear green perfboard inside left bay)
  {
    const g = new THREE.Group();
    g.position.set(elecCX - 0.10, 0.25, -0.32);
    addBox(g, 0.34, 0.016, 0.20, M.pcbDark, [0, 0, 0]);
    addBox(g, 0.13, 0.026, 0.115, M.rfShield, [-0.07, 0.020, 0]);
    addBox(g, 0.042, 0.018, 0.11, M.pcbBlack, [-0.155, 0.016, 0]);
    addBox(g, 0.05, 0.026, 0.055, M.steel, [0.15, 0.016, 0]);
    createPinRow(g, 11, 0.024, M.brass, M.chipBlack, [0, -0.018, 0.088]);
    createPinRow(g, 11, 0.024, M.brass, M.chipBlack, [0, -0.018, -0.088]);
    addBox(g, 0.016, 0.012, 0.016, M.ledEmerald, [0.09, 0.014, 0.045]);
    addBox(g, 0.016, 0.012, 0.016, M.ledRed, [0.09, 0.014, -0.045]);
    registerPart("main-esp32", "main-controller", g, [-0.18, 0.14, -0.18]);
  }

  // 2c. main-oled (SSD1306 mounted facing outward on upper-left front panel window)
  {
    const g = new THREE.Group();
    g.position.set(elecCX, 0.68, boxZ1 + 0.008);
    addBox(g, 0.44, 0.22, 0.028, M.enclosureDark, [0, 0, -0.006]);
    addBox(g, 0.40, 0.19, 0.014, M.pcbBlue, [0, 0, 0.004]);
    addBox(g, 0.36, 0.16, 0.014, M.chipBlack, [0, -0.004, 0.010]);
    addMesh(g, new THREE.PlaneGeometry(0.33, 0.148), M.oledMat, [0, -0.004, 0.019]);
    createPinRow(g, 4, 0.028, M.brass, M.chipBlack, [0, 0.082, 0.0], [Math.PI / 2, 0, 0]);
    registerPart("main-oled", "main-controller", g, [0, 0.16, 0.38]);
  }

  // 2d. main-setup-btn (tactile push button recessed next to OLED on front panel)
  {
    const g = new THREE.Group();
    g.position.set(elecCX + 0.32, 0.68, boxZ1 + 0.015);
    addCyl(g, 0.042, 0.042, 0.045, 16, M.brass, [0, 0, 0], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.028, 0.028, 0.032, 16, M.ledEmerald, [0, 0, 0.026], [Math.PI / 2, 0, 0]);
    addBox(g, 0.075, 0.075, 0.022, M.pcbGreen, [0, 0, -0.03]);
    registerPart("main-setup-btn", "main-controller", g, [0.24, 0.12, 0.32]);
  }

  // 2e. sensor-dht11 (classic blue DHT11 mounted on INNER divider wall inside bay!)
  {
    const g = new THREE.Group();
    g.position.set(elecRight - 0.085, 0.72, -0.10);
    g.rotation.y = -Math.PI / 2;
    const shell = makeHollowBox(0.14, 0.19, 0.085, 0.012, M.dhtBlue, { openFront: true });
    g.add(shell);
    for (let i = 0; i < 4; i++) {
      addBox(g, 0.11, 0.010, 0.016, M.dhtBlue, [0, -0.055 + i * 0.038, 0.038]);
    }
    addBox(g, 0.08, 0.11, 0.014, M.pcbGreen, [0, 0.008, -0.012]);
    addBox(g, 0.055, 0.06, 0.016, M.rfShield, [0, 0.016, 0.004]);
    createPinRow(g, 3, 0.024, M.brass, M.chipBlack, [0, -0.108, -0.006]);
    registerPart("sensor-dht11", "main-controller", g, [0.06, 0.18, 0.08]);
  }

  // 2f. sensor-soil-moist (capacitive blade probe plunged into garden bay topsoil)
  {
    const g = new THREE.Group();
    g.position.set(-0.22, 0.68, 0.56);
    addBox(g, 0.09, 0.10, 0.028, M.enclosureDark, [0, 0.10, 0]);
    addBox(g, 0.07, 0.34, 0.014, M.pcbBlack, [0, -0.10, 0]);
    addBox(g, 0.018, 0.26, 0.017, M.copper, [-0.016, -0.11, 0]);
    addBox(g, 0.018, 0.26, 0.017, M.copper, [0.016, -0.11, 0]);
    addCable(g, [[0, 0.15, 0], [-0.14, 0.20, 0.02], [-0.28, 0.08, -0.04]], 0.008, M.rubberBlack);
    registerPart("sensor-soil-moist", "main-controller", g, [-0.10, 0.24, -0.08]);
  }

  // 2g. sensor-rain (MH-RD raindrop plate mounted protruding right at outer top edge next to brown wood lid!)
  {
    const g = new THREE.Group();
    g.position.set(-1.58, 1.07, 0.26);
    // Angled bracket gripping left outer rim right beside brown wood lid
    addBox(g, 0.14, 0.026, 0.09, M.darkMetal, [0.07, -0.03, 0]);
    const plate = new THREE.Group();
    plate.rotation.set(0, 0, 0.38);
    addBox(plate, 0.22, 0.018, 0.30, M.pcbBlue, [0, 0, 0]);
    addMesh(plate, new THREE.PlaneGeometry(0.20, 0.28), M.rainPlate, [0, 0.011, 0], [-Math.PI / 2, 0, 0]);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      clippingPlanes,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    anim.rainGlowMat = glowMat;
    addMesh(plate, new THREE.PlaneGeometry(0.23, 0.31), glowMat, [0, 0.015, 0], [-Math.PI / 2, 0, 0], { noRaycast: true });
    g.add(plate);
    registerPart("sensor-rain", "main-controller", g, [-0.34, 0.24, 0.06]);
  }

  // 2h. sensor-ldr (CdS photoresistor dome on front-left top corner of electronics bay)
  {
    const g = new THREE.Group();
    g.position.set(-1.34, 1.06, -0.62);
    addCyl(g, 0.056, 0.062, 0.038, 16, M.enclosureDark, [0, 0.01, 0]);
    addBox(g, 0.06, 0.010, 0.06, M.pcbBlue, [0, 0.03, 0]);
    addCyl(g, 0.028, 0.028, 0.012, 14, M.fpcOrange, [0, 0.042, 0]);
    addMesh(g, new THREE.SphereGeometry(0.054, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.glassClear, [0, 0.026, 0], [0, 0, 0], { noRaycast: true });
    registerPart("sensor-ldr", "main-controller", g, [-0.24, 0.30, -0.22]);
  }

  // =========================================================================
  // 3. SUBSYSTEM: auto-roof
  //    Real prototype mechanism: 2 parallel horizontal chrome linear steel rods
  //    spanning left-to-right protruding slightly past BOTH white walls + black
  //    GT2 timing belt + NEMA14 pulley + limit switches D33/D32 + slightly-wrinkled
  //    translucent clear PE plastic sheet canopy!
  // =========================================================================
  const railY = 1.24;
  const railZFront = 0.72;
  const railZBack = -0.72;

  // 3a. roof-rails-screw (short white riser blocks + 2 chrome rods + black GT2 timing belt + right idler)
  {
    const g = new THREE.Group();
    // 4 low-profile ABS rail mount brackets sitting cleanly on top rim corners
    for (const [bx, bz] of [[elecLeft + 0.04, railZFront], [elecLeft + 0.04, railZBack], [bayRight - 0.04, railZFront], [bayRight - 0.04, railZBack]]) {
      addBox(g, 0.11, 0.24, 0.12, M.absOffWhite, [bx, 1.13, bz]);
      addBox(g, 0.12, 0.04, 0.14, M.darkMetal, [bx, 1.24, bz]);
    }
    // 2 parallel round chrome/stainless linear rods protruding slightly past left & right walls!
    const rodLen = 3.24;
    const rodCX = -0.08;
    addCyl(g, 0.020, 0.020, rodLen, 16, M.steel, [rodCX, railY, railZFront], [0, 0, Math.PI / 2]);
    addCyl(g, 0.020, 0.020, rodLen, 16, M.steel, [rodCX, railY, railZBack], [0, 0, Math.PI / 2]);
    // Dark rubber end-caps on protruding rod tips
    for (const ex of [rodCX - rodLen / 2, rodCX + rodLen / 2]) {
      addCyl(g, 0.024, 0.024, 0.045, 12, M.rubberBlack, [ex, railY, railZFront], [0, 0, Math.PI / 2]);
      addCyl(g, 0.024, 0.024, 0.045, 12, M.rubberBlack, [ex, railY, railZBack], [0, 0, Math.PI / 2]);
    }

    // Black GT2 timing belt loop running parallel to front rod (drive pulley left <-> idler right)
    const beltZ = railZFront - 0.11;
    const beltSpan = 2.86;
    addBox(g, beltSpan, 0.014, 0.028, M.beltBlack, [-0.08, railY + 0.046, beltZ]);
    addBox(g, beltSpan, 0.014, 0.028, M.beltBlack, [-0.08, railY - 0.046, beltZ]);
    // Right idler pulley wheel
    const idler = new THREE.Group();
    idler.position.set(1.34, railY, beltZ);
    addCyl(idler, 0.048, 0.048, 0.042, 16, M.aluminum, [0, 0, 0], [Math.PI / 2, 0, 0]);
    addCyl(idler, 0.018, 0.018, 0.056, 10, M.steel, [0, 0, 0], [Math.PI / 2, 0, 0]);
    g.add(idler);
    anim.beltRollerRight = idler;
    // Idler mount bracket
    addBox(g, 0.08, 0.18, 0.06, M.darkMetal, [1.34, 1.15, beltZ - 0.02]);

    registerPart("roof-rails-screw", "auto-roof", g, [0, -0.04, 0]);
  }

  // 3b. roof-canopy (slim aluminum slider frame + translucent slightly-wrinkled clear PE plastic sheet!)
  {
    const g = new THREE.Group();
    const slider = new THREE.Group();
    // Covers right garden bay (X: -0.46..+1.36) when closed (roofOpen=0);
    // slides left (-1.04m) over brown wood lid when OPEN!
    const sheetW = 1.82;
    const sheetCX = bayCX; // +0.44
    const sheetD = 1.48;
    // Slightly arched translucent PE plastic sheet with crinkle bump texture
    addBox(slider, sheetW, 0.012, sheetD, M.plasticSheet, [sheetCX, railY + 0.045, 0], [0, 0, 0], { noRaycast: true, castShadow: false });
    // Slim lightweight cross-ribs & end bars holding plastic sheet taut
    addBox(slider, sheetW + 0.04, 0.028, 0.036, M.aluminum, [sheetCX, railY + 0.04, railZFront]);
    addBox(slider, sheetW + 0.04, 0.028, 0.036, M.aluminum, [sheetCX, railY + 0.04, railZBack]);
    for (const rx of [bayLeft + 0.02, bayCX, bayRight - 0.02]) {
      addBox(slider, 0.030, 0.026, sheetD + 0.04, M.aluminum, [rx, railY + 0.046, 0]);
    }
    // Linear bearing sleeve collars riding directly on the 2 chrome rods
    for (const bx of [bayLeft + 0.12, bayRight - 0.12]) {
      addCyl(slider, 0.034, 0.034, 0.12, 14, M.aluminum, [bx, railY, railZFront], [0, 0, Math.PI / 2]);
      addCyl(slider, 0.034, 0.034, 0.12, 14, M.aluminum, [bx, railY, railZBack], [0, 0, Math.PI / 2]);
    }
    // GT2 belt pinch clamp linking slider to upper belt run
    addBox(slider, 0.09, 0.055, 0.065, M.brass, [bayLeft + 0.12, railY + 0.03, railZFront - 0.11]);
    g.add(slider);
    anim.roofSlideGroup = slider;
    registerPart("roof-canopy", "auto-roof", g, [0.22, 0.44, 0]);
  }

  // 3c. roof-nema14 (NEMA14 stepper motor + aluminum GT2 pulley at left end)
  {
    const g = new THREE.Group();
    const beltZ = railZFront - 0.11;
    g.position.set(-1.50, railY, beltZ);
    // Steel L-bracket
    addBox(g, 0.24, 0.028, 0.18, M.darkMetal, [0.02, -0.11, -0.06]);
    // Stepper motor body tucked neatly on left side of wood lid
    addBox(g, 0.18, 0.17, 0.17, M.enclosureDark, [0, 0, -0.15]);
    addBox(g, 0.19, 0.036, 0.19, M.aluminum, [0, -0.07, -0.15]);
    // Aluminum GT2 drive pulley engaging black timing belt
    const pulley = new THREE.Group();
    addCyl(pulley, 0.048, 0.048, 0.046, 16, M.aluminum, [0, 0, 0], [Math.PI / 2, 0, 0]);
    addBox(pulley, 0.016, 0.092, 0.048, M.ledEmerald, [0, 0, 0]);
    g.add(pulley);
    anim.nemaPulley = pulley;
    registerPart("roof-nema14", "auto-roof", g, [-0.42, 0.22, 0.14]);
  }

  // 3d. roof-esp32-a4988 (ESP32 + purple A4988 stepper driver inside left electronics bay rear-right!)
  {
    const g = new THREE.Group();
    g.position.set(elecCX + 0.18, 0.25, -0.32);
    addBox(g, 0.30, 0.016, 0.28, M.pcbGreen, [0, -0.02, 0]);
    addBox(g, 0.14, 0.016, 0.18, M.pcbDark, [-0.07, 0.0, 0]);
    addBox(g, 0.09, 0.022, 0.08, M.rfShield, [-0.07, 0.016, -0.02]);
    // Purple A4988 driver + finned aluminum heatsink
    addBox(g, 0.11, 0.016, 0.14, M.pcbPurple, [0.08, 0.0, 0.01]);
    addBox(g, 0.06, 0.042, 0.06, M.aluminum, [0.08, 0.028, 0.01]);
    addCyl(g, 0.022, 0.022, 0.055, 12, M.enclosureDark, [0.09, 0.024, -0.085]);
    addBox(g, 0.016, 0.014, 0.016, M.ledLime, [0.01, 0.012, 0.09]);
    registerPart("roof-esp32-a4988", "auto-roof", g, [-0.14, 0.18, -0.26]);
  }

  // 3e. roof-limit-open (GPIO D33 micro limit switch on LEFT rod stop)
  {
    const g = new THREE.Group();
    g.position.set(-1.38, railY + 0.02, railZFront + 0.055);
    addBox(g, 0.11, 0.065, 0.055, M.enclosureDark, [0, 0, 0]);
    addBox(g, 0.12, 0.01, 0.02, M.steel, [0.04, 0.042, 0], [0, 0, 0.2]);
    const ledMat = M.ledEmerald.clone();
    anim.limitOpenLed = ledMat;
    addMesh(g, new THREE.SphereGeometry(0.018, 10, 10), ledMat, [0, 0.008, 0.036]);
    registerPart("roof-limit-open", "auto-roof", g, [-0.22, 0.24, 0.22]);
  }

  // 3f. roof-limit-close (GPIO D32 micro limit switch on RIGHT rod stop)
  {
    const g = new THREE.Group();
    g.position.set(1.26, railY + 0.02, railZFront + 0.055);
    addBox(g, 0.11, 0.065, 0.055, M.enclosureDark, [0, 0, 0]);
    addBox(g, 0.12, 0.01, 0.02, M.steel, [-0.04, 0.042, 0], [0, 0, -0.2]);
    const ledMat = M.ledAmber.clone();
    anim.limitCloseLed = ledMat;
    addMesh(g, new THREE.SphereGeometry(0.018, 10, 10), ledMat, [0, 0.008, 0.036]);
    registerPart("roof-limit-close", "auto-roof", g, [0.22, 0.24, 0.22]);
  }

  // =========================================================================
  // 4. SUBSYSTEM: mist-system
  //    Clear plastic water bottle reservoir beside right wall + internal pump
  //    + silicone tubing routed inside + brass nozzle rail + NodeMCU + ULN2803
  // =========================================================================

  // 4a. mist-tank-pump (clear plastic water bottle reservoir sitting on right side!)
  {
    const g = new THREE.Group();
    g.position.set(bayRight + 0.25, 0.05, -0.04);
    // Clear PET bottle base & hollow cylindrical body
    addCyl(g, 0.165, 0.165, 0.025, 22, M.glassClear, [0, 0.012, 0], [0, 0, 0], { noRaycast: true });
    const bottleBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.165, 0.50, 24, 1, true),
      M.glassClear
    );
    bottleBody.position.y = 0.27;
    bottleBody.castShadow = false;
    bottleBody.userData.noRaycast = true;
    g.add(bottleBody);
    // Tapered bottle shoulder & blue cap
    const shoulder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.165, 0.14, 24, 1, true),
      M.glassClear
    );
    shoulder.position.y = 0.59;
    shoulder.castShadow = false;
    shoulder.userData.noRaycast = true;
    g.add(shoulder);
    addCyl(g, 0.058, 0.058, 0.052, 18, M.dhtBlue, [0, 0.68, 0]);
    // Animated clear blue water inside bottle
    const water = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.36, 22), M.water);
    water.position.y = 0.20;
    water.castShadow = false;
    g.add(water);
    anim.waterVolume = water;
    // Mini submersible DC pump inside bottle bottom
    const pump = new THREE.Group();
    pump.position.set(-0.02, 0.10, 0);
    addCyl(pump, 0.058, 0.062, 0.13, 14, M.darkMetal, [0, 0, 0]);
    addCyl(pump, 0.016, 0.016, 0.08, 10, M.brass, [0, 0.09, 0]);
    g.add(pump);
    anim.pumpGroup = pump;
    // Clear silicone tube rising out of bottle cap -> curved into right white wall -> nozzle rail
    addCable(
      g,
      [
        [0, 0.22, 0],
        [0, 0.72, 0],
        [-0.08, 0.94, -0.10],
        [-0.28, 1.06, -0.26],
        [-0.56, 1.12, -0.44],
      ],
      0.013,
      M.siliconeTube
    );
    registerPart("mist-tank-pump", "mist-system", g, [0.36, -0.06, 0.02]);
  }

  // 4b. mist-nozzle-rail (slim boom pipe tucked just below rear chrome rail + 4 brass nozzles + spray!)
  {
    const g = new THREE.Group();
    addCyl(g, 0.016, 0.016, 1.70, 12, M.steel, [bayCX, 1.10, -0.48], [0, 0, Math.PI / 2]);
    for (const cx of [-0.26, 1.14]) {
      addBox(g, 0.04, 0.14, 0.04, M.darkMetal, [cx, 1.14, -0.48]);
    }
    const nozzleXs = [-0.18, 0.22, 0.62, 1.02];
    const sprayPositions = [];
    for (const nx of nozzleXs) {
      addBox(g, 0.045, 0.036, 0.036, M.brass, [nx, 1.10, -0.48]);
      addCyl(g, 0.018, 0.012, 0.056, 10, M.brass, [nx, 1.06, -0.45], [0.42, 0, 0]);
      sprayPositions.push({ x: nx, y: 1.03, z: -0.43 });
    }
    const count = 140;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const origin = sprayPositions[i % sprayPositions.length];
      const life = rng();
      const spread = 0.04 + life * 0.28;
      const ang = rng() * Math.PI * 2;
      anim.mistData.push({
        ox: origin.x, oy: origin.y, oz: origin.z,
        dx: Math.cos(ang) * spread,
        dz: 0.18 + Math.sin(ang) * spread,
        life, speed: 0.6 + rng() * 0.5,
      });
      pos[i * 3] = origin.x; pos[i * 3 + 1] = origin.y - life * 0.45; pos[i * 3 + 2] = origin.z + life * 0.28;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mistPts = new THREE.Points(mGeo, new THREE.PointsMaterial({
      color: 0xdffef6, size: 0.058, transparent: true, opacity: 0, clippingPlanes, depthWrite: false,
    }));
    mistPts.userData.noRaycast = true;
    mistPts.visible = false;
    g.add(mistPts);
    anim.mistParticles = mistPts;
    registerPart("mist-nozzle-rail", "mist-system", g, [0, 0.34, -0.18]);
  }

  // 4c. mist-nodemcu (inside left electronics bay front-left on perfboard #2)
  {
    const g = new THREE.Group();
    g.position.set(elecCX - 0.16, 0.25, 0.34);
    addBox(g, 0.28, 0.016, 0.18, M.pcbDark, [0, 0, 0]);
    addBox(g, 0.10, 0.022, 0.09, M.rfShield, [-0.05, 0.018, 0]);
    addBox(g, 0.04, 0.02, 0.045, M.steel, [0.12, 0.016, 0]);
    createPinRow(g, 8, 0.024, M.brass, M.chipBlack, [0, -0.018, 0.074]);
    createPinRow(g, 8, 0.024, M.brass, M.chipBlack, [0, -0.018, -0.074]);
    addBox(g, 0.014, 0.012, 0.014, M.ledCyan, [0.06, 0.014, 0.036]);
    registerPart("mist-nodemcu", "mist-system", g, [-0.26, 0.24, 0.22]);
  }

  // 4d. mist-uln2803 (Darlington driver board mounted on inner right garden wall next to bottle)
  {
    const g = new THREE.Group();
    g.position.set(bayRight - 0.06, 0.84, -0.04);
    g.rotation.y = -Math.PI / 2;
    addBox(g, 0.26, 0.18, 0.016, M.pcbGreen, [0, 0, 0]);
    addBox(g, 0.13, 0.052, 0.024, M.chipBlack, [-0.01, 0.01, 0.018]);
    for (let i = 0; i < 4; i++) {
      const lMat = M.ledEmerald.clone();
      anim.ulnLedMats.push(lMat);
      addMesh(g, new THREE.SphereGeometry(0.010, 8, 8), lMat, [0.08, -0.05 + i * 0.03, 0.016]);
    }
    registerPart("mist-uln2803", "mist-system", g, [0.28, 0.16, -0.06]);
  }

  // =========================================================================
  // 5. SUBSYSTEM: npk-ec-probe (inside front-center of right garden bay!)
  // =========================================================================
  const npkX = 0.24;
  const npkZ = 0.44;

  // 5a. npk-ptfe-chamber (hollow white PTFE block sitting on topsoil!)
  {
    const g = new THREE.Group();
    g.position.set(npkX, 0.78, npkZ);
    addBox(g, 0.36, 0.02, 0.28, M.aluminum, [0, -0.095, 0]);
    g.add(makeHollowBox(0.30, 0.18, 0.24, 0.032, M.ptfeWhite, { openFront: false }));
    addBox(g, 0.22, 0.11, 0.016, M.ptfeInner, [0, -0.01, -0.01]);
    addCyl(g, 0.056, 0.056, 0.024, 18, M.glassClear, [0, -0.088, 0.01], [0, 0, 0], { noRaycast: true });
    addMesh(g, new THREE.TorusGeometry(0.058, 0.008, 8, 18), M.brass, [0, -0.082, 0.01], [Math.PI / 2, 0, 0]);
    for (const [sx, sz] of [[-0.13, -0.08], [0.13, -0.08], [-0.13, 0.08], [0.13, 0.08]]) {
      addCyl(g, 0.008, 0.008, 0.12, 6, M.brass, [sx, 0.145, sz]);
    }
    registerPart("npk-ptfe-chamber", "npk-ec-probe", g, [0, -0.14, 0.18]);
  }

  // 5b. npk-leds-3wave (470nm / 625nm / 890nm emitters + additive optical cones)
  {
    const g = new THREE.Group();
    g.position.set(npkX - 0.075, 0.80, npkZ + 0.01);
    addBox(g, 0.022, 0.065, 0.14, M.pcbDark, [-0.025, 0.012, 0], [0, 0, 0.35]);
    const specs = [
      { z: -0.044, mat: M.npk470Mat, col: 0x3b82f6 },
      { z: 0.0, mat: M.npk625Mat, col: 0xf97316 },
      { z: 0.044, mat: M.npk890Mat, col: 0xdc2626 },
    ];
    for (const sp of specs) {
      const lMat = sp.mat.clone();
      addCyl(g, 0.014, 0.016, 0.036, 10, lMat, [0, 0.008, sp.z], [0, 0, -0.95]);
      const bMat = new THREE.MeshBasicMaterial({
        color: sp.col, transparent: true, opacity: 0.12, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending, clippingPlanes,
      });
      const cone = addMesh(g, new THREE.ConeGeometry(0.044, 0.15, 14, 1, true), bMat, [0.056, -0.036, sp.z * 0.5], [0, 0, 2.25], { castShadow: false, receiveShadow: false, noRaycast: true });
      cone.userData.noRaycast = true;
      anim.npkLeds.push(lMat);
      anim.npkBeams.push(bMat);
    }
    registerPart("npk-leds-3wave", "npk-ec-probe", g, [-0.22, 0.08, 0.24]);
  }

  // 5c. npk-bpw34-mcp6002 (BPW34 silicon photodiode + MCP6002 op-amp)
  {
    const g = new THREE.Group();
    g.position.set(npkX + 0.075, 0.80, npkZ + 0.01);
    addBox(g, 0.018, 0.07, 0.12, M.pcbGreen, [0.016, 0.008, 0], [0, 0, -0.35]);
    addBox(g, 0.015, 0.04, 0.045, M.glassClear, [0, 0.008, -0.014], [0, 0, -0.35]);
    addBox(g, 0.006, 0.024, 0.026, M.steel, [0.004, 0.008, -0.014], [0, 0, -0.35]);
    addBox(g, 0.014, 0.026, 0.032, M.chipBlack, [0.026, 0.014, 0.03], [0, 0, -0.35]);
    registerPart("npk-bpw34-mcp6002", "npk-ec-probe", g, [0.22, 0.08, 0.24]);
  }

  // 5d. npk-pcb-7x9 (iconic 7x9 green 2-layer PCB angled neatly above PTFE chamber)
  const pcbGroupPos = new THREE.Vector3(npkX, 1.03, npkZ + 0.04);
  const pcbTiltX = -0.62;
  {
    const g = new THREE.Group();
    g.position.copy(pcbGroupPos);
    g.rotation.set(pcbTiltX, 0, 0);
    addBox(g, 0.48, 0.36, 0.014, M.pcbGreen, [0, 0, 0]);
    addMesh(g, new THREE.PlaneGeometry(0.476, 0.356), M.npkPcbFront, [0, 0, 0.008]);
    addMesh(g, new THREE.PlaneGeometry(0.476, 0.356), M.npkPcbBack, [0, 0, -0.008], [0, Math.PI, 0]);
    for (const [cx, cy] of [[-0.21, 0.15], [0.21, 0.15], [-0.21, -0.15], [0.21, -0.15]]) {
      addCyl(g, 0.012, 0.012, 0.022, 6, M.brass, [cx, cy, 0.004], [Math.PI / 2, 0, 0]);
    }
    registerPart("npk-pcb-7x9", "npk-ec-probe", g, [0, 0.22, 0.18]);
  }

  // 5e. npk-esp32c3
  {
    const g = new THREE.Group();
    g.position.copy(pcbGroupPos);
    g.rotation.set(pcbTiltX, 0, 0);
    const local = new THREE.Group();
    local.position.set(-0.14, 0.015, 0.032);
    addBox(local, 0.105, 0.16, 0.012, M.pcbDark, [0, 0, 0]);
    addBox(local, 0.068, 0.068, 0.018, M.rfShield, [0, 0.02, 0.014]);
    addBox(local, 0.038, 0.032, 0.018, M.steel, [0, -0.072, 0.012]);
    g.add(local);
    registerPart("npk-esp32c3", "npk-ec-probe", g, [-0.22, 0.34, 0.30]);
  }

  // 5f. npk-ads1115
  {
    const g = new THREE.Group();
    g.position.copy(pcbGroupPos);
    g.rotation.set(pcbTiltX, 0, 0);
    const local = new THREE.Group();
    local.position.set(0.11, 0.055, 0.032);
    addBox(local, 0.12, 0.10, 0.012, M.pcbBlue, [0, 0, 0]);
    addBox(local, 0.028, 0.034, 0.012, M.chipBlack, [0, 0, 0.01]);
    g.add(local);
    registerPart("npk-ads1115", "npk-ec-probe", g, [0.22, 0.36, 0.28]);
  }

  // 5g. npk-ec-ds18b20 (dual stainless EC prongs + waterproof DS18B20 probe into soil)
  {
    const g = new THREE.Group();
    g.position.set(0.68, 0.68, 0.56);
    addBox(g, 0.17, 0.07, 0.095, M.enclosureDark, [0, 0.04, 0]);
    addCyl(g, 0.010, 0.007, 0.36, 10, M.steel, [-0.048, -0.15, 0]);
    addCyl(g, 0.010, 0.007, 0.36, 10, M.steel, [-0.005, -0.15, 0]);
    addCyl(g, 0.016, 0.016, 0.28, 12, M.rfShield, [0.048, -0.11, 0]);
    addCable(g, [[-0.03, 0.08, 0], [-0.14, 0.22, -0.04], [-0.30, 0.24, -0.08]], 0.008, M.rubberBlack);
    registerPart("npk-ec-ds18b20", "npk-ec-probe", g, [0.32, 0.16, 0.16]);
  }

  // =========================================================================
  // 6. SUBSYSTEM: ai-camera (mounted cleanly on front-right top edge of box)
  // =========================================================================
  const camHeadPos = new THREE.Vector3(1.16, 1.38, 0.54);
  const camTarget = anim.pestLeafPos;

  // 6a. cam-mast-housing
  {
    const g = new THREE.Group();
    addBox(g, 0.11, 0.032, 0.11, M.darkMetal, [1.26, 1.045, 0.78]);
    addCyl(g, 0.022, 0.026, 0.36, 12, M.aluminum, [1.26, 1.22, 0.78]);
    addCable(g, [[1.26, 1.38, 0.78], [1.22, 1.40, 0.66], [camHeadPos.x, camHeadPos.y, camHeadPos.z]], 0.018, M.darkMetal);
    addMesh(g, new THREE.SphereGeometry(0.036, 12, 12), M.brass, [camHeadPos.x, camHeadPos.y, camHeadPos.z]);

    const head = new THREE.Group();
    head.position.copy(camHeadPos);
    head.lookAt(camTarget);
    head.add(makeHollowBox(0.22, 0.18, 0.26, 0.020, M.enclosureCream, { openFront: true }));
    addBox(head, 0.24, 0.018, 0.10, M.darkMetal, [0, 0.088, 0.15], [0.14, 0, 0]);
    addBox(head, 0.18, 0.15, 0.012, M.glassClear, [0, 0, 0.125], [0, 0, 0], { noRaycast: true });
    g.add(head);

    const dist = camHeadPos.distanceTo(camTarget);
    const scanGrp = new THREE.Group();
    scanGrp.position.copy(camHeadPos);
    scanGrp.lookAt(camTarget);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xa3e635, transparent: true, opacity: 0, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending, clippingPlanes,
    });
    const frustum = new THREE.Mesh(new THREE.ConeGeometry(0.22, dist, 4, 1, true), coneMat);
    frustum.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
    frustum.position.set(0, 0, dist / 2 + 0.10);
    frustum.userData.noRaycast = true;
    scanGrp.add(frustum);
    scanGrp.userData.coneMat = coneMat;

    const ret = new THREE.Mesh(
      new THREE.RingGeometry(0.14, 0.16, 4),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, clippingPlanes })
    );
    ret.position.set(0, 0, dist);
    ret.rotation.z = Math.PI / 4;
    ret.userData.noRaycast = true;
    scanGrp.add(ret);
    anim.aiScanGroup = scanGrp;
    anim.aiReticle = ret;
    g.add(scanGrp);
    registerPart("cam-mast-housing", "ai-camera", g, [-0.10, 0.06, -0.08]);
  }

  // 6b. cam-esp32s3-ov5640
  {
    const g = new THREE.Group();
    g.position.copy(camHeadPos);
    g.lookAt(camTarget);
    addBox(g, 0.15, 0.125, 0.014, M.pcbDark, [0, 0, -0.04]);
    addBox(g, 0.08, 0.08, 0.018, M.rfShield, [0, 0.008, -0.018]);
    addBox(g, 0.10, 0.085, 0.036, M.darkMetal, [0, 0, -0.072]);
    addCable(g, [[0, 0.04, -0.02], [0, 0.055, 0.03], [0, 0.015, 0.06]], 0.008, M.fpcOrange);
    addCyl(g, 0.034, 0.038, 0.052, 18, M.brass, [0, 0, 0.085], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.024, 0.024, 0.024, 18, M.enclosureDark, [0, 0, 0.108], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.016, 0.016, 0.012, 18, M.ledCyan, [0, 0, 0.118], [Math.PI / 2, 0, 0]);
    registerPart("cam-esp32s3-ov5640", "ai-camera", g, [0.18, 0.16, 0.28]);
  }

  // =========================================================================
  // 7. SUBSYSTEM: ai-voice ("Hey Coconut" kiosk resting beside front-right corner)
  // =========================================================================
  const voicePos = new THREE.Vector3(1.74, 0.0, 0.86);
  const voiceYaw = -0.38;

  // 7a. voice-esp32s3-core
  {
    const g = new THREE.Group();
    g.position.copy(voicePos);
    g.rotation.y = voiceYaw;
    addCyl(g, 0.22, 0.24, 0.045, 22, M.darkMetal, [0, 0.022, 0]);
    const haloMat = M.ledEmerald.clone();
    anim.voiceHalo = haloMat;
    addMesh(g, new THREE.TorusGeometry(0.215, 0.010, 8, 28), haloMat, [0, 0.048, 0], [Math.PI / 2, 0, 0]);
    const body = makeHollowBox(0.42, 0.68, 0.32, 0.028, M.enclosureDark, { openFront: true });
    body.position.set(0, 0.38, 0);
    g.add(body);
    addBox(g, 0.44, 0.02, 0.34, M.aluminum, [0, 0.72, 0]);
    addBox(g, 0.02, 0.68, 0.02, M.ledEmerald, [-0.20, 0.38, 0.16]);
    addBox(g, 0.02, 0.68, 0.02, M.ledEmerald, [0.20, 0.38, 0.16]);
    addBox(g, 0.36, 0.022, 0.26, M.enclosureGray, [0, 0.39, -0.01]);
    // Internal ESP32-S3 N16R8 + PSRAM
    addBox(g, 0.22, 0.18, 0.014, M.pcbDark, [0, 0.52, -0.07]);
    addBox(g, 0.09, 0.085, 0.018, M.rfShield, [-0.045, 0.54, -0.05]);
    addBox(g, 0.036, 0.036, 0.012, M.chipBlack, [0.045, 0.55, -0.055]);
    registerPart("voice-esp32s3-core", "ai-voice", g, [0.08, 0.04, -0.10]);
  }

  // 7b. voice-st7789-tft
  {
    const g = new THREE.Group();
    g.position.copy(voicePos);
    g.rotation.y = voiceYaw;
    const bay = new THREE.Group();
    bay.position.set(0, 0.55, 0.155);
    addBox(bay, 0.37, 0.29, 0.028, M.enclosureGray, [0, 0, 0]);
    addBox(bay, 0.33, 0.25, 0.012, M.chipBlack, [0, 0, 0.014]);
    addMesh(bay, new THREE.PlaneGeometry(0.31, 0.232), M.voiceTftMat, [0, 0, 0.022]);
    g.add(bay);
    registerPart("voice-st7789-tft", "ai-voice", g, [0, 0.22, 0.30]);
  }

  // 7c. voice-i2s-audio
  {
    const g = new THREE.Group();
    g.position.copy(voicePos);
    g.rotation.y = voiceYaw;
    addMesh(g, new THREE.PlaneGeometry(0.36, 0.30), M.speakerGrille, [0, 0.22, 0.158]);
    addCyl(g, 0.11, 0.095, 0.058, 20, M.darkMetal, [0, 0.22, 0.068], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.095, 0.04, 0.042, 20, M.rubberBlack, [0, 0.22, 0.098], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.044, 0.044, 0.038, 16, M.copper, [0, 0.22, 0.04], [Math.PI / 2, 0, 0]);
    addCyl(g, 0.072, 0.072, 0.052, 18, M.chipBlack, [0, 0.22, -0.01], [Math.PI / 2, 0, 0]);
    for (const mx of [-0.10, 0.10]) {
      addCyl(g, 0.022, 0.022, 0.014, 12, M.rfShield, [mx, 0.732, 0.06]);
    }
    for (let i = 0; i < 3; i++) {
      const rMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x34d399 : 0xa3e635, transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false, clippingPlanes,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.14, 28), rMat);
      ring.position.set(0, 0.32, 0.19);
      ring.userData.noRaycast = true;
      ring.visible = false;
      g.add(ring);
      anim.voiceRings.push({ mesh: ring, mat: rMat, phase: i * 0.33 });
    }
    registerPart("voice-i2s-audio", "ai-voice", g, [0.20, -0.08, 0.28]);
  }

  // =========================================================================
  // 8. RAIN SIMULATION VFX
  // =========================================================================
  {
    const rainCount = 200;
    const rPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = -1.6 + rng() * 3.3;
      const y = 0.7 + rng() * 1.9;
      const z = -1.0 + rng() * 2.0;
      anim.rainData.push({ x, y, z, speed: 3.1 + rng() * 1.2 });
      rPos[i * 6] = x; rPos[i * 6 + 1] = y; rPos[i * 6 + 2] = z;
      rPos[i * 6 + 3] = x; rPos[i * 6 + 4] = y - 0.16; rPos[i * 6 + 5] = z;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    const rainLines = new THREE.LineSegments(rGeo, new THREE.LineBasicMaterial({
      color: 0x7dd3fc, transparent: true, opacity: 0.72, clippingPlanes, depthWrite: false,
    }));
    rainLines.visible = false;
    rainLines.userData.noRaycast = true;
    rootGroup.add(rainLines);
    anim.rainDrops = rainLines;
  }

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

    const roofTarget =
      typeof simState.roofOpen === "number"
        ? Math.max(0, Math.min(1, simState.roofOpen))
        : simState.roofOpen ? 1 : 0;
    const prevRoof = anim.roofProgress;
    anim.roofProgress += (roofTarget - anim.roofProgress) * Math.min(1, safeDt * 3.8);
    if (Math.abs(roofTarget - anim.roofProgress) < 0.001) anim.roofProgress = roofTarget;

    // Slide PE plastic canopy LEFT over the brown wood lid (-1.04m travel!)
    if (anim.roofSlideGroup) {
      anim.roofSlideGroup.position.x = -anim.roofProgress * 1.04;
    }
    const spin = (anim.roofProgress - prevRoof) * 24;
    if (anim.nemaPulley) anim.nemaPulley.rotation.z += spin;
    if (anim.beltRollerRight) anim.beltRollerRight.rotation.z += spin;

    // Gentle continuous cooling fan spin (speeds up when mist/roof active)
    if (anim.fanBlades) {
      anim.fanBlades.rotation.x += safeDt * (mistOn ? 14 : 6.5);
    }

    if (anim.limitOpenLed) {
      anim.limitOpenLed.emissiveIntensity = anim.roofProgress > 0.9 ? 2.1 + Math.sin(elapsed * 8) * 0.4 : 0.12;
    }
    if (anim.limitCloseLed) {
      anim.limitCloseLed.emissiveIntensity = anim.roofProgress < 0.1 ? 2.1 + Math.sin(elapsed * 8) * 0.4 : 0.12;
    }

    if (anim.rainDrops) {
      anim.rainDrops.visible = rainOn;
      if (rainOn) {
        const attr = anim.rainDrops.geometry.attributes.position;
        const arr = attr.array;
        const sheetMinX = bayLeft - anim.roofProgress * 1.04;
        const sheetMaxX = bayRight - anim.roofProgress * 1.04;
        for (let i = 0; i < anim.rainData.length; i++) {
          const d = anim.rainData[i];
          d.y -= d.speed * safeDt;
          const onSheet = d.z > -0.76 && d.z < 0.76 && d.x > sheetMinX && d.x < sheetMaxX;
          const onWood = d.z > -0.88 && d.z < 0.88 && d.x > elecLeft && d.x < elecRight;
          const floorY = onSheet ? railY + 0.06 : onWood ? topY + 0.05 : 0.69;
          if (d.y < floorY) d.y = 2.45 + (i % 7) * 0.07;
          arr[i * 6] = d.x; arr[i * 6 + 1] = d.y; arr[i * 6 + 2] = d.z;
          arr[i * 6 + 3] = d.x; arr[i * 6 + 4] = d.y - 0.16; arr[i * 6 + 5] = d.z;
        }
        attr.needsUpdate = true;
      }
    }
    if (anim.rainGlowMat) {
      anim.rainGlowMat.opacity = rainOn ? 0.34 + 0.14 * Math.sin(elapsed * 6) : 0;
    }

    if (anim.mistParticles) {
      anim.mistParticles.visible = mistOn;
      if (mistOn) {
        anim.mistParticles.material.opacity = 0.66;
        const attr = anim.mistParticles.geometry.attributes.position;
        const arr = attr.array;
        for (let i = 0; i < anim.mistData.length; i++) {
          const p = anim.mistData[i];
          p.life += p.speed * safeDt;
          if (p.life > 1) p.life -= 1;
          const t = p.life;
          arr[i * 3] = p.ox + p.dx * t * 1.2;
          arr[i * 3 + 1] = p.oy - t * 0.48;
          arr[i * 3 + 2] = p.oz + p.dz * t * 1.0;
        }
        attr.needsUpdate = true;
      }
    }
    if (anim.pumpGroup) {
      anim.pumpGroup.position.x = -0.02 + (mistOn ? Math.sin(elapsed * 55) * 0.004 : 0);
    }
    if (anim.waterVolume) {
      anim.waterVolume.scale.set(1, 1 + Math.sin(elapsed * (mistOn ? 7 : 1.6)) * (mistOn ? 0.02 : 0.006), 1);
    }
    for (let i = 0; i < anim.ulnLedMats.length; i++) {
      anim.ulnLedMats[i].emissiveIntensity = mistOn ? 1.6 + 0.7 * Math.sin(elapsed * 10 + i * 1.1) : 0.12;
    }

    const activeBand = Math.floor(elapsed * 1.8) % 3;
    for (let i = 0; i < anim.npkLeds.length; i++) {
      const isLit = npkOn && i === activeBand;
      anim.npkLeds[i].emissiveIntensity = isLit ? 3.2 : !npkOn ? 0.35 + 0.15 * Math.sin(elapsed * 1.5 + i) : 0.14;
      anim.npkBeams[i].opacity = isLit ? 0.42 + 0.16 * Math.sin(elapsed * 14) : npkOn ? 0.04 : 0.08;
    }

    if (anim.aiScanGroup && anim.aiReticle) {
      anim.aiScanGroup.userData.coneMat.opacity = aiCamOn ? 0.16 + 0.06 * Math.sin(elapsed * 5.2) : 0;
      anim.aiReticle.material.opacity = aiCamOn ? 0.85 : 0;
      if (aiCamOn) {
        const s = 0.96 + 0.10 * Math.sin(elapsed * 6);
        anim.aiReticle.scale.set(s, s, 1);
        anim.aiReticle.rotation.z = Math.PI / 4 + Math.sin(elapsed * 2.4) * 0.14;
      }
    }

    if (anim.voiceHalo) {
      anim.voiceHalo.emissiveIntensity = voiceOn ? 1.8 + 0.8 * Math.sin(elapsed * 7) : 0.45;
    }
    for (const r of anim.voiceRings) {
      r.mesh.visible = voiceOn;
      if (voiceOn) {
        const ph = (elapsed * 1.3 + r.phase) % 1;
        const sc = 0.65 + ph * 2.0;
        r.mesh.scale.set(sc, sc, 1);
        r.mesh.position.z = 0.19 + ph * 0.36;
        r.mat.opacity = (1 - ph) * 0.62;
      }
    }

    if (anim.soilParticles) {
      const attr = anim.soilParticles.geometry.attributes.position;
      const arr = attr.array;
      for (let i = 0; i < anim.soilParticleBase.length; i++) {
        const b = anim.soilParticleBase[i];
        arr[i * 3 + 1] = b.y + Math.sin(elapsed * 1.2 + b.ph) * 0.012;
      }
      attr.needsUpdate = true;
    }

    for (const p of anim.swayPlants) {
      const boost = mistOn || rainOn ? 1.8 : 1.0;
      p.group.rotation.z = Math.sin(elapsed * 1.35 + p.phase) * p.amp * boost;
      p.group.rotation.x = Math.cos(elapsed * 0.95 + p.phase) * p.amp * 0.6 * boost;
    }

    anim.oledTimer += safeDt;
    if (anim.oledTimer > 0.25) {
      anim.oledTimer = 0;
      dynamicTextures.oledScreen.draw({ elapsed, rain: rainOn, roofOpen: anim.roofProgress > 0.45, mist: mistOn });
      dynamicTextures.oledScreen.texture.needsUpdate = true;
    }
    anim.voiceTimer += safeDt;
    if (anim.voiceTimer > (voiceOn ? 0.06 : 0.22)) {
      anim.voiceTimer = 0;
      dynamicTextures.voiceTft.draw({ elapsed, voiceActive: voiceOn });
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
