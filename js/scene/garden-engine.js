/**
 * Garden3DEngine — Interactive CAD-grade WebGL Engine for Smart Garden 3D Lab.
 * Owns renderer, lighting, camera/OrbitControls, 4-plane clipping + laser helpers,
 * smooth system/sub explode animations + guide lines, raycasting with clip-plane
 * filtering, isolate ghost mode, hover/select 3D brackets, and NDHQ perf guards.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildSmartGardenModel } from "./garden-models.js?v=school1";

const CLIP_KEYS = ["x", "y", "z", "diagonal"];
const CLIP_COLORS = {
  x: 0x34d399,        // emerald
  y: 0x38bdf8,        // cyan
  z: 0xa3e635,        // lime
  diagonal: 0xfbbf24, // amber
};

const SQRT1_2 = Math.SQRT1_2;
const CLIP_AXES = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
  diagonal: new THREE.Vector3(SQRT1_2, 0, SQRT1_2),
};

const Z_FORWARD = new THREE.Vector3(0, 0, 1);
const FAR_CLIP_CONSTANT = 9999;
const CLIP_EPSILON = 0.005;

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

function easeOutCubic(t) {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function createDefaultClipState() {
  return {
    x: { enabled: false, value: 0, invert: false },
    y: { enabled: false, value: 0, invert: false },
    z: { enabled: false, value: 0, invert: false },
    diagonal: { enabled: false, value: 0, invert: false },
  };
}

/**
 * Compute min/max projection of an axis-aligned Box3 onto a unit axis vector.
 */
function projectBoxOntoAxis(box, axis) {
  const min = box.min;
  const max = box.max;
  let projMin = Infinity;
  let projMax = -Infinity;
  for (let ix = 0; ix < 2; ix++) {
    const x = ix ? max.x : min.x;
    for (let iy = 0; iy < 2; iy++) {
      const y = iy ? max.y : min.y;
      for (let iz = 0; iz < 2; iz++) {
        const z = iz ? max.z : min.z;
        const d = x * axis.x + y * axis.y + z * axis.z;
        if (d < projMin) projMin = d;
        if (d > projMax) projMax = d;
      }
    }
  }
  return { min: projMin, max: projMax };
}

/**
 * Check whether an object and all its ancestors are visible.
 */
function isEffectivelyVisible(obj) {
  let cur = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

/**
 * Resolve partId/subsystemId walking up parent chain if a child mesh lacks metadata.
 */
function resolvePartMeta(obj) {
  let cur = obj;
  while (cur) {
    if (cur.userData && cur.userData.partId) {
      return {
        partId: cur.userData.partId,
        subsystemId: cur.userData.subsystemId || null,
      };
    }
    cur = cur.parent;
  }
  return null;
}

/**
 * Build crisp 12-corner CAD bracket geometry normalized to [0..1] box, scaled via update.
 */
function createCornerBracketGeometry(unitLen = 0.22) {
  const p = [];
  const corners = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  for (const [cx, cy, cz] of corners) {
    const sx = cx === 0 ? unitLen : -unitLen;
    const sy = cy === 0 ? unitLen : -unitLen;
    const sz = cz === 0 ? unitLen : -unitLen;
    p.push(cx, cy, cz, cx + sx, cy, cz);
    p.push(cx, cy, cz, cx, cy + sy, cz);
    p.push(cx, cy, cz, cx, cy, cz + sz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  return geo;
}

export class Garden3DEngine {
  /**
   * @param {HTMLElement} containerEl
   * @param {{ onPartSelect?: Function, onPartHover?: Function, onStatsUpdate?: Function }} callbacks
   */
  constructor(containerEl, callbacks = {}) {
    if (!containerEl) {
      throw new Error("Garden3DEngine requires a valid container element.");
    }
    this.containerEl = containerEl;
    this.callbacks = {
      onPartSelect: typeof callbacks.onPartSelect === "function" ? callbacks.onPartSelect : () => {},
      onPartHover: typeof callbacks.onPartHover === "function" ? callbacks.onPartHover : () => {},
      onStatsUpdate: typeof callbacks.onStatsUpdate === "function" ? callbacks.onStatsUpdate : () => {},
    };

    // Motion & perf state
    this.prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.ecoMode = false;
    this.isDocHidden = typeof document !== "undefined" ? document.hidden : false;
    this.isInViewport = true;
    this.isPaused = false;
    this.disposed = false;
    this.initialized = false;

    // Scene core
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.pmremGenerator = null;
    this.envRT = null;
    this.keyLight = null;

    // Model & metadata
    this.model = null;
    this.modelBounds = new THREE.Box3(
      new THREE.Vector3(-2.4, 0, -1.5),
      new THREE.Vector3(2.4, 3.0, 1.5)
    );
    this.clipBounds = this.modelBounds.clone();
    this.clipRanges = {};
    this.defaultCamPos = new THREE.Vector3(5.6, 4.1, 6.2);
    this.defaultTarget = new THREE.Vector3(0, 1.05, 0);

    // 4 shared clipping planes (never re-created -> zero shader recompile!)
    this.clippingPlanes = CLIP_KEYS.map(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), FAR_CLIP_CONSTANT));
    this.clipState = createDefaultClipState();
    this.showClipHelpers = true;
    this.clipHelpersGroup = null;
    this.clipHelperMap = new Map();

    // Explode animation state
    this.targetSysExplode = 0;
    this.currentSysExplode = 0;
    this.targetSubExplode = 0;
    this.currentSubExplode = 0;
    this.partEntries = [];
    this.meshEntries = [];
    this.raycastTargets = [];
    this.guideLines = null;
    this.guideDots = null;
    this.guideLinePosArr = null;
    this.guideDotPosArr = null;

    // Selection / hover / isolate state
    this.selectedPartId = null;
    this.selectedSubsystemId = null;
    this.hoveredPartId = null;
    this.isolateMode = false;
    this.ghostMaterial = null;
    this.selectBracket = null;
    this.hoverBracket = null;
    this._selectBracketDirty = false;
    this._hoverBracketDirty = false;

    // Simulation state
    this.simState = {
      rain: false,
      roofOpen: false,
      mist: false,
      npkScan: true,
      aiCamScan: true,
      voiceActive: false,
    };
    this._roofShadowUntil = 0;

    // Camera fly-to tween
    this.camTween = null;

    // Reusable scratch math objects (zero GC pressure in loop)
    this._raycaster = new THREE.Raycaster();
    this._pointerNdc = new THREE.Vector2();
    this._tmpBox = new THREE.Box3();
    this._tmpBox2 = new THREE.Box3();
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();
    this._tmpVecC = new THREE.Vector3();
    this._tmpSize = new THREE.Vector3();
    this._tmpCenter = new THREE.Vector3();
    this._tmpSphere = new THREE.Sphere();
    this._pointerDownPos = { x: 0, y: 0 };
    this._isPointerDragging = false;
    this._activePointerId = null;
    this._resettingControls = false;
    this._hoverPending = { clientX: 0, clientY: 0, dirty: false };
    this._lastHoverPickTime = 0;
    this._canvasRect = null;
    this._canvasRectDirty = true;
    this._shadowDirty = true;
    this._lastShadowUpdate = 0;

    // Loop & telemetry
    this._rafId = 0;
    this._lastFrameTime = 0;
    this._elapsed = 0;
    this._lastRenderTime = 0;
    this._frameCount = 0;
    this._fpsWindowStart = 0;
    this._lastFps = 60;
    this._lastStatsEmit = 0;
    this._needsImmediateRender = false;

    // Observers & bound handlers
    this._resizeObserver = null;
    this._intersectionObserver = null;
    this._boundPointerMove = this._onPointerMove.bind(this);
    this._boundPointerDown = this._onPointerDown.bind(this);
    this._boundPointerUp = this._onPointerUp.bind(this);
    this._boundPointerCancel = this._onPointerCancel.bind(this);
    this._boundPointerLeave = this._onPointerLeave.bind(this);
    this._boundContextMenu = this._onContextMenu.bind(this);
    this._boundWindowBlur = this._onWindowBlur.bind(this);
    this._boundScroll = this._onScroll.bind(this);
    this._boundDblClick = this._onDoubleClick.bind(this);
    this._boundKeyDown = this._onKeyDown.bind(this);
    this._boundVisibilityChange = this._onVisibilityChange.bind(this);
    this._boundControlsStart = this._onControlsStart.bind(this);
    this._boundControlsChange = this._onControlsChange.bind(this);
    this._boundTick = this._tick.bind(this);
  }

  init() {
    if (this.initialized || this.disposed) return this;
    this.initialized = true;

    const width = Math.max(this.containerEl.clientWidth || 800, 1);
    const height = Math.max(this.containerEl.clientHeight || 540, 1);

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = !this.ecoMode;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(this._getTargetPixelRatio());
    this.renderer.setSize(width, height, false);

    const canvas = this.renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.outline = "none";
    canvas.style.position = "relative";
    canvas.style.zIndex = "0";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "Mô hình 3D tương tác Khu Vườn Thông Minh IoT và AI");
    this.containerEl.prepend(canvas);

    // Scene & Emerald Studio environment
    this.scene = new THREE.Scene();
    this.scene.background = null; // lets emerald glass/aurora background breathe through

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    if ("environmentIntensity" in this.scene) {
      this.scene.environmentIntensity = 0.46;
    }
    if (typeof roomEnv.dispose === "function") roomEnv.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.08, 120);
    this.camera.position.copy(this.defaultCamPos);

    // Controls (strict press-hold-drag orbit with snappy damping)
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.16;
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.9;
    this.controls.screenSpacePanning = true;
    this.controls.minDistance = 0.65;
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI * 0.96; // permit peeking underneath cutaways
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    this.controls.target.copy(this.defaultTarget);
    this.controls.addEventListener("start", this._boundControlsStart);
    this.controls.addEventListener("change", this._boundControlsChange);

    // Lighting rig
    this._setupLighting();

    // Build procedural 3D Smart Garden model sharing our 4 clipping planes
    this.model = buildSmartGardenModel({ clippingPlanes: this.clippingPlanes });
    if (!this.model || !this.model.rootGroup) {
      throw new Error("buildSmartGardenModel returned an invalid model object.");
    }
    this.scene.add(this.model.rootGroup);
    this.model.rootGroup.updateMatrixWorld(true);

    // Measure model bounds cleanly
    if (this.model.bounds && !this.model.bounds.isEmpty()) {
      this.modelBounds.copy(this.model.bounds);
    } else {
      this.modelBounds.setFromObject(this.model.rootGroup);
    }
    this._computeClipRanges();
    this._computeDefaultCamera();

    // Floor grid / emerald pedestal ring (transparent underneath so bottom cutaways stay clear)
    this._setupStudioFloor();

    // Shared ghost material for Isolate Mode (shares live clippingPlanes!)
    this.ghostMaterial = new THREE.MeshStandardMaterial({
      color: 0x1b4d3e,
      emissive: 0x0a291f,
      emissiveIntensity: 0.45,
      roughness: 0.75,
      metalness: 0.1,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      side: THREE.DoubleSide,
      clippingPlanes: this.clippingPlanes,
    });

    // Index parts & meshes for explode, isolate, brackets, and fast raycasting
    this._indexModelParts();

    // Explode guide lines & anchor dots
    this._setupExplodeGuides();

    // Laser cutting-plane frame helpers
    this._setupClipHelpers();
    this._syncClippingPlanes();

    // Selection & hover 3D CAD brackets
    this._setupSelectionBrackets();

    // Initial simulation pose
    if (typeof this.model.updateSimulation === "function") {
      this.model.updateSimulation(0.016, 0, this.simState);
    }

    // Bind events & observers
    this._canvasRect = canvas.getBoundingClientRect();
    this._canvasRectDirty = false;
    this._bindEvents(canvas);

    // Start loop
    this._lastFrameTime = performance.now();
    this._fpsWindowStart = this._lastFrameTime;
    this._lastStatsEmit = this._lastFrameTime;
    this._updatePauseState();
    if (!this.isPaused) {
      this._renderNow();
      this._startLoop();
    }

    return this;
  }

  _getTargetPixelRatio() {
    if (this.ecoMode) return 1;
    return Math.min(window.devicePixelRatio || 1, 1.5);
  }

  _setupLighting() {
    // Soft sky/emerald ground fill
    const hemi = new THREE.HemisphereLight(0xe4fdf0, 0x0c2419, 0.92);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    // Warm key light casting crisp soft shadows
    const key = new THREE.DirectionalLight(0xfff3dc, 2.25);
    key.position.set(5.4, 8.8, 6.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 26;
    const d = 5.4;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.00045;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 2.4;
    this.keyLight = key;
    this.scene.add(key);

    // Emerald rim light
    const rim = new THREE.DirectionalLight(0x34d399, 1.25);
    rim.position.set(-5.6, 4.4, -5.0);
    this.scene.add(rim);

    // Cyan cool fill light
    const fill = new THREE.DirectionalLight(0x38bdf8, 0.7);
    fill.position.set(-4.8, 3.0, 5.2);
    this.scene.add(fill);

    // Subtle underside bounce so cutaways underneath remain readable
    const bounce = new THREE.DirectionalLight(0x6ee7b7, 0.38);
    bounce.position.set(1.5, -5.5, 2.0);
    this.scene.add(bounce);
  }

  _setupStudioFloor() {
    const floorGroup = new THREE.Group();
    floorGroup.name = "studio-pedestal-floor";
    const floorY = Math.min(this.modelBounds.min.y, 0) - 0.014;
    floorGroup.position.y = floorY;

    // Shadow-only receiver (never blocks cutaways from underneath!)
    const shadowGeo = new THREE.PlaneGeometry(18, 18);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.ShadowMaterial({
      color: 0x020806,
      opacity: 0.34,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.receiveShadow = true;
    shadowPlane.renderOrder = -2;
    floorGroup.add(shadowPlane);

    // Subtle emerald grid lines matching #05110c / #34d399 CAD turntable aesthetic
    const size = 9.0;
    const step = 0.75;
    const half = size * 0.5;
    const gridPos = [];
    for (let v = -half; v <= half + 0.001; v += step) {
      gridPos.push(-half, 0, v, half, 0, v);
      gridPos.push(v, 0, -half, v, 0, half);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridPos, 3));
    const gridMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    });
    const grid = new THREE.LineSegments(gridGeo, gridMat);
    grid.renderOrder = -1;
    floorGroup.add(grid);

    // Concentric pedestal rings + delicate radial degree ticks
    const ringConfigs = [
      { inner: 3.18, outer: 3.22, color: 0x34d399, opacity: 0.32 },
      { inner: 3.56, outer: 3.58, color: 0xa3e635, opacity: 0.18 },
      { inner: 4.12, outer: 4.135, color: 0x38bdf8, opacity: 0.14 },
    ];
    for (const rc of ringConfigs) {
      const rGeo = new THREE.RingGeometry(rc.inner, rc.outer, 96);
      rGeo.rotateX(-Math.PI / 2);
      const rMat = new THREE.MeshBasicMaterial({
        color: rc.color,
        transparent: true,
        opacity: rc.opacity,
        side: THREE.FrontSide, // invisible when looking up from underneath!
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.position.y = 0.002;
      floorGroup.add(rMesh);
    }

    // Radial compass tick marks
    const tickPos = [];
    const tickCount = 72;
    for (let i = 0; i < tickCount; i++) {
      const angle = (i / tickCount) * Math.PI * 2;
      const major = i % 6 === 0;
      const r0 = major ? 3.26 : 3.31;
      const r1 = major ? 3.50 : 3.40;
      tickPos.push(
        Math.cos(angle) * r0, 0.003, Math.sin(angle) * r0,
        Math.cos(angle) * r1, 0.003, Math.sin(angle) * r1
      );
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute("position", new THREE.Float32BufferAttribute(tickPos, 3));
    const tickMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    floorGroup.add(new THREE.LineSegments(tickGeo, tickMat));

    this.scene.add(floorGroup);
  }

  _computeClipRanges() {
    this.clipBounds.copy(this.modelBounds).expandByScalar(0.22);
    for (const key of CLIP_KEYS) {
      const axis = CLIP_AXES[key];
      const proj = projectBoxOntoAxis(this.clipBounds, axis);
      this.clipRanges[key] = {
        min: proj.min,
        max: proj.max,
        span: Math.max(proj.max - proj.min, 0.5),
      };
    }
  }

  _computeDefaultCamera() {
    this.modelBounds.getCenter(this._tmpCenter);
    this.modelBounds.getSize(this._tmpSize);
    this.modelBounds.getBoundingSphere(this._tmpSphere);

    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(this.camera.aspect || 1.4, 0.5);
    const vDist = this._tmpSphere.radius / Math.sin(fovRad * 0.5);
    const hFov = 2 * Math.atan(Math.tan(fovRad * 0.5) * aspect);
    const hDist = this._tmpSphere.radius / Math.sin(hFov * 0.5);
    const dist = clamp(Math.max(vDist, hDist) * 0.92, 4.6, 12.0);

    // Classic hero 3/4 view showing front soil face, roof, main box, NPK chamber, camera, and voice kiosk
    const dir = new THREE.Vector3(0.68, 0.52, 0.92).normalize();
    this.defaultTarget.copy(this._tmpCenter);
    this.defaultTarget.y = Math.max(this._tmpCenter.y - 0.08, 0.72);
    this.defaultCamPos.copy(this.defaultTarget).addScaledVector(dir, dist);

    this.camera.position.copy(this.defaultCamPos);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
  }

  _indexModelParts() {
    this.partEntries = [];
    this.meshEntries = [];
    this.raycastTargets = [];

    const partMap = this.model.partMap || new Map();
    const seenMeshes = new Set();

    partMap.forEach((obj, partId) => {
      if (!obj) return;
      const subsystemId = obj.userData?.subsystemId || null;
      const basePosition = obj.userData?.basePosition
        ? obj.userData.basePosition.clone()
        : obj.position.clone();
      const systemExplodeVec = obj.userData?.systemExplodeVec
        ? obj.userData.systemExplodeVec.clone()
        : new THREE.Vector3();
      const subExplodeVec = obj.userData?.subExplodeVec
        ? obj.userData.subExplodeVec.clone()
        : new THREE.Vector3();

      // Store normalized vectors back on userData just in case
      obj.userData.partId = partId;
      obj.userData.basePosition = basePosition.clone();

      const partMeshes = [];
      obj.traverse((child) => {
        if (!child.isMesh) return;
        if (seenMeshes.has(child)) return;
        seenMeshes.add(child);

        // Ensure descendant metadata for rock-solid raycasting
        child.userData.partId = child.userData.partId || partId;
        child.userData.subsystemId = child.userData.subsystemId || subsystemId;

        const origMat = child.material;
        const entry = {
          mesh: child,
          partId: child.userData.partId,
          subsystemId: child.userData.subsystemId,
          origMaterial: origMat,
          origCastShadow: child.castShadow,
          origReceiveShadow: child.receiveShadow,
          isGhosted: false,
        };
        this.meshEntries.push(entry);
        partMeshes.push(entry);

        // Skip ultra-transparent VFX cones/mist/rain from raycast targets
        const matOpacity = Array.isArray(origMat)
          ? Math.max(...origMat.map((m) => (m?.transparent ? m.opacity : 1)))
          : origMat?.transparent
          ? origMat.opacity
          : 1;
        if (!child.userData.noRaycast && matOpacity >= 0.14) {
          this.raycastTargets.push(child);
        }
      });

      this.partEntries.push({
        partId,
        subsystemId,
        object: obj,
        basePosition,
        systemExplodeVec,
        subExplodeVec,
        meshes: partMeshes,
      });
    });

    // Also ensure any loose raycastable garden mesh inside rootGroup still gets captured
    this.model.rootGroup.traverse((child) => {
      if (!child.isMesh || seenMeshes.has(child)) return;
      const meta = resolvePartMeta(child);
      if (!meta) return;
      seenMeshes.add(child);
      const entry = {
        mesh: child,
        partId: meta.partId,
        subsystemId: meta.subsystemId,
        origMaterial: child.material,
        origCastShadow: child.castShadow,
        origReceiveShadow: child.receiveShadow,
        isGhosted: false,
      };
      this.meshEntries.push(entry);
      if (!child.userData.noRaycast) {
        this.raycastTargets.push(child);
      }
    });
  }

  _setupExplodeGuides() {
    const count = this.partEntries.length;
    if (count === 0) return;

    this.guideLinePosArr = new Float32Array(count * 2 * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.BufferAttribute(this.guideLinePosArr, 3));
    const lineMat = new THREE.LineDashedMaterial({
      color: 0x34d399,
      dashSize: 0.085,
      gapSize: 0.055,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.guideLines = new THREE.LineSegments(lineGeo, lineMat);
    this.guideLines.visible = false;
    this.guideLines.frustumCulled = false;
    this.guideLines.renderOrder = 3;
    this.scene.add(this.guideLines);

    // Subtle anchor dots at each part's base position
    this.guideDotPosArr = new Float32Array(count * 3);
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute("position", new THREE.BufferAttribute(this.guideDotPosArr, 3));
    const dotMat = new THREE.PointsMaterial({
      color: 0xa3e635,
      size: 0.06,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.guideDots = new THREE.Points(dotGeo, dotMat);
    this.guideDots.visible = false;
    this.guideDots.frustumCulled = false;
    this.guideDots.renderOrder = 4;
    this.scene.add(this.guideDots);
  }

  _setupClipHelpers() {
    this.clipHelpersGroup = new THREE.Group();
    this.clipHelpersGroup.name = "clip-plane-laser-helpers";
    this.scene.add(this.clipHelpersGroup);

    const size = this.clipBounds.getSize(new THREE.Vector3());
    const dims = {
      x: [size.z + 0.35, size.y + 0.35],
      y: [size.x + 0.35, size.z + 0.35],
      z: [size.x + 0.35, size.y + 0.35],
      diagonal: [Math.hypot(size.x, size.z) + 0.35, size.y + 0.35],
    };

    for (const key of CLIP_KEYS) {
      const [w, h] = dims[key];
      const hw = w * 0.5;
      const hh = h * 0.5;
      const color = CLIP_COLORS[key];

      const group = new THREE.Group();
      group.name = `clip-helper-${key}`;
      group.visible = false;

      // Orient local +Z along the axis normal
      group.quaternion.setFromUnitVectors(Z_FORWARD, CLIP_AXES[key]);

      // Translucent laser sheet (no clippingPlanes passed -> never clips itself!)
      const planeGeo = new THREE.PlaneGeometry(w, h);
      const planeMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sheet = new THREE.Mesh(planeGeo, planeMat);
      sheet.renderOrder = 6;
      group.add(sheet);

      // Glowing outer border frame
      const borderPts = [
        -hw, -hh, 0,
        hw, -hh, 0,
        hw, hh, 0,
        -hw, hh, 0,
      ];
      const borderGeo = new THREE.BufferGeometry();
      borderGeo.setAttribute("position", new THREE.Float32BufferAttribute(borderPts, 3));
      const borderMat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      });
      const border = new THREE.LineLoop(borderGeo, borderMat);
      border.renderOrder = 7;
      group.add(border);

      // Subtle CAD corner ticks + center hairline crosshair
      const cornerLen = Math.min(w, h) * 0.09;
      const extraPts = [
        // inner ticks near corners
        -hw, -hh + cornerLen, 0, -hw + cornerLen, -hh + cornerLen, 0,
        hw, -hh + cornerLen, 0, hw - cornerLen, -hh + cornerLen, 0,
        -hw, hh - cornerLen, 0, -hw + cornerLen, hh - cornerLen, 0,
        hw, hh - cornerLen, 0, hw - cornerLen, hh - cornerLen, 0,
        // subtle dashed-feel crosshair at midpoints
        -hw * 0.14, 0, 0, hw * 0.14, 0, 0,
        0, -hh * 0.14, 0, 0, hh * 0.14, 0,
      ];
      const extraGeo = new THREE.BufferGeometry();
      extraGeo.setAttribute("position", new THREE.Float32BufferAttribute(extraPts, 3));
      const extraMat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const extra = new THREE.LineSegments(extraGeo, extraMat);
      extra.renderOrder = 7;
      group.add(extra);

      // Subtle normal arrow indicating the KEPT side
      const arrowPts = [
        0, 0, 0, 0, 0, -0.32,
        0, 0, -0.32, -0.08, 0, -0.22,
        0, 0, -0.32, 0.08, 0, -0.22,
      ];
      const arrowGeo = new THREE.BufferGeometry();
      arrowGeo.setAttribute("position", new THREE.Float32BufferAttribute(arrowPts, 3));
      const arrowMat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const keptArrow = new THREE.LineSegments(arrowGeo, arrowMat);
      keptArrow.renderOrder = 8;
      group.add(keptArrow);

      this.clipHelpersGroup.add(group);
      this.clipHelperMap.set(key, { group, keptArrow });
    }
  }

  _setupSelectionBrackets() {
    const selGeo = createCornerBracketGeometry(0.24);
    const selMat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.95,
      depthTest: false,
      depthWrite: false,
    });
    this.selectBracket = new THREE.LineSegments(selGeo, selMat);
    this.selectBracket.visible = false;
    this.selectBracket.renderOrder = 10;
    this.selectBracket.frustumCulled = false;
    this.scene.add(this.selectBracket);

    const hovGeo = createCornerBracketGeometry(0.18);
    const hovMat = new THREE.LineBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.7,
      depthTest: false,
      depthWrite: false,
    });
    this.hoverBracket = new THREE.LineSegments(hovGeo, hovMat);
    this.hoverBracket.visible = false;
    this.hoverBracket.renderOrder = 9;
    this.hoverBracket.frustumCulled = false;
    this.scene.add(this.hoverBracket);
  }

  _syncClippingPlanes() {
    const center = this.clipBounds.getCenter(this._tmpCenter);

    CLIP_KEYS.forEach((key, idx) => {
      const plane = this.clippingPlanes[idx];
      const state = this.clipState[key];
      const axis = CLIP_AXES[key];
      const range = this.clipRanges[key];
      const helperObj = this.clipHelperMap.get(key);

      if (!state || !state.enabled) {
        // Push plane far outside model bounds without removing from array (zero shader recompile!)
        plane.normal.copy(axis).negate();
        plane.constant = FAR_CLIP_CONSTANT;
        if (helperObj) helperObj.group.visible = false;
        return;
      }

      const normVal = clamp(Number.isFinite(state.value) ? state.value : 0, -1, 1);
      const cutCoord = THREE.MathUtils.lerp(range.min, range.max, (normVal + 1) * 0.5);

      if (state.invert) {
        // Keep dot(axis, p) >= cutCoord  <=>  axis·p - cutCoord >= 0
        plane.normal.copy(axis);
        plane.constant = -cutCoord;
      } else {
        // Keep dot(axis, p) <= cutCoord  <=>  -axis·p + cutCoord >= 0
        plane.normal.copy(axis).negate();
        plane.constant = cutCoord;
      }

      if (helperObj) {
        const show = Boolean(this.showClipHelpers);
        helperObj.group.visible = show;
        if (show) {
          const centerOnAxis = center.dot(axis);
          helperObj.group.position
            .copy(center)
            .addScaledVector(axis, cutCoord - centerOnAxis);
          // Point kept-side indicator arrow toward the kept half-space
          helperObj.keptArrow.scale.z = state.invert ? -1 : 1;
        }
      }
    });

    this._shadowDirty = true;
    this._needsImmediateRender = true;
  }

  _applyExplodeTransforms(forceGuideUpdate = false) {
    const sys = this.currentSysExplode;
    const sub = this.currentSubExplode;
    const showGuides = sys > 0.02 || sub > 0.02;

    if (this.partEntries.length === 0) return;

    let idx = 0;
    let movedAny = false;

    for (const entry of this.partEntries) {
      const targetPos = this._tmpVecA
        .copy(entry.basePosition)
        .addScaledVector(entry.systemExplodeVec, sys)
        .addScaledVector(entry.subExplodeVec, sub);

      if (entry.object.position.distanceToSquared(targetPos) > 1e-9) {
        entry.object.position.copy(targetPos);
        movedAny = true;
      }

      if (showGuides && this.guideLinePosArr && this.guideDotPosArr) {
        const parent = entry.object.parent;
        const baseWorld = this._tmpVecB.copy(entry.basePosition);
        const curWorld = this._tmpVecC.copy(entry.object.position);
        if (parent) {
          parent.localToWorld(baseWorld);
          parent.localToWorld(curWorld);
        }

        const lOff = idx * 6;
        this.guideLinePosArr[lOff] = baseWorld.x;
        this.guideLinePosArr[lOff + 1] = baseWorld.y;
        this.guideLinePosArr[lOff + 2] = baseWorld.z;
        this.guideLinePosArr[lOff + 3] = curWorld.x;
        this.guideLinePosArr[lOff + 4] = curWorld.y;
        this.guideLinePosArr[lOff + 5] = curWorld.z;

        const dOff = idx * 3;
        this.guideDotPosArr[dOff] = baseWorld.x;
        this.guideDotPosArr[dOff + 1] = baseWorld.y;
        this.guideDotPosArr[dOff + 2] = baseWorld.z;
      }
      idx++;
    }

    if (movedAny) {
      this.model.rootGroup.updateMatrixWorld(true);
    }

    if (this.guideLines) {
      this.guideLines.visible = showGuides;
      if (showGuides && (movedAny || forceGuideUpdate)) {
        this.guideLines.geometry.attributes.position.needsUpdate = true;
        this.guideLines.computeLineDistances();
      }
    }
    if (this.guideDots) {
      this.guideDots.visible = showGuides;
      if (showGuides && (movedAny || forceGuideUpdate)) {
        this.guideDots.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  _applyIsolateMaterials() {
    const activePart = this.selectedPartId;
    const activeSub = this.selectedSubsystemId;
    const isolating = this.isolateMode && Boolean(activePart || activeSub);

    for (const entry of this.meshEntries) {
      const keepSolid = !isolating
        ? true
        : activePart
        ? entry.partId === activePart
        : entry.subsystemId === activeSub;

      if (keepSolid && entry.isGhosted) {
        entry.mesh.material = entry.origMaterial;
        entry.mesh.castShadow = entry.origCastShadow;
        entry.mesh.receiveShadow = entry.origReceiveShadow;
        entry.isGhosted = false;
      } else if (!keepSolid && !entry.isGhosted) {
        entry.mesh.material = this.ghostMaterial;
        entry.mesh.castShadow = false;
        entry.mesh.receiveShadow = false;
        entry.isGhosted = true;
      }
    }

    this._needsImmediateRender = true;
  }

  _computeTargetBox(partId, subsystemId) {
    this._tmpBox.makeEmpty();
    if (!this.model) return null;

    if (partId && this.model.partMap?.has(partId)) {
      const obj = this.model.partMap.get(partId);
      obj.updateWorldMatrix(true, true);
      this._tmpBox.setFromObject(obj);
    } else if (subsystemId && this.model.subsystemGroups?.has(subsystemId)) {
      const grp = this.model.subsystemGroups.get(subsystemId);
      grp.updateWorldMatrix(true, true);
      this._tmpBox.setFromObject(grp);
    } else if (subsystemId) {
      for (const entry of this.partEntries) {
        if (entry.subsystemId !== subsystemId) continue;
        entry.object.updateWorldMatrix(true, true);
        this._tmpBox2.setFromObject(entry.object);
        this._tmpBox.union(this._tmpBox2);
      }
    }

    if (this._tmpBox.isEmpty()) return null;
    return this._tmpBox;
  }

  _updateBracketTransform(bracket, partId, subsystemId, pad = 0.035) {
    if (!bracket) return;
    if (!partId && !subsystemId) {
      bracket.visible = false;
      return;
    }
    const box = this._computeTargetBox(partId, subsystemId);
    if (!box) {
      bracket.visible = false;
      return;
    }
    box.expandByScalar(pad);
    box.getSize(this._tmpSize);
    // Avoid zero-thickness collapse
    const sx = Math.max(this._tmpSize.x, 0.06);
    const sy = Math.max(this._tmpSize.y, 0.06);
    const sz = Math.max(this._tmpSize.z, 0.06);
    bracket.position.copy(box.min);
    bracket.scale.set(sx, sy, sz);
    bracket.visible = true;
  }

  _flyToBox(box, distanceMultiplier = 2.0) {
    if (!box || box.isEmpty()) return;
    box.getCenter(this._tmpCenter);
    box.getBoundingSphere(this._tmpSphere);

    const explodeBoost =
      this.targetSysExplode > 0.2 || this.targetSubExplode > 0.2 ? 0.3 : 0;
    const mult = distanceMultiplier + explodeBoost;

    const radius = Math.max(this._tmpSphere.radius, 0.18);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(this.camera.aspect || 1.2, 0.45);
    const hFovRad = 2 * Math.atan(Math.tan(fovRad * 0.5) * aspect);

    const vDist = radius / Math.sin(fovRad * 0.5);
    const hDist = radius / Math.sin(hFovRad * 0.5);
    const dist = clamp(Math.max(vDist, hDist) * mult, 1.05, 16.0);

    // Keep user's general azimuth, ensure slight comfortable elevation
    const dir = this._tmpVecA.copy(this.camera.position).sub(this.controls.target);
    if (dir.lengthSq() < 0.001) {
      dir.set(0.7, 0.55, 0.9);
    }
    dir.normalize();
    if (dir.y < 0.18 && dir.y > -0.15) {
      dir.y = 0.34;
      dir.normalize();
    }

    const endTarget = this._tmpCenter.clone();
    const endPos = endTarget.clone().addScaledVector(dir, dist);
    this._startCameraTween(endPos, endTarget, this.prefersReducedMotion ? 0.14 : 0.68);
  }

  _startCameraTween(endPos, endTarget, duration = 0.68) {
    this.camTween = {
      startPos: this.camera.position.clone(),
      endPos: endPos.clone(),
      startTarget: this.controls.target.clone(),
      endTarget: endTarget.clone(),
      elapsed: 0,
      duration: Math.max(duration, 0.05),
    };
    this._needsImmediateRender = true;
  }

  _updateCameraTween(dt) {
    if (!this.camTween) return;
    this.camTween.elapsed += dt;
    const rawT = clamp(this.camTween.elapsed / this.camTween.duration, 0, 1);
    const t = easeOutCubic(rawT);

    this.camera.position.lerpVectors(this.camTween.startPos, this.camTween.endPos, t);
    this.controls.target.lerpVectors(this.camTween.startTarget, this.camTween.endTarget, t);

    if (rawT >= 1) {
      this.camTween = null;
    }
  }

  // ---- Raycasting with active clipping-plane filter ----

  _getCanvasRect() {
    const canvas = this.renderer?.domElement;
    if (!canvas) return null;
    if (this._canvasRectDirty || !this._canvasRect) {
      this._canvasRect = canvas.getBoundingClientRect();
      this._canvasRectDirty = false;
    }
    return this._canvasRect;
  }

  _endDragging(resetControls = false) {
    const wasDragging = this._isPointerDragging;
    const prevPointerId = this._activePointerId;
    this._isPointerDragging = false;
    this._activePointerId = null;

    const canvas = this.renderer?.domElement;
    if (canvas) {
      canvas.style.cursor = this.hoveredPartId ? "pointer" : "grab";
    }

    if (resetControls && this.controls && !this._resettingControls) {
      this._resettingControls = true;
      try {
        // Force OrbitControls to detach its internal pointermove listener and reset STATE -> NONE
        this.controls.enabled = false;
        if (canvas && prevPointerId !== null && typeof PointerEvent === "function") {
          canvas.dispatchEvent(
            new PointerEvent("pointerup", { pointerId: prevPointerId, bubbles: false })
          );
        }
        this.controls.enabled = true;
      } finally {
        this._resettingControls = false;
      }
    }
    return wasDragging;
  }

  _pickPartAtClientPos(clientX, clientY) {
    if (this.signalFrame) return null;
    const canvas = this.renderer?.domElement;
    if (!canvas || !this.camera || this.raycastTargets.length === 0) return null;

    const rect = this._getCanvasRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;

    this._pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this._raycaster.setFromCamera(this._pointerNdc, this.camera);
    const hits = this._raycaster.intersectObjects(this.raycastTargets, false);

    const isolating = this.isolateMode && Boolean(this.selectedPartId || this.selectedSubsystemId);

    for (const hit of hits) {
      const obj = hit.object;
      if (!isEffectivelyVisible(obj)) continue;

      // Ignore ghosted shells in Isolate Mode so clicks pierce straight through to focused internals
      if (isolating && obj.material === this.ghostMaterial) continue;

      // Critical cutaway check: ignore triangles clipped away by any active clipping plane
      let clippedOut = false;
      for (let i = 0; i < this.clippingPlanes.length; i++) {
        if (this.clippingPlanes[i].distanceToPoint(hit.point) < -CLIP_EPSILON) {
          clippedOut = true;
          break;
        }
      }
      if (clippedOut) continue;

      const meta = resolvePartMeta(obj);
      if (meta) {
        return {
          partId: meta.partId,
          subsystemId: meta.subsystemId,
          point: hit.point,
          screenPos: {
            x: clientX - rect.left,
            y: clientY - rect.top,
            clientX,
            clientY,
          },
        };
      }
    }
    return null;
  }

  // ---- Event binding & handlers ----

  _bindEvents(canvas) {
    canvas.addEventListener("pointermove", this._boundPointerMove, { passive: true });
    canvas.addEventListener("pointerdown", this._boundPointerDown, { passive: true });
    canvas.addEventListener("pointerup", this._boundPointerUp, { passive: true });
    canvas.addEventListener("pointercancel", this._boundPointerCancel, { passive: true });
    canvas.addEventListener("lostpointercapture", this._boundPointerCancel, { passive: true });
    canvas.addEventListener("pointerleave", this._boundPointerLeave, { passive: true });
    canvas.addEventListener("contextmenu", this._boundContextMenu);
    canvas.addEventListener("dblclick", this._boundDblClick);
    window.addEventListener("pointerup", this._boundPointerUp, { passive: true });
    window.addEventListener("pointercancel", this._boundPointerCancel, { passive: true });
    window.addEventListener("blur", this._boundWindowBlur);
    window.addEventListener("scroll", this._boundScroll, { passive: true });
    window.addEventListener("keydown", this._boundKeyDown);
    document.addEventListener("visibilitychange", this._boundVisibilityChange);

    if (typeof ResizeObserver !== "undefined") {
      this._resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.max(Math.floor(entry.contentRect.width), 1);
          const h = Math.max(Math.floor(entry.contentRect.height), 1);
          this._handleResize(w, h);
        }
      });
      this._resizeObserver.observe(this.containerEl);
    }

    if (typeof IntersectionObserver !== "undefined") {
      this._intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            this.isInViewport = entry.isIntersecting;
          }
          this._updatePauseState();
        },
        { threshold: 0.01 }
      );
      this._intersectionObserver.observe(this.containerEl);
    }
  }

  _handleResize(width, height) {
    if (!this.renderer || !this.camera || this.disposed) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this._getTargetPixelRatio());
    this.renderer.setSize(width, height, false);
    this._canvasRectDirty = true;
    this._needsImmediateRender = true;
    if (!this.isPaused) {
      this._renderNow();
    }
  }

  _onPointerMove(ev) {
    if (this.disposed || this.isPaused) return;

    // Fail-safe stuck-drag guard: mouse hover with zero buttons pressed must NEVER rotate!
    if (ev.pointerType === "mouse" && ev.buttons === 0) {
      if (this._isPointerDragging) {
        this._endDragging(true);
      }
      // Queue deferred hover raycast (never run synchronously inside pointermove!)
      this._hoverPending.clientX = ev.clientX;
      this._hoverPending.clientY = ev.clientY;
      this._hoverPending.dirty = true;
      return;
    }

    // While dragging or holding any mouse button, suppress hover picking completely
    this._hoverPending.dirty = false;
  }

  _onPointerDown(ev) {
    if (this.disposed) return;
    this._pointerDownPos.x = ev.clientX;
    this._pointerDownPos.y = ev.clientY;
    this._isPointerDragging = true;
    this._activePointerId = ev.pointerId ?? null;
    this._hoverPending.dirty = false;

    // Immediately clear hover state/bracket for zero overhead during drag
    if (this.hoveredPartId !== null) {
      this.hoveredPartId = null;
      this._hoverBracketDirty = true;
      if (this.hoverBracket) this.hoverBracket.visible = false;
      this.callbacks.onPartHover(null, null);
    }

    const canvas = this.renderer?.domElement;
    if (canvas && ev.button === 0) canvas.style.cursor = "grabbing";
  }

  _onPointerUp(ev) {
    if (this.disposed || this._resettingControls) return;
    if (
      this._activePointerId !== null &&
      ev.pointerId !== undefined &&
      ev.pointerId !== this._activePointerId
    ) {
      return;
    }

    const wasDragging = this._endDragging(false);
    if (!wasDragging) return;

    const canvas = this.renderer?.domElement;
    if (ev.target !== canvas || ev.button !== 0) return;

    // Only treat as a click if pointer moved < 6px
    const dx = ev.clientX - this._pointerDownPos.x;
    const dy = ev.clientY - this._pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return;

    const hit = this._pickPartAtClientPos(ev.clientX, ev.clientY);
    if (hit) {
      this.selectPart(hit.partId, { isolate: this.isolateMode, flyTo: false });
      this.callbacks.onPartSelect(hit.partId, hit.subsystemId);
    }
  }

  _onPointerCancel() {
    this._hoverPending.dirty = false;
    this._endDragging(true);
  }

  _onContextMenu() {
    this._hoverPending.dirty = false;
    this._endDragging(true);
  }

  _onWindowBlur() {
    this._hoverPending.dirty = false;
    this._endDragging(true);
  }

  _onScroll() {
    this._canvasRectDirty = true;
  }

  _onPointerLeave() {
    this._hoverPending.dirty = false;
    if (this.hoveredPartId !== null) {
      this.hoveredPartId = null;
      this._hoverBracketDirty = true;
      if (this.hoverBracket) this.hoverBracket.visible = false;
      this._needsImmediateRender = true;
      this.callbacks.onPartHover(null, null);
    }
  }

  _onDoubleClick(ev) {
    if (this.signalFrame) return;
    const hit = this._pickPartAtClientPos(ev.clientX, ev.clientY);
    if (hit) {
      this.selectPart(hit.partId, { isolate: this.isolateMode, flyTo: true });
      this.callbacks.onPartSelect(hit.partId, hit.subsystemId);
    } else {
      this.resetView();
    }
  }

  _onKeyDown(ev) {
    if (this.disposed || this.isPaused) return;
    const tag = ev.target?.tagName?.toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || ev.target?.isContentEditable) {
      return;
    }
    if ((ev.key === "r" || ev.key === "R") && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      this.resetView();
    }
  }

  _onVisibilityChange() {
    this.isDocHidden = document.hidden;
    this._updatePauseState();
  }

  _onControlsStart() {
    // Only allow drag cancel when user genuinely holds a pointer/wheel interaction
    this.camTween = null;
  }

  _onControlsChange() {
    this._needsImmediateRender = true;
  }

  _updatePauseState() {
    const shouldPause = this.disposed || this.isDocHidden || !this.isInViewport;
    if (shouldPause === this.isPaused) return;
    this.isPaused = shouldPause;

    if (this.isPaused) {
      this._stopLoop();
      this._emitStats(performance.now());
    } else {
      this._lastFrameTime = performance.now();
      this._fpsWindowStart = this._lastFrameTime;
      this._frameCount = 0;
      this._startLoop();
      this._emitStats(this._lastFrameTime);
    }
  }

  _startLoop() {
    if (this._rafId || this.disposed || this.isPaused) return;
    this._rafId = requestAnimationFrame(this._boundTick);
  }

  _stopLoop() {
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
  }

  _renderNow() {
    if (!this.renderer || !this.scene || !this.camera) return;
    this.renderer.render(this.scene, this.camera);
    this._lastRenderTime = performance.now();
    this._needsImmediateRender = false;
  }

  _emitStats(now) {
    if (!this.renderer) return;
    const info = this.renderer.info;
    this.callbacks.onStatsUpdate({
      fps: this.isPaused ? 0 : Math.round(this._lastFps),
      drawCalls: info?.render?.calls ?? 0,
      triangles: info?.render?.triangles ?? 0,
      ecoMode: this.ecoMode,
      paused: this.isPaused,
    });
    this._lastStatsEmit = now;
  }

  _tick(now) {
    this._rafId = 0;
    if (this.disposed || this.isPaused) return;

    this._rafId = requestAnimationFrame(this._boundTick);

    // Eco mode caps animation cadence to ~30fps unless user interacted or state changed
    const minFrameGap = this.ecoMode ? 32 : 0;
    if (minFrameGap > 0 && !this._needsImmediateRender && now - this._lastRenderTime < minFrameGap) {
      return;
    }

    const rawDt = (now - this._lastFrameTime) * 0.001;
    const dt = clamp(rawDt, 0.001, 0.05);
    this._lastFrameTime = now;
    this._elapsed += dt;

    // Smoothly damp explode factors
    const explodeLerp = this.prefersReducedMotion ? 1 : 1 - Math.exp(-9.0 * dt);
    const prevSys = this.currentSysExplode;
    const prevSub = this.currentSubExplode;
    this.currentSysExplode = THREE.MathUtils.lerp(this.currentSysExplode, this.targetSysExplode, explodeLerp);
    this.currentSubExplode = THREE.MathUtils.lerp(this.currentSubExplode, this.targetSubExplode, explodeLerp);
    if (Math.abs(this.currentSysExplode - this.targetSysExplode) < 0.0005) {
      this.currentSysExplode = this.targetSysExplode;
    }
    if (Math.abs(this.currentSubExplode - this.targetSubExplode) < 0.0005) {
      this.currentSubExplode = this.targetSubExplode;
    }
    const explodeChanged = prevSys !== this.currentSysExplode || prevSub !== this.currentSubExplode;
    this._applyExplodeTransforms(explodeChanged);
    if (explodeChanged) {
      this._selectBracketDirty = true;
      this._hoverBracketDirty = true;
      this._shadowDirty = true;
    }

    // Update model procedural simulation (reduced-motion slows ambient animations nicely)
    if (typeof this.model?.updateSimulation === "function") {
      const simDt = this.prefersReducedMotion ? dt * 0.35 : dt;
      const simElapsed = this.prefersReducedMotion ? this._elapsed * 0.35 : this._elapsed;
      this.model.updateSimulation(simDt, simElapsed, this.simState);
    }

    // Deferred hover raycast (at most every 90ms, never while dragging or tweening)
    if (
      this._hoverPending.dirty &&
      !this._isPointerDragging &&
      !this.camTween &&
      now - this._lastHoverPickTime >= 90
    ) {
      this._hoverPending.dirty = false;
      this._lastHoverPickTime = now;
      const hit = this._pickPartAtClientPos(
        this._hoverPending.clientX,
        this._hoverPending.clientY
      );
      const canvas = this.renderer?.domElement;
      if (hit) {
        if (canvas) canvas.style.cursor = "pointer";
        if (hit.partId !== this.hoveredPartId) {
          this.hoveredPartId = hit.partId;
          this._hoverBracketDirty = true;
          this._needsImmediateRender = true;
        }
        this.callbacks.onPartHover(hit.partId, hit.screenPos);
      } else {
        if (canvas) canvas.style.cursor = "grab";
        if (this.hoveredPartId !== null) {
          this.hoveredPartId = null;
          this._hoverBracketDirty = true;
          this._needsImmediateRender = true;
          this.callbacks.onPartHover(null, null);
        }
      }
    }

    // Recompute 3D bracket bounding boxes ONLY when dirty (never per-frame while orbiting!)
    if (this._selectBracketDirty) {
      this._selectBracketDirty = false;
      if (this.selectedPartId || this.selectedSubsystemId) {
        this._updateBracketTransform(
          this.selectBracket,
          this.selectedPartId,
          this.selectedSubsystemId,
          0.04
        );
      } else if (this.selectBracket) {
        this.selectBracket.visible = false;
      }
    }
    if (
      !this._isPointerDragging &&
      (this.selectedPartId || this.selectedSubsystemId) &&
      this.selectBracket &&
      !this.prefersReducedMotion
    ) {
      this.selectBracket.material.opacity = 0.72 + Math.sin(this._elapsed * 4.2) * 0.24;
    }

    if (!this._isPointerDragging && this._hoverBracketDirty) {
      this._hoverBracketDirty = false;
      if (this.hoveredPartId && this.hoveredPartId !== this.selectedPartId) {
        this._updateBracketTransform(this.hoverBracket, this.hoveredPartId, null, 0.025);
      } else if (this.hoverBracket) {
        this.hoverBracket.visible = false;
      }
    }

    // Subtle laser helper pulse (skip while dragging)
    if (!this._isPointerDragging && this.showClipHelpers && !this.prefersReducedMotion) {
      const pulse = 0.042 + Math.sin(this._elapsed * 2.2) * 0.016;
      this.clipHelperMap.forEach((h) => {
        if (h.group.visible && h.group.children[0]?.material) {
          h.group.children[0].material.opacity = pulse;
        }
      });
    }

    // Update shadow map ONLY when geometry moves or ~8 Hz during active roof/rain/mist motion
    if (this.renderer.shadowMap.enabled) {
      const simMoving =
        now < this._roofShadowUntil ||
        Boolean(this.simState.rain) ||
        Boolean(this.simState.mist);
      if (this._shadowDirty || (simMoving && now - this._lastShadowUpdate >= 125)) {
        this.renderer.shadowMap.needsUpdate = true;
        this._shadowDirty = false;
        this._lastShadowUpdate = now;
      }
    }

    // Update camera fly-to tween + damped OrbitControls
    this._updateCameraTween(dt);
    this.controls.update();

    this.signalFrame?.(now);
    // Render frame
    this._renderNow();

    // FPS / telemetry reporting every ~500ms
    this._frameCount++;
    const fpsElapsed = now - this._fpsWindowStart;
    if (fpsElapsed >= 500) {
      this._lastFps = (this._frameCount * 1000) / fpsElapsed;
      this._frameCount = 0;
      this._fpsWindowStart = now;
    }
    if (now - this._lastStatsEmit >= 500) {
      this._emitStats(now);
    }
  }

  // =========================================================
  // PUBLIC API CONTRACT
  // =========================================================

  setSystemExplode(factor0to1) {
    this.targetSysExplode = clamp(Number(factor0to1) || 0, 0, 1);
    this._needsImmediateRender = true;
  }

  setSubExplode(factor0to1) {
    this.targetSubExplode = clamp(Number(factor0to1) || 0, 0, 1);
    this._needsImmediateRender = true;
  }

  selectPart(partId, { isolate = false, flyTo = true } = {}) {
    if (!partId || !this.model?.partMap?.has(partId)) {
      this.selectedPartId = null;
      this.selectedSubsystemId = null;
      if (!isolate) this.isolateMode = false;
      this._applyIsolateMaterials();
      if (this.selectBracket) this.selectBracket.visible = false;
    this._selectBracketDirty = false;
    this._hoverBracketDirty = true;
      this._needsImmediateRender = true;
      return;
    }

    const obj = this.model.partMap.get(partId);
    this.selectedPartId = partId;
    this.selectedSubsystemId = obj.userData?.subsystemId || null;
    this.isolateMode = Boolean(isolate);

    this._applyIsolateMaterials();
    this._selectBracketDirty = false;
    this._hoverBracketDirty = true;
    this._updateBracketTransform(this.selectBracket, this.selectedPartId, this.selectedSubsystemId, 0.04);

    if (flyTo) {
      const box = this._computeTargetBox(partId, null);
      if (box) this._flyToBox(box, 2.35);
    }
    this._needsImmediateRender = true;
  }

  selectSubsystem(subsystemId, { isolate = false, flyTo = true } = {}) {
    if (!subsystemId) {
      this.selectedPartId = null;
      this.selectedSubsystemId = null;
      this.isolateMode = false;
      this._applyIsolateMaterials();
      if (this.selectBracket) this.selectBracket.visible = false;
    this._selectBracketDirty = false;
    this._hoverBracketDirty = true;
      this._needsImmediateRender = true;
      return;
    }

    this.selectedPartId = null;
    this.selectedSubsystemId = subsystemId;
    this.isolateMode = Boolean(isolate);

    this._applyIsolateMaterials();
    this._selectBracketDirty = false;
    this._hoverBracketDirty = true;
    this._updateBracketTransform(this.selectBracket, null, subsystemId, 0.05);

    if (flyTo) {
      const box = this._computeTargetBox(null, subsystemId);
      if (box) this._flyToBox(box, 1.65);
    }
    this._needsImmediateRender = true;
  }

  setIsolateMode(enabled) {
    this.isolateMode = Boolean(enabled);
    this._applyIsolateMaterials();
  }

  resetView() {
    this.isolateMode = false;
    this.selectedPartId = null;
    this.selectedSubsystemId = null;
    this._applyIsolateMaterials();
    if (this.selectBracket) this.selectBracket.visible = false;
    this._selectBracketDirty = false;
    this._hoverBracketDirty = true;
    this._startCameraTween(
      this.defaultCamPos,
      this.defaultTarget,
      this.prefersReducedMotion ? 0.14 : 0.65
    );
    this._needsImmediateRender = true;
  }

  resetAll() {
    this.setSystemExplode(0);
    this.setSubExplode(0);
    this.setClippingState(createDefaultClipState(), { showHelpers: this.showClipHelpers });
    this.resetView();
  }

  setClippingState(planesConfig, { showHelpers = true } = {}) {
    this.showClipHelpers = Boolean(showHelpers);
    if (planesConfig && typeof planesConfig === "object") {
      for (const key of CLIP_KEYS) {
        if (!planesConfig[key]) continue;
        const next = planesConfig[key];
        this.clipState[key] = {
          enabled: Boolean(next.enabled),
          value: clamp(Number.isFinite(Number(next.value)) ? Number(next.value) : 0, -1, 1),
          invert: Boolean(next.invert),
        };
      }
    }
    this._syncClippingPlanes();
  }

  applyCrossSectionPreset(presetObject) {
    if (!presetObject || typeof presetObject !== "object") return;
    if (presetObject.planes) {
      this.setClippingState(presetObject.planes, { showHelpers: this.showClipHelpers });
    }
    const target = presetObject.focusTarget;
    if (!target || target === "all" || target === "full") {
      this._startCameraTween(
        this.defaultCamPos,
        this.defaultTarget,
        this.prefersReducedMotion ? 0.14 : 0.72
      );
      return;
    }

    if (this.model?.partMap?.has(target)) {
      const box = this._computeTargetBox(target, null);
      if (box) this._flyToBox(box, 2.35);
    } else if (this.model?.subsystemGroups?.has(target)) {
      const box = this._computeTargetBox(null, target);
      if (box) this._flyToBox(box, 1.65);
    }
  }

  setSimulationState(partialSimState) {
    if (!partialSimState || typeof partialSimState !== "object") return;
    const prevRoofOpen = this.simState.roofOpen;
    this.simState = {
      ...this.simState,
      ...partialSimState,
    };
    if (this.simState.roofOpen !== prevRoofOpen) {
      this._roofShadowUntil = performance.now() + 2600;
      this._shadowDirty = true;
    }
    this._needsImmediateRender = true;
  }

  setEcoMode(enabled) {
    this.ecoMode = Boolean(enabled);
    if (this.renderer) {
      this.renderer.setPixelRatio(this._getTargetPixelRatio());
      const w = Math.max(this.containerEl.clientWidth || 1, 1);
      const h = Math.max(this.containerEl.clientHeight || 1, 1);
      this.renderer.setSize(w, h, false);
      this._canvasRectDirty = true;
      this.renderer.shadowMap.enabled = !this.ecoMode;
      this._shadowDirty = true;
      this.renderer.shadowMap.needsUpdate = true;
      if (this.keyLight) {
        this.keyLight.castShadow = !this.ecoMode;
      }
    }
    this._needsImmediateRender = true;
    this._emitStats(performance.now());
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this._stopLoop();

    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    if (this._intersectionObserver) {
      this._intersectionObserver.disconnect();
      this._intersectionObserver = null;
    }

    const canvas = this.renderer?.domElement;
    if (canvas) {
      canvas.removeEventListener("pointermove", this._boundPointerMove);
      canvas.removeEventListener("pointerdown", this._boundPointerDown);
      canvas.removeEventListener("pointerup", this._boundPointerUp);
      canvas.removeEventListener("pointercancel", this._boundPointerCancel);
      canvas.removeEventListener("lostpointercapture", this._boundPointerCancel);
      canvas.removeEventListener("pointerleave", this._boundPointerLeave);
      canvas.removeEventListener("contextmenu", this._boundContextMenu);
      canvas.removeEventListener("dblclick", this._boundDblClick);
    }
    window.removeEventListener("pointerup", this._boundPointerUp);
    window.removeEventListener("pointercancel", this._boundPointerCancel);
    window.removeEventListener("blur", this._boundWindowBlur);
    window.removeEventListener("scroll", this._boundScroll);
    window.removeEventListener("keydown", this._boundKeyDown);
    document.removeEventListener("visibilitychange", this._boundVisibilityChange);

    if (this.controls) {
      this.controls.removeEventListener("start", this._boundControlsStart);
      this.controls.removeEventListener("change", this._boundControlsChange);
      this.controls.dispose();
      this.controls = null;
    }

    // Restore original materials before disposing scene graph
    for (const entry of this.meshEntries) {
      if (entry.isGhosted) {
        entry.mesh.material = entry.origMaterial;
        entry.isGhosted = false;
      }
    }

    const disposedGeos = new Set();
    const disposedMats = new Set();
    const disposedTex = new Set();

    if (this.scene) {
      this.scene.traverse((obj) => {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        for (const m of mats) {
          if (!m || disposedMats.has(m)) continue;
          disposedMats.add(m);
          for (const k of Object.keys(m)) {
            const val = m[k];
            if (val && val.isTexture && !disposedTex.has(val)) {
              disposedTex.add(val);
              val.dispose();
            }
          }
          m.dispose();
        }
      });
    }

    if (this.ghostMaterial && !disposedMats.has(this.ghostMaterial)) {
      this.ghostMaterial.dispose();
      this.ghostMaterial = null;
    }
    if (this.envRT) {
      this.envRT.dispose();
      this.envRT = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      if (canvas && canvas.parentNode === this.containerEl) {
        this.containerEl.removeChild(canvas);
      }
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
    this.model = null;
    this.partEntries = [];
    this.meshEntries = [];
    this.raycastTargets = [];
  }
}
