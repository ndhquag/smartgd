import {
  PROJECT_META,
  SUBSYSTEMS,
  COMPONENTS,
  CROSS_SECTION_PRESETS,
  SCHEMATICS
} from "./data/project-data.js";
import { Garden3DEngine } from "./scene/garden-engine.js?v=signal1";
import { initSignals } from "./signals.js";
import { initOrbit } from "./orbit.js?v=flow1";
import { attachStudio, initJourney } from "./intro.js?v=signal1";
import { initOverview } from "./overview.js?v=flow1";

const BOM_STORAGE_KEY = "kvtm_bom_overrides_v1";
const ECO_STORAGE_KEY = "kvtm_eco_mode_v1";
const AXES = ["x", "y", "z", "diagonal"];
const MEMBER_COLORS = ["#34d399", "#38bdf8", "#a78bfa", "#f0b45b", "#f472b6", "#a3e635", "#fb923c", "#fb7185"];

const vndFmt = new Intl.NumberFormat("vi-VN");
const fmtVnd = (n) => `${vndFmt.format(Math.round(Number(n) || 0))} ₫`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const subsystemMap = new Map(SUBSYSTEMS.map((s) => [s.id, s]));
const componentMap = new Map(COMPONENTS.map((c) => [c.id, c]));

const state = {
  selectedPartId: null,
  selectedSubsystemId: null,
  isolateMode: false,
  sysExplode: 0,
  subExplode: 0,
  treeSearch: "",
  collapsedGroups: new Set(),
  showLaserHelpers: true,
  activePresetId: null,
  planes: {
    x: { enabled: false, value: 0, invert: false },
    y: { enabled: false, value: 0, invert: false },
    z: { enabled: false, value: 0, invert: false },
    diagonal: { enabled: false, value: 0, invert: false }
  },
  sim: {
    rain: false,
    roofOpen: true,
    mist: false,
    npkScan: true,
    aiCamScan: true,
    voiceActive: true
  },
  ecoMode: false,
  bomFilter: "all",
  bomSearch: "",
  bomOverrides: loadBomOverrides(),
  schematicFilter: "Tất cả",
  filteredSchematics: [...SCHEMATICS],
  lightboxIndex: -1
};

let engine = null;
let signals;
let fxCtl = null;
let toastTimer = null;
let lastFocusedBeforeLb = null;
let lastFocusedBeforeDm = null;

function loadBomOverrides() {
  try {
    const raw = localStorage.getItem(BOM_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveBomOverrides() {
  try {
    localStorage.setItem(BOM_STORAGE_KEY, JSON.stringify(state.bomOverrides));
  } catch {
    /* ignore storage quota */
  }
}

function getPricing(comp) {
  const ov = state.bomOverrides[comp.id] || {};
  const qty = Number.isFinite(Number(ov.quantity)) && Number(ov.quantity) >= 0 ? Math.round(Number(ov.quantity)) : comp.quantity;
  const price = Number.isFinite(Number(ov.unitPriceVnd)) && Number(ov.unitPriceVnd) >= 0 ? Math.round(Number(ov.unitPriceVnd)) : comp.unitPriceVnd;
  return { quantity: qty, unitPriceVnd: price, total: qty * price, isModified: ov.quantity !== undefined || ov.unitPriceVnd !== undefined };
}

function getSubsystemSubtotal(subsystemId) {
  let sum = 0;
  for (const c of COMPONENTS) if (c.subsystemId === subsystemId) sum += getPricing(c).total;
  return sum;
}

function getGrandTotal() {
  let sum = 0;
  for (const c of COMPONENTS) sum += getPricing(c).total;
  return sum;
}

function showToast(msg) {
  const stack = document.getElementById("toast-stack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  stack.appendChild(el);
  while (stack.children.length > 2) stack.firstElementChild.remove();
  clearTimeout(toastTimer);
  setTimeout(() => el.remove(), 2600);
}

/* ==================== HERO & META ==================== */
function renderMetaAndHero() {
  const school = PROJECT_META.school || "Trường THPT Vinh Xuân";
  const group = PROJECT_META.group || "Nhóm 2 – Lớp 12B6";
  const year = PROJECT_META.academicYear || "2026 – 2027";
  const liveUrl = PROJECT_META.liveDashboardUrl || "https://huy288326-cell.github.io/khu-vuon-iot/";

  const badge = document.querySelector("#hero-badge span:last-child");
  if (badge) badge.textContent = `${school} • ${group} • ${year}`;
  for (const id of ["header-live-cta", "hero-live-cta", "footer-live-cta"]) {
    const a = document.getElementById(id);
    if (a) a.href = liveUrl;
  }
  const mobileLive = document.querySelector(".mobile-live-link");
  if (mobileLive) mobileLive.href = liveUrl;

  document.getElementById("kpi-planes").textContent = String(AXES.length);
  const kpiSub = document.getElementById("kpi-subsystems");
  const kpiParts = document.getElementById("kpi-parts");
  if (kpiSub) kpiSub.textContent = String(SUBSYSTEMS.length);
  if (kpiParts) kpiParts.textContent = String(COMPONENTS.length);

  const shortFallback = (txt, maxWords = 15) => {
    const words = String(txt || "").trim().split(/\s+/).filter(Boolean);
    return words.length <= maxWords ? words.join(" ") : `${words.slice(0, maxWords).join(" ")}…`;
  };
  const chevSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

  // Context cards (Progressive Disclosure accordion)
  const ctxWrap = document.getElementById("context-cards");
  if (ctxWrap) {
    const cards = Array.isArray(PROJECT_META.contextCards) ? PROJECT_META.contextCards : [];
    ctxWrap.innerHTML = cards.map((item, i) => {
      if (typeof item === "string") {
        return `<article class="context-card glass"><span class="ctx-badge">Điểm nhấn 0${i + 1}</span><p>${esc(item)}</p></article>`;
      }
      const fullText = item.description || item.desc || item.text || item.body || "";
      const shortText = item.short || shortFallback(fullText, 15);
      const tags = Array.isArray(item.tags) ? item.tags.slice(0, 2) : [];
      const detailId = `ctx-detail-${i + 1}`;
      return `<article class="context-card glass">
        <span class="ctx-badge">${esc(item.tag || item.badge || `Trụ cột 0${i + 1}`)}</span>
        <h3>${esc(item.title || item.heading || "")}</h3>
        <p class="card-short">${esc(shortText)}</p>
        ${tags.length ? `<div class="card-tags">${tags.map((t) => `<span class="proto-pill">${esc(t)}</span>`).join("")}</div>` : ""}
        <button type="button" class="card-more" aria-expanded="false" aria-controls="${detailId}" data-toggle-detail="${detailId}">
          <span>Chi tiết</span>${chevSvg}
        </button>
        <div id="${detailId}" class="card-detail" hidden>
          <div class="card-detail-inner"><p>${esc(fullText)}</p></div>
        </div>
      </article>`;
    }).join("");
  }

  // Workflow steps (Progressive Disclosure accordion)
  const wfWrap = document.getElementById("workflow-steps");
  if (wfWrap) {
    const steps = Array.isArray(PROJECT_META.workflowSteps) ? PROJECT_META.workflowSteps : [];
    wfWrap.innerHTML = steps.map((s, i) => {
      if (typeof s === "string") {
        return `<li class="workflow-step glass"><span class="step-num">${i + 1}</span><p>${esc(s)}</p></li>`;
      }
      const fullText = s.description || s.desc || s.detail || s.text || "";
      const shortText = s.short || shortFallback(fullText, 15);
      const tags = Array.isArray(s.tags) ? s.tags.slice(0, 2) : [];
      const detailId = `wf-detail-${i + 1}`;
      return `<li class="workflow-step glass">
        <span class="step-num">${esc(s.step || i + 1)}</span>
        <h3>${esc(s.title || s.name || "")}</h3>
        <p class="card-short">${esc(shortText)}</p>
        ${tags.length ? `<div class="card-tags">${tags.map((t) => `<span class="proto-pill">${esc(t)}</span>`).join("")}</div>` : ""}
        <button type="button" class="card-more" aria-expanded="false" aria-controls="${detailId}" data-toggle-detail="${detailId}">
          <span>Chi tiết</span>${chevSvg}
        </button>
        <div id="${detailId}" class="card-detail" hidden>
          <div class="card-detail-inner"><p>${esc(fullText)}</p></div>
        </div>
      </li>`;
    }).join("");
  }

  // Team
  const ts = document.getElementById("team-school");
  const tg = document.getElementById("team-group");
  const ty = document.getElementById("team-year");
  if (ts) ts.textContent = school;
  if (tg) tg.textContent = group;
  if (ty) ty.textContent = `Năm học ${year} • Dự án nghiên cứu khoa học kỹ thuật Khu Vườn Thông Minh IoT/AI`;

  const membersGrid = document.getElementById("members-grid");
  if (membersGrid && Array.isArray(PROJECT_META.members)) {
    membersGrid.innerHTML = PROJECT_META.members.map((m, idx) => {
      const parts = String(m.name || "").trim().split(/\s+/);
      const initials = parts.length >= 2 ? (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase() : String(m.name || "?").slice(0, 2).toUpperCase();
      return `<article class="member-card glass" style="--mc: ${MEMBER_COLORS[idx % MEMBER_COLORS.length]}">
        <div class="member-avatar" aria-hidden="true">${esc(initials)}</div>
        <div class="member-info">
          <strong>${esc(m.name)}</strong>
          <small>${esc(m.role || "Thành viên nghiên cứu")}</small>
        </div>
      </article>`;
    }).join("");
  }
}

/* ==================== LEFT TREE ==================== */
function renderTree() {
  const wrap = document.getElementById("part-tree");
  if (!wrap) return;
  const q = state.treeSearch.trim().toLowerCase();
  let visibleCount = 0;

  const html = SUBSYSTEMS.map((sub) => {
    const items = COMPONENTS.filter((c) => {
      if (c.subsystemId !== sub.id) return false;
      if (!q) return true;
      return `${c.name} ${c.modelSpec} ${c.id} ${sub.name} ${sub.mcu} ${(c.pinsAndSpecs || []).join(" ")}`.toLowerCase().includes(q);
    });
    if (q && items.length === 0) return "";
    visibleCount += items.length;
    const isCollapsed = !q && state.collapsedGroups.has(sub.id);
    const isSubSel = state.selectedSubsystemId === sub.id && !state.selectedPartId;
    const subTotal = getSubsystemSubtotal(sub.id);

    return `<div class="tree-group ${isCollapsed ? "is-collapsed" : ""} ${isSubSel ? "is-selected" : ""}" style="--sc: ${esc(sub.color)}" data-group-id="${esc(sub.id)}">
      <div class="tree-group-head" role="treeitem" aria-expanded="${!isCollapsed}" data-action-group="${esc(sub.id)}">
        <svg class="tree-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
        <span class="tree-dot"></span>
        <div class="tree-group-info">
          <strong>${esc(sub.shortName || sub.name)}</strong>
          <small><span>${esc(sub.mcu || "")} • ${items.length} mục</span><span class="tree-group-price">${fmtVnd(subTotal)}</span></small>
        </div>
        <button type="button" class="tree-iso-btn" data-iso-sub="${esc(sub.id)}" title="Cô lập phân hệ ${esc(sub.shortName || sub.name)}" aria-label="Cô lập phân hệ ${esc(sub.shortName || sub.name)}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
        </button>
      </div>
      <div class="tree-items" role="group">
        ${items.map((c) => {
          const p = getPricing(c);
          const sel = state.selectedPartId === c.id;
          return `<button type="button" class="tree-item ${sel ? "is-selected" : ""}" style="--sc: ${esc(sub.color)}" data-select-part="${esc(c.id)}" role="treeitem" aria-selected="${sel}">
            <span class="tree-item-name">${esc(c.name)}</span>
            <span class="tree-item-qty">×${p.quantity}</span>
          </button>`;
        }).join("")}
      </div>
    </div>`;
  }).join("");

  wrap.innerHTML = html || `<div class="tree-empty">Không tìm thấy linh kiện phù hợp "${esc(state.treeSearch)}".</div>`;
  const summary = document.getElementById("tree-summary");
  if (summary) summary.textContent = `${SUBSYSTEMS.length} phân hệ • ${visibleCount} mục`;
}

/* ==================== RIGHT INSPECTOR ==================== */
// Tách cấu hình trên mô hình khỏi tài liệu cơ khí tham khảo, giữ nguyên PROJECT_DATA.
const modelNotes = new Map([
  ["auto-roof", "Mái bạt PE lật 180° về phía nắp gỗ khi mở. Bạn có thể thử đóng và mở mái trong mục Mô phỏng hoạt động."],
  ["structure-soil", "Vỏ nhựa trắng hình chữ C có khoảng hở xuyên suốt giữa khay trồng và khay đáy. Hốc thoát nước có bốn chốt."]
]);

function subsystemDescription(sub) {
  const note = modelNotes.get(sub.id);
  const summary = esc(sub.summary || "—");
  if (!note) return `<p>${summary}</p>`;
  return `<p><strong>Mô hình 3D hiện tại.</strong> ${esc(note)}</p>
    <details class="reference-spec"><summary>Mô tả thiết kế tham khảo</summary><p>${summary}</p></details>`;
}

function renderInspector() {
  const wrap = document.getElementById("inspector-content");
  const head = document.getElementById("inspector-heading");
  const subHead = document.getElementById("inspector-subheading");
  if (!wrap) return;

  if (state.selectedPartId && componentMap.has(state.selectedPartId)) {
    const comp = componentMap.get(state.selectedPartId);
    const sub = subsystemMap.get(comp.subsystemId);
    const p = getPricing(comp);
    if (head) head.textContent = "Chi tiết linh kiện";
    if (subHead) subHead.textContent = sub ? sub.shortName || sub.name : comp.subsystemId;

    wrap.innerHTML = `
      <div class="insp-badge-row">
        <span class="chip" style="border-color:${esc(sub?.color || "#34d399")};color:${esc(sub?.color || "#34d399")}">${esc(sub?.code || "")} • ${esc(sub?.shortName || "")}</span>
        ${p.isModified ? `<button type="button" class="mini-text-btn" id="insp-reset-price">Giá gốc</button>` : ""}
      </div>
      <div>
        <h3 class="insp-title">${esc(comp.name)}</h3>
        ${comp.id === "roof-canopy" ? '<div class="insp-model">Mô hình 3D dùng mái bạt PE lật 180°. Cấu hình bên dưới thuộc thiết kế tham khảo.</div>' : ""}
        <div class="insp-model">Mã / Cấu hình: <strong>${esc(comp.modelSpec || "—")}</strong></div>
      </div>

      <div class="insp-card">
        <h4>Dự toán linh kiện (tự lưu)</h4>
        <div class="insp-price-grid">
          <label class="insp-field">
            <span>Số lượng</span>
            <input type="number" min="0" step="1" id="insp-qty" value="${p.quantity}" aria-label="Số lượng ${esc(comp.name)}">
          </label>
          <label class="insp-field">
            <span>Đơn giá (VNĐ)</span>
            <input type="number" min="0" step="1000" id="insp-price" value="${p.unitPriceVnd}" aria-label="Đơn giá VNĐ ${esc(comp.name)}">
          </label>
        </div>
        <div class="insp-total-row">
          <span>Thành tiền</span>
          <strong id="insp-line-total">${fmtVnd(p.total)}</strong>
        </div>
      </div>

      <div class="insp-card">
        <h4>Công dụng &amp; Vai trò</h4>
        <p>${esc(comp.role || "—")}</p>
      </div>

      <div class="insp-card">
        <h4>Chức năng kỹ thuật riêng</h4>
        <p>${esc(comp.functionDetail || "—")}</p>
      </div>

      ${Array.isArray(comp.pinsAndSpecs) && comp.pinsAndSpecs.length ? `
      <div class="insp-card">
        <h4>Sơ đồ chân GPIO &amp; Thông số</h4>
        <div class="pill-list">${comp.pinsAndSpecs.map((t) => `<span class="pin-pill">${esc(t)}</span>`).join("")}</div>
      </div>` : ""}

      ${comp.crossSectionNote ? `
      <div class="insp-card insp-callout">
        <h4>Ghi chú khi cắt mặt cắt 4D</h4>
        <p>${esc(comp.crossSectionNote)}</p>
      </div>` : ""}

      <div class="insp-actions">
        <button type="button" class="btn ${state.isolateMode ? "btn-primary" : "btn-glass"} btn-sm" id="insp-btn-isolate">${state.isolateMode ? "Đang cô lập" : "Cô lập xem riêng"}</button>
        <button type="button" class="btn btn-glass btn-sm" id="insp-btn-focus">Phóng cận cảnh</button>
        <button type="button" class="btn btn-glass btn-sm" id="insp-btn-reset">Về toàn cảnh</button>
      </div>`;

    const qtyEl = document.getElementById("insp-qty");
    const priceEl = document.getElementById("insp-price");
    const updateLine = () => {
      const q = Math.max(0, Math.round(Number(qtyEl.value) || 0));
      const pr = Math.max(0, Math.round(Number(priceEl.value) || 0));
      state.bomOverrides[comp.id] = { quantity: q, unitPriceVnd: pr };
      saveBomOverrides();
      const lt = document.getElementById("insp-line-total");
      if (lt) lt.textContent = fmtVnd(q * pr);
      syncAllBomViews({ skipInspector: true });
    };
    qtyEl?.addEventListener("input", updateLine);
    priceEl?.addEventListener("input", updateLine);
    document.getElementById("insp-reset-price")?.addEventListener("click", () => {
      delete state.bomOverrides[comp.id];
      saveBomOverrides();
      syncAllBomViews();
      showToast(`Đã khôi phục giá gốc: ${comp.name}`);
    });
    document.getElementById("insp-btn-isolate")?.addEventListener("click", () => toggleIsolate());
    document.getElementById("insp-btn-focus")?.addEventListener("click", () => engine?.selectPart(comp.id, { isolate: state.isolateMode, flyTo: true }));
    document.getElementById("insp-btn-reset")?.addEventListener("click", () => resetStudioView());
    return;
  }

  if (state.selectedSubsystemId && subsystemMap.has(state.selectedSubsystemId)) {
    const sub = subsystemMap.get(state.selectedSubsystemId);
    const items = COMPONENTS.filter((c) => c.subsystemId === sub.id);
    if (head) head.textContent = "Tổng quan phân hệ";
    if (subHead) subHead.textContent = `${items.length} linh kiện • ${fmtVnd(getSubsystemSubtotal(sub.id))}`;

    wrap.innerHTML = `
      <span class="chip" style="align-self:flex-start;border-color:${esc(sub.color)};color:${esc(sub.color)}">${esc(sub.code)} • ${esc(sub.mcu || "")}</span>
      <h3 class="insp-title">${esc(sub.name)}</h3>
      <div class="insp-card">
        <h4>Mô tả &amp; Nhiệm vụ</h4>
        ${subsystemDescription(sub)}
      </div>
      <div class="insp-card">
        <h4>Giao thức kết nối</h4>
        <div class="pill-list">${toProtocolArray(sub.protocols).map((pr) => `<span class="proto-pill">${esc(pr)}</span>`).join("")}</div>
      </div>
      <div class="insp-card">
        <h4>Linh kiện thuộc phân hệ (${items.length})</h4>
        <div class="insp-sub-list">
          ${items.map((c) => `<button type="button" class="insp-sub-btn" data-select-part="${esc(c.id)}"><span>${esc(c.name)}</span><small style="color:var(--accent-2)">${fmtVnd(getPricing(c).total)}</small></button>`).join("")}
        </div>
      </div>
      <div class="insp-actions">
        <button type="button" class="btn ${state.isolateMode ? "btn-primary" : "btn-glass"} btn-sm" id="insp-sub-iso">${state.isolateMode ? "Đang cô lập hệ" : "Cô lập phân hệ"}</button>
        <button type="button" class="btn btn-glass btn-sm" id="insp-sub-reset">Về toàn cảnh</button>
      </div>`;

    document.getElementById("insp-sub-iso")?.addEventListener("click", () => toggleIsolate());
    document.getElementById("insp-sub-reset")?.addEventListener("click", () => resetStudioView());
    return;
  }

  if (head) head.textContent = "Bảng thông số";
  if (subHead) subHead.textContent = "Chưa chọn linh kiện";
  wrap.innerHTML = `
    <div class="insp-card">
      <h4>Hướng dẫn nhanh Studio 3D</h4>
      <ul class="insp-guide-list">
        <li><strong>Nhấp vào mô hình 3D</strong> hoặc cây bên trái để soi chi tiết vai trò, chân GPIO &amp; giá tiền.</li>
        <li>Dùng tab <strong>Tách lớp</strong> để bung phân hệ và từng bo mạch theo đường dẫn hướng.</li>
        <li>Dùng tab <strong>Mặt cắt đa chiều</strong> để cắt X / Y / Z / Chéo xuyên vào luống đất 3 tầng, tủ ESP32 &amp; buồng quang phổ NPK 7×9.</li>
        <li>Dùng tab <strong>Mô phỏng</strong> để chạy mưa, mở mái che NEMA14, phun sương, quét quang NPK &amp; trợ lý "Hey Coconut".</li>
        <li>Nhấn phím <code>R</code> để đặt lại góc nhìn, <code>Esc</code> để đóng ngăn kéo hoặc hộp ảnh.</li>
      </ul>
    </div>
    <div class="insp-card">
      <h4>Thống kê nhanh</h4>
      <div class="insp-total-row"><span>Số phân hệ</span><strong>${SUBSYSTEMS.length}</strong></div>
      <div class="insp-total-row"><span>Số linh kiện 3D</span><strong>${COMPONENTS.length}</strong></div>
      <div class="insp-total-row"><span>Tổng dự toán BOM</span><strong>${fmtVnd(getGrandTotal())}</strong></div>
    </div>`;
}

function updateBreadcrumb() {
  const dot = document.getElementById("bc-dot");
  const txt = document.getElementById("bc-text");
  if (!dot || !txt) return;
  if (state.selectedPartId && componentMap.has(state.selectedPartId)) {
    const c = componentMap.get(state.selectedPartId);
    const s = subsystemMap.get(c.subsystemId);
    dot.style.background = s?.color || "#34d399";
    txt.textContent = `${s?.shortName || ""} → ${c.name}`;
  } else if (state.selectedSubsystemId && subsystemMap.has(state.selectedSubsystemId)) {
    const s = subsystemMap.get(state.selectedSubsystemId);
    dot.style.background = s.color;
    txt.textContent = `Phân hệ: ${s.name}`;
  } else {
    dot.style.background = "#34d399";
    txt.innerHTML = `<span>Toàn bộ hệ thống (</span>${SUBSYSTEMS.length} phân hệ<span> • ${COMPONENTS.length} linh kiện)</span>`;
  }
}

/* ==================== CUTAWAY CONTROLS ==================== */
function renderCutawayPresets() {
  const wrap = document.getElementById("cutaway-presets");
  if (!wrap) return;
  wrap.innerHTML = CROSS_SECTION_PRESETS.map((p) => {
    const active = state.activePresetId === p.id;
    return `<button type="button" class="chip-btn ${active ? "is-active" : ""}" data-preset-id="${esc(p.id)}" title="${esc(p.description || "")}">${esc(p.name)}</button>`;
  }).join("");
}

function syncPlaneUI() {
  for (const axis of AXES) {
    const cfg = state.planes[axis];
    const card = document.querySelector(`.plane-card[data-axis="${axis}"]`);
    const chk = document.querySelector(`[data-plane-enable="${axis}"]`);
    const sld = document.querySelector(`[data-plane-slider="${axis}"]`);
    const val = document.querySelector(`[data-plane-val="${axis}"]`);
    const inv = document.querySelector(`[data-plane-invert="${axis}"]`);
    const pct = Math.round((Number(cfg.value) || 0) * 100);
    card?.classList.toggle("is-enabled", Boolean(cfg.enabled));
    if (chk) chk.checked = Boolean(cfg.enabled);
    if (sld) sld.value = String(pct);
    if (val) val.textContent = `${pct}%`;
    if (inv) inv.setAttribute("aria-pressed", String(Boolean(cfg.invert)));
  }

  const callout = document.getElementById("cutaway-callout");
  const title = document.getElementById("callout-title");
  const list = document.getElementById("callout-list");
  const preset = CROSS_SECTION_PRESETS.find((p) => p.id === state.activePresetId);
  if (callout && preset && Array.isArray(preset.whatYouSee) && preset.whatYouSee.length) {
    callout.hidden = false;
    if (title) title.textContent = `${preset.badge ? preset.badge + " — " : ""}${preset.name}`;
    if (list) list.innerHTML = preset.whatYouSee.map((w) => `<li>${esc(w)}</li>`).join("");
  } else if (callout) {
    callout.hidden = true;
  }
  renderCutawayPresets();
}

function pushClippingToEngine() {
  engine?.setClippingState(state.planes, { showHelpers: state.showLaserHelpers });
}

/* ==================== ARCHITECTURE ==================== */
function toProtocolArray(protocols) {
  if (Array.isArray(protocols)) return protocols;
  if (typeof protocols === "string") return protocols.split(/[,•|]/).map((s) => s.trim()).filter(Boolean);
  return [];
}

function renderArchitecture() {
  const wrap = document.getElementById("architecture-grid");
  if (!wrap) return;
  wrap.innerHTML = SUBSYSTEMS.map((sub) => {
    const count = COMPONENTS.filter((c) => c.subsystemId === sub.id).length;
    const protos = toProtocolArray(sub.protocols);
    const shown = protos.slice(0, 3);
    const extra = protos.length - shown.length;
    return `<article class="arch-card glass" style="--ac: ${esc(sub.color)}">
      <div class="arch-top">
        <span class="arch-code">${esc(sub.code || sub.id)}</span>
        <span class="chip">${count} linh kiện</span>
      </div>
      <h3>${esc(sub.name)}</h3>
      <div class="arch-mcu">${esc(sub.mcu || "")}</div>
      <div class="arch-protocols">
        ${shown.map((pr) => `<span class="proto-pill">${esc(pr)}</span>`).join("")}
        ${extra > 0 ? `<span class="proto-pill proto-pill-more">+${extra}</span>` : ""}
      </div>
      <div class="arch-foot">
        <span class="arch-meta">Tạm tính: <strong>${fmtVnd(getSubsystemSubtotal(sub.id))}</strong></span>
        <div class="arch-foot-actions">
          <button type="button" class="btn btn-glass btn-sm" data-sys-detail="${esc(sub.id)}">Chi tiết</button>
          <button type="button" class="btn btn-glass btn-sm" data-jump-sub-arch="${esc(sub.id)}">Xem trên 3D</button>
        </div>
      </div>
    </article>`;
  }).join("");
}

/* ==================== SHARED DETAIL MODAL ==================== */
function openDetailModal({ badge, title, bodyHtml, footHtml, badgeColor } = {}) {
  const modal = document.getElementById("detail-modal");
  if (!modal) return;
  if (modal.hidden) lastFocusedBeforeDm = document.activeElement;
  const badgeEl = document.getElementById("dm-badge");
  if (badgeEl) {
    badgeEl.textContent = badge || "";
    badgeEl.style.borderColor = badgeColor || "";
    badgeEl.style.color = badgeColor || "";
  }
  const titleEl = document.getElementById("dm-title");
  if (titleEl) titleEl.textContent = title || "Chi tiết";
  const bodyEl = document.getElementById("dm-body");
  if (bodyEl) {
    bodyEl.innerHTML = bodyHtml || "";
    bodyEl.scrollTop = 0;
  }
  const footEl = document.getElementById("dm-foot");
  if (footEl) footEl.innerHTML = footHtml || "";
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => document.getElementById("dm-close-btn")?.focus());
}

function closeDetailModal({ restoreFocus = true } = {}) {
  const modal = document.getElementById("detail-modal");
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  const lb = document.getElementById("lightbox");
  if (!lb || lb.hidden) document.body.style.overflow = "";
  if (restoreFocus && lastFocusedBeforeDm && typeof lastFocusedBeforeDm.focus === "function") {
    lastFocusedBeforeDm.focus();
  }
  lastFocusedBeforeDm = null;
}

function openSubsystemDetail(subsystemId) {
  const sub = subsystemMap.get(subsystemId);
  if (!sub) return;
  const items = COMPONENTS.filter((c) => c.subsystemId === sub.id);
  const protos = toProtocolArray(sub.protocols);
  const bodyHtml = `
    <div class="dm-meta-bar">
      <span>MCU: <strong style="color:#bae6fd">${esc(sub.mcu || "—")}</strong></span>
      <span>Số linh kiện: <strong>${items.length}</strong></span>
      <span>Tạm tính: <strong>${fmtVnd(getSubsystemSubtotal(sub.id))}</strong></span>
    </div>
    <div class="dm-section">
      <h4>Mô tả kỹ thuật</h4>
      ${subsystemDescription(sub)}
    </div>
    <div class="dm-section">
      <h4>Giao thức kết nối (${protos.length})</h4>
      <div class="pill-list">${protos.map((pr) => `<span class="proto-pill">${esc(pr)}</span>`).join("")}</div>
    </div>
    <div class="dm-section">
      <h4>Linh kiện &amp; chân kết nối (${items.length})</h4>
      <div class="dm-comp-list">
        ${items.map((c) => `
          <div class="dm-comp-item">
            <div class="dm-comp-head">
              <strong>${esc(c.name)}</strong>
              <small>${esc(c.modelSpec || c.id)} • ×${getPricing(c).quantity}</small>
            </div>
            ${Array.isArray(c.pinsAndSpecs) && c.pinsAndSpecs.length
              ? `<div class="pill-list">${c.pinsAndSpecs.map((p) => `<span class="pin-pill">${esc(p)}</span>`).join("")}</div>`
              : ""}
          </div>`).join("")}
      </div>
    </div>`;
  const footHtml = `
    <button type="button" class="btn btn-glass btn-sm" data-dm-close>Đóng</button>
    <button type="button" class="btn btn-primary btn-sm" data-dm-jump-3d="${esc(sub.id)}">Xem trên 3D</button>`;
  openDetailModal({
    badge: sub.code || sub.id,
    title: sub.name,
    bodyHtml,
    footHtml,
    badgeColor: sub.color
  });
}

/* ==================== SCHEMATICS & LIGHTBOX ==================== */
function renderSchematics() {
  const filterWrap = document.getElementById("schematic-filters");
  const grid = document.getElementById("schematic-grid");
  const pdfBtn = document.getElementById("btn-download-pdf");

  const pdfItem = SCHEMATICS.find((s) => s.pdfSrc);
  if (pdfBtn && pdfItem?.pdfSrc) pdfBtn.href = pdfItem.pdfSrc;

  const categories = ["Tất cả", ...new Set(SCHEMATICS.map((s) => s.category).filter(Boolean))];
  if (filterWrap) {
    filterWrap.innerHTML = categories.map((cat) => `<button type="button" class="chip-btn ${state.schematicFilter === cat ? "is-active" : ""}" data-sch-cat="${esc(cat)}">${esc(cat)}</button>`).join("");
  }

  state.filteredSchematics = state.schematicFilter === "Tất cả"
    ? [...SCHEMATICS]
    : SCHEMATICS.filter((s) => s.category === state.schematicFilter);

  if (grid) {
    grid.innerHTML = state.filteredSchematics.map((s, idx) => `
      <article class="sch-card glass">
        <button type="button" class="sch-thumb-btn" data-open-lb="${idx}" aria-label="Xem phóng to: ${esc(s.title)}">
          <div class="sch-thumb">
            <img src="${esc(s.src)}" alt="${esc(s.title)}" loading="lazy">
            <span class="sch-zoom-hint" aria-hidden="true">Phóng to ⤢</span>
          </div>
        </button>
        <div class="sch-body">
          <span class="chip chip-emerald" style="align-self:flex-start">${esc(s.category || "Tài liệu")}</span>
          <h3>${esc(s.title)}</h3>
          <p class="sch-short">${esc(s.short || s.caption || "")}</p>
          <button type="button" class="btn btn-glass btn-sm sch-open-btn" data-open-lb="${idx}">Xem chi tiết</button>
        </div>
      </article>`).join("");
  }
}

function openLightbox(idx) {
  if (!state.filteredSchematics.length) return;
  const lb = document.getElementById("lightbox");
  if (!lb) return;
  const wasClosed = lb.hidden;
  if (wasClosed) lastFocusedBeforeLb = document.activeElement;

  state.lightboxIndex = (idx + state.filteredSchematics.length) % state.filteredSchematics.length;
  const item = state.filteredSchematics[state.lightboxIndex];
  if (!item) return;

  document.getElementById("lb-category").textContent = item.category || "Tài liệu";
  document.getElementById("lb-title").textContent = item.title || "Chi tiết sơ đồ";
  const img = document.getElementById("lb-img");
  img.src = item.src;
  img.alt = item.title || "";
  document.getElementById("lb-open-raw").href = item.src;
  document.getElementById("lb-caption").textContent = item.caption || "";
  document.getElementById("lb-highlights").innerHTML = (item.highlights || []).map((h) => `<li>${esc(h)}</li>`).join("");
  document.getElementById("lb-counter").textContent = `${state.lightboxIndex + 1} / ${state.filteredSchematics.length}`;
  document.getElementById("lb-img-wrap").classList.remove("is-zoomed");
  document.getElementById("lb-zoom").setAttribute("aria-pressed", "false");
  lb.hidden = false;
  document.body.style.overflow = "hidden";
  if (wasClosed) {
    requestAnimationFrame(() => document.getElementById("lb-close-btn")?.focus());
  }
}

function closeLightbox() {
  const lb = document.getElementById("lightbox");
  if (!lb || lb.hidden) return;
  lb.hidden = true;
  document.body.style.overflow = "";
  if (lastFocusedBeforeLb && typeof lastFocusedBeforeLb.focus === "function") {
    lastFocusedBeforeLb.focus();
  }
  lastFocusedBeforeLb = null;
}

/* ==================== BOM TABLE ==================== */
function renderBomFilters() {
  const wrap = document.getElementById("bom-filters");
  if (!wrap) return;
  const pills = [{ id: "all", label: `Tất cả (${COMPONENTS.length})` }]
    .concat(SUBSYSTEMS.map((s) => ({ id: s.id, label: s.shortName || s.name })));
  wrap.innerHTML = pills.map((p) => `<button type="button" class="chip-btn ${state.bomFilter === p.id ? "is-active" : ""}" aria-pressed="${state.bomFilter === p.id}" data-bom-filter="${esc(p.id)}">${esc(p.label)}</button>`).join("");
}

// Chỉ cập nhật giá trị, không thay nút đang giữ focus khi đổi bộ lọc.
function renderCostShares(total) {
  const wrap = document.getElementById("bom-subtotals");
  if (!wrap) return;
  if (!wrap.children.length) {
    wrap.innerHTML = SUBSYSTEMS.map(s => `<button type="button" class="sub-pill" style="--sc:${esc(s.color)}" data-bom-filter="${esc(s.id)}" aria-controls="bom-table">
      <span>${esc(s.shortName || s.name)}</span>
      <strong></strong>
      <span class="cost-share"><span class="cost-track" aria-hidden="true"></span><span class="percent"></span></span>
    </button>`).join("");
  }
  for (const button of wrap.children) {
    const id = button.dataset.bomFilter;
    const cost = getSubsystemSubtotal(id);
    const share = total > 0 ? cost * 100 / total : 0;
    button.querySelector("strong").textContent = fmtVnd(cost);
    button.querySelector(".percent").textContent = share.toLocaleString("vi-VN", {maximumFractionDigits: 1}) + "%";
    button.style.setProperty("--share", share + "%");
    button.setAttribute("aria-pressed", String(state.bomFilter === id));
  }
}

function renderBomTable() {
  const tbody = document.getElementById("bom-tbody");
  const grandEl = document.getElementById("bom-grand-total");
  const filteredEl = document.getElementById("bom-filtered-total");
  const countEl = document.getElementById("bom-visible-count");
  const heroKpi = document.getElementById("kpi-total-bom");

  const grandTotal = getGrandTotal();
  if (grandEl) grandEl.textContent = fmtVnd(grandTotal);
  if (heroKpi) heroKpi.textContent = fmtVnd(grandTotal);

  renderCostShares(grandTotal);

  const q = state.bomSearch.trim().toLowerCase();
  const rows = COMPONENTS.filter((c) => {
    if (state.bomFilter !== "all" && c.subsystemId !== state.bomFilter) return false;
    if (!q) return true;
    const sub = subsystemMap.get(c.subsystemId);
    return `${c.name} ${c.modelSpec} ${c.id} ${sub?.name || ""}`.toLowerCase().includes(q);
  });

  let filteredSum = 0;
  if (tbody) {
    tbody.innerHTML = rows.map((c, idx) => {
      const sub = subsystemMap.get(c.subsystemId);
      const p = getPricing(c);
      filteredSum += p.total;
      return `<tr class="${state.selectedPartId === c.id ? "is-highlighted" : ""}" data-bom-row="${esc(c.id)}">
        <td class="col-idx">${idx + 1}</td>
        <td>
          <span class="bom-part-name">${esc(c.name)}</span>
          <span class="bom-part-spec">${esc(c.modelSpec || c.id)}</span>
        </td>
        <td><span class="chip" style="border-color:${esc(sub?.color || "#34d399")};color:${esc(sub?.color || "#34d399")}">${esc(sub?.shortName || c.subsystemId)}</span></td>
        <td class="col-num"><input type="number" min="0" step="1" class="bom-input bom-input-qty" data-bom-qty="${esc(c.id)}" value="${p.quantity}" aria-label="Số lượng ${esc(c.name)}"></td>
        <td class="col-num"><input type="number" min="0" step="1000" class="bom-input bom-input-price" data-bom-price="${esc(c.id)}" value="${p.unitPriceVnd}" aria-label="Đơn giá VNĐ ${esc(c.name)}"></td>
        <td class="col-num bom-line-total" data-bom-line="${esc(c.id)}">${fmtVnd(p.total)}</td>
        <td class="col-act"><button type="button" class="btn btn-glass btn-sm" data-bom-locate="${esc(c.id)}">Định vị 3D</button></td>
      </tr>`;
    }).join("") || `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:26px">Không có linh kiện khớp bộ lọc.</td></tr>`;
  }

  if (countEl) countEl.textContent = `Đang hiển thị ${rows.length} / ${COMPONENTS.length} linh kiện`;
  if (filteredEl) {
    const isFiltered = state.bomFilter !== "all" || Boolean(q);
    filteredEl.hidden = !isFiltered;
    filteredEl.textContent = `Tổng nhóm đang lọc: ${fmtVnd(filteredSum)}`;
  }
}

function syncAllBomViews({ skipInspector = false, skipTable = false } = {}) {
  const grandTotal = getGrandTotal();
  const heroKpi = document.getElementById("kpi-total-bom");
  const grandEl = document.getElementById("bom-grand-total");
  if (heroKpi) heroKpi.textContent = fmtVnd(grandTotal);
  if (grandEl) grandEl.textContent = fmtVnd(grandTotal);
  renderTree();
  renderArchitecture();
  if (!skipTable) renderBomTable();
  if (!skipInspector) renderInspector();
}

function exportBomCsv() {
  const header = ["STT", "Mã linh kiện", "Tên linh kiện", "Thông số / Model", "Phân hệ", "Số lượng", "Đơn giá (VNĐ)", "Thành tiền (VNĐ)", "Ghi chú"];
  const lines = [header.map(csvCell).join(",")];
  COMPONENTS.forEach((c, idx) => {
    const sub = subsystemMap.get(c.subsystemId);
    const p = getPricing(c);
    lines.push([
      idx + 1, c.id, c.name, c.modelSpec || "", sub?.name || c.subsystemId,
      p.quantity, p.unitPriceVnd, p.total, p.isModified ? "Đã chỉnh sửa" : "Giá tham khảo"
    ].map(csvCell).join(","));
  });
  lines.push(["", "", "TỔNG CỘNG DỰ TOÁN", "", "", "", "", getGrandTotal(), ""].map(csvCell).join(","));
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Du_Toan_BOM_Khu_Vuon_Thong_Minh.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Đã xuất file CSV (UTF-8 cho Excel)");
}

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

/* ==================== STUDIO ACTIONS ==================== */
function setExplode(sys, sub) {
  state.sysExplode = Math.max(0, Math.min(1, sys));
  state.subExplode = Math.max(0, Math.min(1, sub));
  const s1 = document.getElementById("slider-sys-explode");
  const s2 = document.getElementById("slider-sub-explode");
  const v1 = document.getElementById("val-sys-explode");
  const v2 = document.getElementById("val-sub-explode");
  if (s1) s1.value = String(Math.round(state.sysExplode * 100));
  if (s2) s2.value = String(Math.round(state.subExplode * 100));
  if (v1) v1.textContent = `${Math.round(state.sysExplode * 100)}%`;
  if (v2) v2.textContent = `${Math.round(state.subExplode * 100)}%`;
  engine?.setSystemExplode(state.sysExplode);
  engine?.setSubExplode(state.subExplode);
  syncModePills();
}

function goToStudio() {
  const studio = document.getElementById("studio");
  studio.focus({ preventScroll: true });
  studio.scrollIntoView({ block: "start" });
}

function selectPart(partId, { scrollStudio = false, isolate = state.isolateMode, flyTo = true } = {}) {
  const comp = componentMap.get(partId);
  if (!comp) return;
  state.selectedPartId = partId;
  state.selectedSubsystemId = comp.subsystemId;
  state.collapsedGroups.delete(comp.subsystemId);
  updateBreadcrumb();
  renderTree();
  renderInspector();
  syncModePills();
  if (scrollStudio) goToStudio();
  engine?.selectPart(partId, { isolate, flyTo });
}

function selectSubsystem(subsystemId, { scrollStudio = false, isolate = false, flyTo = true } = {}) {
  if (!subsystemMap.has(subsystemId)) return;
  state.selectedPartId = null;
  state.selectedSubsystemId = subsystemId;
  state.isolateMode = Boolean(isolate);
  state.collapsedGroups.delete(subsystemId);
  updateBreadcrumb();
  renderTree();
  renderInspector();
  syncModePills();
  if (scrollStudio) goToStudio();
  engine?.selectSubsystem(subsystemId, { isolate: state.isolateMode, flyTo });
}

function toggleIsolate() {
  if (!state.selectedPartId && !state.selectedSubsystemId) {
    showToast("Chọn 1 linh kiện hoặc phân hệ trước khi cô lập");
    return;
  }
  state.isolateMode = !state.isolateMode;
  engine?.setIsolateMode(state.isolateMode);
  syncModePills();
  renderInspector();
}

function resetStudioView() {
  state.isolateMode = false;
  state.selectedPartId = null;
  state.selectedSubsystemId = null;
  setExplode(0, 0);
  updateBreadcrumb();
  renderTree();
  renderInspector();
  syncModePills();
  engine?.resetView();
}

function syncModePills() {
  const isoBtn = document.getElementById("btn-mode-isolate");
  if (isoBtn) isoBtn.setAttribute("aria-pressed", String(state.isolateMode));
  document.querySelectorAll("[data-vp-mode]").forEach((btn) => {
    const m = btn.dataset.vpMode;
    let active = false;
    if (m === "assemble") active = state.sysExplode < 0.03 && state.subExplode < 0.03 && !state.isolateMode;
    if (m === "explode-sys") active = state.sysExplode >= 0.4 && state.subExplode < 0.2;
    if (m === "explode-all") active = state.sysExplode >= 0.4 && state.subExplode >= 0.4;
    if (m === "isolate") active = state.isolateMode;
    btn.classList.toggle("is-active", active);
  });
}

function switchDockTab(tabName) {
  document.querySelectorAll("[data-dock-tab]").forEach((t) => {
    const active = t.dataset.dockTab === tabName;
    t.classList.toggle("is-active", active);
    t.setAttribute("aria-selected", String(active));
  });
  ["explode", "cutaway", "sim"].forEach((name) => {
    const p = document.getElementById(`panel-${name}`);
    if (p) {
      p.hidden = name !== tabName;
      p.classList.toggle("is-active", name === tabName);
    }
  });
  document.getElementById("control-dock")?.classList.remove("is-collapsed");
  document.getElementById("btn-toggle-dock")?.setAttribute("aria-expanded", "true");
}

function closeDrawers() {
  document.getElementById("studio-left")?.classList.remove("is-open");
  document.getElementById("studio-right")?.classList.remove("is-open");
  document.getElementById("btn-toggle-tree")?.setAttribute("aria-expanded", "false");
  document.getElementById("btn-toggle-inspector")?.setAttribute("aria-expanded", "false");
  const scrim = document.getElementById("drawer-scrim");
  if (scrim) scrim.hidden = true;
}

function toggleDrawer(side) {
  const left = document.getElementById("studio-left");
  const right = document.getElementById("studio-right");
  const target = side === "left" ? left : right;
  const open = !target.classList.contains("is-open");
  closeDrawers();
  if (open) {
    target.classList.add("is-open");
    document.getElementById(side === "left" ? "btn-toggle-tree" : "btn-toggle-inspector")?.setAttribute("aria-expanded", "true");
    const scrim = document.getElementById("drawer-scrim");
    if (scrim) scrim.hidden = false;
  }
}

/* ==================== ECO MODE & AMBIENT PARTICLES ==================== */
function setEcoMode(enabled, { notify = false } = {}) {
  state.ecoMode = Boolean(enabled);
  document.body.classList.toggle("eco-mode", state.ecoMode);
  const btn = document.getElementById("eco-toggle");
  if (btn) btn.setAttribute("aria-pressed", String(state.ecoMode));
  const telBadge = document.getElementById("tel-status");
  if (telBadge) telBadge.hidden = !state.ecoMode;
  try { localStorage.setItem(ECO_STORAGE_KEY, state.ecoMode ? "1" : "0"); } catch { /* ignore */ }
  engine?.setEcoMode(state.ecoMode);
  fxCtl?.sync();
  document.dispatchEvent(new Event("lab:motion"));
  if (notify) showToast(state.ecoMode ? "Đã bật chế độ Tiết kiệm (Eco)" : "Đã bật đồ họa đầy đủ");
}

/* ==================== THREE.JS ENGINE INIT ==================== */
function init3DEngine() {
  const container = document.getElementById("garden-viewport");
  const loading = document.getElementById("vp-loading");
  const fallback = document.getElementById("vp-fallback");
  const fallbackMsg = document.getElementById("vp-fallback-msg");
  const tooltip = document.getElementById("viewport-tooltip");
  const ttSub = document.getElementById("tt-sub");
  const ttName = document.getElementById("tt-name");
  const ttPrice = document.getElementById("tt-price");

  if (!container) return;
  if (loading) loading.hidden = false;
  if (fallback) fallback.hidden = true;

  try {
    engine?.dispose();
    engine = new Garden3DEngine(container, {
      onPartSelect(partId, subsystemId) {
        if (partId && componentMap.has(partId)) {
          state.selectedPartId = partId;
          state.selectedSubsystemId = subsystemId || componentMap.get(partId).subsystemId;
          state.collapsedGroups.delete(state.selectedSubsystemId);
        } else if (subsystemId && subsystemMap.has(subsystemId)) {
          state.selectedPartId = null;
          state.selectedSubsystemId = subsystemId;
        } else {
          state.selectedPartId = null;
          state.selectedSubsystemId = null;
        }
        updateBreadcrumb();
        renderTree();
        renderInspector();
      },
      onPartHover(partId, screenPos) {
        if (!tooltip) return;
        if (!partId || !componentMap.has(partId) || !screenPos) {
          tooltip.hidden = true;
          return;
        }
        const comp = componentMap.get(partId);
        const sub = subsystemMap.get(comp.subsystemId);
        if (ttSub) ttSub.textContent = sub?.shortName || sub?.name || "";
        if (ttName) ttName.textContent = comp.name;
        if (ttPrice) ttPrice.textContent = fmtVnd(getPricing(comp).unitPriceVnd);
        const maxW = Math.max(12, container.clientWidth - 230);
        const maxH = Math.max(12, container.clientHeight - 90);
        const x = Math.min(Math.max(12, (screenPos.x ?? 0) + 14), maxW);
        const y = Math.min(Math.max(12, (screenPos.y ?? 0) - 18), maxH);
        tooltip.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        tooltip.hidden = false;
      },
      onStatsUpdate(stats) {
        if (!stats) return;
        const fps = document.getElementById("tel-fps");
        const dr = document.getElementById("tel-draws");
        const tr = document.getElementById("tel-tris");
        const badge = document.getElementById("tel-status");
        if (fps) fps.textContent = String(Math.round(stats.fps || 0));
        if (dr) dr.textContent = String(stats.drawCalls ?? "—");
        if (tr) tr.textContent = stats.triangles >= 1000 ? `${(stats.triangles / 1000).toFixed(1)}k` : String(stats.triangles ?? "—");
        if (badge) {
          badge.hidden = !stats.ecoMode && !stats.paused;
          badge.textContent = stats.paused ? "PAUSE" : "ECO";
        }
      }
    });

    engine.init();
    engine.setEcoMode(state.ecoMode);
    engine.setSimulationState(state.sim);
    pushClippingToEngine();
    if (loading) loading.hidden = true;
  } catch (err) {
    console.error("Garden3DEngine init failed:", err);
    engine = null;
    if (loading) loading.hidden = true;
    if (fallback) fallback.hidden = false;
    if (fallbackMsg) {
      fallbackMsg.textContent = `Không thể khởi tạo WebGL 3D (${err?.message || "lỗi không xác định"}). Toàn bộ danh sách linh kiện, bảng thông số, sơ đồ PCB và dự toán BOM vẫn hoạt động bình thường.`;
    }
  }
  attachStudio(engine);
  if (engine) signals = initSignals(engine, state, closeDrawers);
}

/* ==================== EVENT BINDINGS ==================== */
function bindEvents() {
  // Eco toggle
  document.getElementById("eco-toggle")?.addEventListener("click", () => setEcoMode(!state.ecoMode, { notify: true }));

  // Mobile nav
  const mobileBtn = document.getElementById("mobile-menu-btn");
  const mobileNav = document.getElementById("mobile-nav");
  mobileBtn?.addEventListener("click", () => {
    const open = mobileNav.hidden;
    mobileNav.hidden = !open;
    mobileBtn.setAttribute("aria-expanded", String(open));
  });
  mobileNav?.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
    mobileNav.hidden = true;
    mobileBtn?.setAttribute("aria-expanded", "false");
  }));

  document.getElementById("cutaway-link")?.addEventListener("click", () => switchDockTab("cutaway"));
  // Hero quick jumps
  document.getElementById("hero-quick-jumps")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.jumpExplode) {
      goToStudio();
      resetStudioView();
      switchDockTab("explode");
      const v = Number(btn.dataset.jumpExplode);
      setExplode(v, v * 0.8);
    } else if (btn.dataset.jumpSubsystem) {
      setExplode(0, 0);
      selectSubsystem(btn.dataset.jumpSubsystem, { scrollStudio: true, isolate: true, flyTo: true });
    }
  });

  // Drawers & fullscreen
  document.getElementById("btn-toggle-tree")?.addEventListener("click", () => toggleDrawer("left"));
  document.getElementById("btn-toggle-inspector")?.addEventListener("click", () => toggleDrawer("right"));
  document.getElementById("drawer-scrim")?.addEventListener("click", closeDrawers);
  document.querySelectorAll("[data-close-drawers]").forEach((b) => b.addEventListener("click", closeDrawers));
  document.getElementById("btn-studio-fullscreen")?.addEventListener("click", (e) => {
    const shell = document.getElementById("studio-shell");
    const isFs = Boolean(shell?.classList.toggle("is-fullscreen"));
    const btn = e.currentTarget;
    btn.setAttribute("aria-pressed", String(isFs));
    btn.setAttribute("aria-label", isFs ? "Thoát toàn màn hình Studio 3D" : "Toàn màn hình Studio 3D");
    const lbl = document.getElementById("fs-label");
    if (lbl) lbl.textContent = isFs ? "Thoát" : "Phóng to";
  });

  // Tree search & expand/collapse
  document.getElementById("tree-search")?.addEventListener("input", (e) => {
    state.treeSearch = e.target.value;
    renderTree();
  });
  document.getElementById("btn-expand-all-tree")?.addEventListener("click", (e) => {
    if (state.collapsedGroups.size < SUBSYSTEMS.length) {
      SUBSYSTEMS.forEach((s) => state.collapsedGroups.add(s.id));
      e.target.textContent = "Mở hết";
    } else {
      state.collapsedGroups.clear();
      e.target.textContent = "Thu gọn";
    }
    renderTree();
  });
  document.getElementById("part-tree")?.addEventListener("click", (e) => {
    const iso = e.target.closest("[data-iso-sub]");
    if (iso) {
      e.stopPropagation();
      selectSubsystem(iso.dataset.isoSub, { isolate: true, flyTo: true });
      return;
    }
    const partBtn = e.target.closest("[data-select-part]");
    if (partBtn) {
      selectPart(partBtn.dataset.selectPart, { isolate: state.isolateMode, flyTo: true });
      if (window.innerWidth <= 1180) closeDrawers();
      return;
    }
    const groupHead = e.target.closest("[data-action-group]");
    if (groupHead) {
      const id = groupHead.dataset.actionGroup;
      if (state.collapsedGroups.has(id)) state.collapsedGroups.delete(id);
      else state.collapsedGroups.add(id);
      selectSubsystem(id, { isolate: false, flyTo: true });
    }
  });

  // Inspector delegated clicks (subsystem part buttons)
  document.getElementById("inspector-content")?.addEventListener("click", (e) => {
    const p = e.target.closest("[data-select-part]");
    if (p) selectPart(p.dataset.selectPart, { isolate: state.isolateMode, flyTo: true });
  });

  // Top viewport mode pills
  document.querySelector(".mode-pills")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-vp-mode]");
    if (!btn) return;
    const mode = btn.dataset.vpMode;
    if (mode === "assemble") {
      state.isolateMode = false;
      engine?.setIsolateMode(false);
      setExplode(0, 0);
    } else if (mode === "explode-sys") {
      switchDockTab("explode");
      setExplode(0.85, 0);
    } else if (mode === "explode-all") {
      switchDockTab("explode");
      setExplode(0.9, 0.9);
    } else if (mode === "isolate") {
      toggleIsolate();
    } else if (mode === "reset") {
      resetStudioView();
    }
  });

  // Retry WebGL
  document.getElementById("btn-retry-webgl")?.addEventListener("click", init3DEngine);

  // Dock tabs & collapse
  document.querySelectorAll("[data-dock-tab]").forEach((t) => {
    t.addEventListener("click", () => switchDockTab(t.dataset.dockTab));
  });
  document.getElementById("btn-toggle-dock")?.addEventListener("click", (e) => {
    const dock = document.getElementById("control-dock");
    const collapsed = dock.classList.toggle("is-collapsed");
    e.currentTarget.setAttribute("aria-expanded", String(!collapsed));
  });

  // Explode sliders & presets
  document.getElementById("slider-sys-explode")?.addEventListener("input", (e) => {
    setExplode(Number(e.target.value) / 100, state.subExplode);
  });
  document.getElementById("slider-sub-explode")?.addEventListener("input", (e) => {
    setExplode(state.sysExplode, Number(e.target.value) / 100);
  });
  document.querySelectorAll("[data-explode-preset]").forEach((b) => {
    b.addEventListener("click", () => {
      const [s, p] = b.dataset.explodePreset.split(",").map(Number);
      setExplode(s / 100, p / 100);
    });
  });

  // Cutaway presets, sliders, invert, laser, clear
  document.getElementById("cutaway-presets")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-preset-id]");
    if (!btn) return;
    const preset = CROSS_SECTION_PRESETS.find((p) => p.id === btn.dataset.presetId);
    if (!preset) return;
    state.activePresetId = preset.id;
    for (const axis of AXES) {
      const src = preset.planes?.[axis] || {};
      state.planes[axis] = { enabled: Boolean(src.enabled), value: Number(src.value) || 0, invert: Boolean(src.invert) };
    }
    syncPlaneUI();
    engine?.applyCrossSectionPreset(preset);
  });

  document.getElementById("toggle-laser-helpers")?.addEventListener("change", (e) => {
    state.showLaserHelpers = e.target.checked;
    pushClippingToEngine();
  });

  document.getElementById("btn-clear-cutaway")?.addEventListener("click", () => {
    state.activePresetId = null;
    for (const axis of AXES) state.planes[axis] = { enabled: false, value: 0, invert: false };
    syncPlaneUI();
    pushClippingToEngine();
  });

  document.getElementById("cutaway-planes")?.addEventListener("input", (e) => {
    const axis = e.target.dataset.planeSlider;
    if (!axis) return;
    state.activePresetId = null;
    state.planes[axis].value = Number(e.target.value) / 100;
    state.planes[axis].enabled = true;
    syncPlaneUI();
    pushClippingToEngine();
  });
  document.getElementById("cutaway-planes")?.addEventListener("change", (e) => {
    const axis = e.target.dataset.planeEnable;
    if (!axis) return;
    state.activePresetId = null;
    state.planes[axis].enabled = e.target.checked;
    syncPlaneUI();
    pushClippingToEngine();
  });
  document.getElementById("cutaway-planes")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-plane-invert]");
    if (!btn) return;
    const axis = btn.dataset.planeInvert;
    state.planes[axis].invert = !state.planes[axis].invert;
    syncPlaneUI();
    pushClippingToEngine();
  });

  // Simulation switches
  document.querySelectorAll("[data-sim-key]").forEach((inp) => {
    inp.addEventListener("change", () => {
      const k = inp.dataset.simKey;
      state.sim[k] = inp.checked;
      engine?.setSimulationState({ [k]: inp.checked });
    });
  });

  // Accordion toggles (Context Cards & Workflow Steps)
  for (const wrapId of ["context-cards", "workflow-steps"]) {
    document.getElementById(wrapId)?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-toggle-detail]");
      if (!btn) return;
      const panel = document.getElementById(btn.dataset.toggleDetail);
      if (!panel) return;
      const expanding = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(expanding));
      const lbl = btn.querySelector("span");
      if (lbl) lbl.textContent = expanding ? "Thu gọn" : "Chi tiết";
      if (expanding) {
        panel.hidden = false;
        requestAnimationFrame(() => panel.classList.add("is-open"));
      } else {
        panel.classList.remove("is-open");
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (reduced) panel.hidden = true;
        else setTimeout(() => { if (!panel.classList.contains("is-open")) panel.hidden = true; }, 200);
      }
    });
  }

  // Architecture jumps & SYS detail modal
  document.getElementById("architecture-grid")?.addEventListener("click", (e) => {
    const det = e.target.closest("[data-sys-detail]");
    if (det) { openSubsystemDetail(det.dataset.sysDetail); return; }
    const btn = e.target.closest("[data-jump-sub-arch]");
    if (btn) selectSubsystem(btn.dataset.jumpSubArch, { scrollStudio: true, isolate: true, flyTo: true });
  });

  // Detail modal close & jump-to-3D
  document.getElementById("detail-modal")?.addEventListener("click", (e) => {
    if (e.target.closest("[data-dm-close]")) { closeDetailModal(); return; }
    const jmp = e.target.closest("[data-dm-jump-3d]");
    if (jmp) {
      const subId = jmp.getAttribute("data-dm-jump-3d");
      closeDetailModal({ restoreFocus: false });
      selectSubsystem(subId, { scrollStudio: true, isolate: true, flyTo: true });
      document.getElementById("garden-viewport")?.focus?.({ preventScroll: true });
    }
  });

  // Schematics filters & lightbox
  document.getElementById("schematic-filters")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-sch-cat]");
    if (!btn) return;
    state.schematicFilter = btn.dataset.schCat;
    renderSchematics();
  });
  const schGrid = document.getElementById("schematic-grid");
  schGrid?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-open-lb]");
    if (card) openLightbox(Number(card.dataset.openLb));
  });
  schGrid?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      const card = e.target.closest("[data-open-lb]");
      if (card) { e.preventDefault(); openLightbox(Number(card.dataset.openLb)); }
    }
  });
  document.querySelectorAll("[data-lb-close]").forEach((el) => el.addEventListener("click", closeLightbox));
  document.getElementById("lb-prev")?.addEventListener("click", () => openLightbox(state.lightboxIndex - 1));
  document.getElementById("lb-next")?.addEventListener("click", () => openLightbox(state.lightboxIndex + 1));
  document.getElementById("lb-zoom")?.addEventListener("click", (e) => {
    const wrap = document.getElementById("lb-img-wrap");
    const zoomed = wrap.classList.toggle("is-zoomed");
    e.currentTarget.setAttribute("aria-pressed", String(zoomed));
  });

  // BOM filters, search, edits, export, reset
  function filterBom(e) {
    const btn = e.target.closest("[data-bom-filter]");
    if (!btn) return;
    const id = btn.dataset.bomFilter;
    state.bomFilter = id === state.bomFilter && btn.classList.contains("sub-pill") ? "all" : id;
    document.querySelectorAll("#bom-filters button").forEach(button => {
      const active = button.dataset.bomFilter === state.bomFilter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    renderBomTable();
  }
  document.getElementById("bom-filters")?.addEventListener("click", filterBom);
  document.getElementById("bom-subtotals")?.addEventListener("click", filterBom);
  document.getElementById("bom-search")?.addEventListener("input", (e) => {
    state.bomSearch = e.target.value;
    renderBomTable();
  });
  document.getElementById("bom-tbody")?.addEventListener("input", (e) => {
    const id = e.target.dataset.bomQty || e.target.dataset.bomPrice;
    if (!id || !componentMap.has(id)) return;
    const comp = componentMap.get(id);
    const cur = getPricing(comp);
    const q = e.target.dataset.bomQty ? Math.max(0, Math.round(Number(e.target.value) || 0)) : cur.quantity;
    const pr = e.target.dataset.bomPrice ? Math.max(0, Math.round(Number(e.target.value) || 0)) : cur.unitPriceVnd;
    state.bomOverrides[id] = { quantity: q, unitPriceVnd: pr };
    saveBomOverrides();
    const cell = document.querySelector(`[data-bom-line="${CSS.escape(id)}"]`);
    if (cell) cell.textContent = fmtVnd(q * pr);
    syncAllBomViews({ skipTable: true });
    renderCostShares(getGrandTotal());
    const filtered = document.getElementById("bom-filtered-total");
    if (filtered && !filtered.hidden) {
      let sum = 0;
      for (const row of document.querySelectorAll("[data-bom-row]")) {
        sum += getPricing(componentMap.get(row.dataset.bomRow)).total;
      }
      filtered.textContent = `Tổng nhóm đang lọc: ${fmtVnd(sum)}`;
    }
  });
  document.getElementById("bom-tbody")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-bom-locate]");
    if (btn) selectPart(btn.dataset.bomLocate, { scrollStudio: true, isolate: true, flyTo: true });
  });
  document.getElementById("btn-export-csv")?.addEventListener("click", exportBomCsv);
  document.getElementById("btn-reset-bom")?.addEventListener("click", () => {
    state.bomOverrides = {};
    saveBomOverrides();
    syncAllBomViews();
    showToast("Đã khôi phục toàn bộ giá gốc tham khảo");
  });

  // Global keyboard shortcuts + Focus trap (Detail Modal > Lightbox > Drawers > Fullscreen)
  const trapTab = (modalEl, e) => {
    const focusables = [...modalEl.querySelectorAll('button:not([disabled]), a[href], summary, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    } else if (!modalEl.contains(document.activeElement)) {
      e.preventDefault(); first.focus();
    }
  };

  document.addEventListener("keydown", (e) => {
    const dm = document.getElementById("detail-modal");
    const dmOpen = dm && !dm.hidden;
    const lb = document.getElementById("lightbox");
    const lbOpen = lb && !lb.hidden;
    if (e.key === "Escape") {
      if (dmOpen) { closeDetailModal(); return; }
      if (lbOpen) { closeLightbox(); return; }
      const leftOpen = document.getElementById("studio-left")?.classList.contains("is-open");
      const rightOpen = document.getElementById("studio-right")?.classList.contains("is-open");
      if (leftOpen || rightOpen) { closeDrawers(); return; }
      if (signals?.active()) { signals.close(); return; }
      const shell = document.getElementById("studio-shell");
      if (shell?.classList.contains("is-fullscreen")) {
        shell.classList.remove("is-fullscreen");
        const fsBtn = document.getElementById("btn-studio-fullscreen");
        fsBtn?.setAttribute("aria-pressed", "false");
        fsBtn?.setAttribute("aria-label", "Toàn màn hình Studio 3D");
        const lbl = document.getElementById("fs-label");
        if (lbl) lbl.textContent = "Phóng to";
      }
      return;
    }
    if (dmOpen) {
      if (e.key === "Tab") trapTab(dm, e);
      return;
    }
    if (lbOpen) {
      if (e.key === "ArrowLeft") { openLightbox(state.lightboxIndex - 1); return; }
      if (e.key === "ArrowRight") { openLightbox(state.lightboxIndex + 1); return; }
      if (e.key === "Tab") trapTab(lb, e);
      return;
    }
    const tag = document.activeElement?.tagName;
    if ((e.key === "r" || e.key === "R") && tag !== "INPUT" && tag !== "TEXTAREA") {
      if (signals?.active()) { e.stopPropagation(); signals.recenter(); }
      else resetStudioView();
    }
  });
}

/* ==================== BOOT ==================== */
function boot() {
  try {
    const savedEco = localStorage.getItem(ECO_STORAGE_KEY);
    if (savedEco === "1") state.ecoMode = true;
    else if (savedEco === null && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) state.ecoMode = true;
  } catch { /* ignore */ }

  renderMetaAndHero();
  renderTree();
  renderInspector();
  updateBreadcrumb();
  renderCutawayPresets();
  syncPlaneUI();
  renderArchitecture();
  renderSchematics();
  renderBomFilters();
  renderBomTable();
  bindEvents();

  fxCtl = initOverview();
  setEcoMode(state.ecoMode);
  init3DEngine();
  const orbit = initOrbit((id,scrollStudio) => {
    closeDrawers();
    setExplode(0, 0);
    selectSubsystem(id, { scrollStudio, isolate: true, flyTo: true });
  }, () => state.selectedSubsystemId);
  initJourney(orbit);
}

boot();
