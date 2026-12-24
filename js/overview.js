/** Hiệu ứng trang tổng quan, độc lập với WebGL và dữ liệu cảm biến. */
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = x => Math.min(1, Math.max(0, x));
const ease = p => p * p * (3 - 2 * p);

export function initOverview() {
  const canvas = document.getElementById("fx-canvas");
  const ctx = canvas.getContext("2d");
  const counters = ["kpi-subsystems", "kpi-parts", "kpi-planes"].map(id => {
    const el = document.getElementById(id);
    const target = Number(el.textContent);
    el.closest("a").setAttribute("aria-label", target + " " + el.nextElementSibling.textContent);
    return { el, target };
  });
  const particles = Array.from({ length: 188 }, (_, i) => ({
    theta: i * 2.39996, radius: 1 + Math.sin(i * 71) * .055,
    size: .65 + (i % 5) * .22, depth: (i % 11) / 11
  }));
  let visible = false, raf = 0, elapsed = 0, last = null, complete = false;
  const lowMotion = () => reduced.matches || document.body.classList.contains("eco-mode");

  // Vành sáng theo tọa độ SVG của ảnh. Chỉ các hạt di chuyển, camera không đổi.
  function draw(ms) {
    const fade = 1 - ease(clamp((ms - 3750) / 1050));
    ctx.clearRect(0, 0, 672, 528);
    for (const p of particles) {
      const spread = 1 - ease(clamp((ms - p.depth * 400) / 1100));
      const angle = p.theta + ms * .00045 / p.radius;
      const r = p.radius + spread * p.depth * .68;
      const x = 336 + Math.cos(angle) * 290 * r;
      const y = 319 + Math.sin(angle) * 120 * r - spread * p.depth * 195;
      ctx.globalAlpha = fade * (.38 + .6 * p.depth);
      ctx.fillStyle = p.depth > .6 ? "#c3fa83" : "#5dfcca";
      ctx.fillRect(x, y, p.size, p.size);
    }
  }

  function tick(now) {
    raf = 0;
    if (last !== null && now - last < 32) { raf = requestAnimationFrame(tick); return; }
    elapsed += last === null ? 0 : now - last;
    last = now;
    if (!complete) {
      const t = clamp(elapsed / 950);
      for (const { el, target } of counters) el.textContent = String(Math.round(target * (1 - (1 - t) ** 3)));
      complete = t === 1;
    }
    if (ctx) draw(elapsed);
    if (elapsed < 4800) raf = requestAnimationFrame(tick);
  }

  function sync() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = null;
    if (lowMotion() || !visible || document.hidden) {
      if (lowMotion() || elapsed > 0) {
        counters.forEach(({ el, target }) => { el.textContent = String(target); });
        elapsed = 4800;
        ctx?.clearRect(0, 0, 672, 528);
      }
      return;
    }
    if (elapsed < 4800) raf = requestAnimationFrame(tick);
  }
  canvas.width = 1008;
  canvas.height = 792;
  ctx?.setTransform(1.5, 0, 0, 1.5, 0, 0);
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", sync);
  if ("IntersectionObserver" in window) {
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    viewport.observe(canvas);
    // Nội dung luôn có sẵn cho bàn phím và khi JS bị tắt.
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        reveal.unobserve(entry.target);
        if (!lowMotion()) entry.target.classList.add("enter-section");
      }
    });
    document.querySelectorAll(".context-grid, .workflow-block, .section-head, .team-banner").forEach(el => reveal.observe(el));
  }
  const schedule = initReadingProgress(lowMotion);
  initWorkflow(lowMotion);
  // Phản quang chạy dọc mặt kính, chỉ tính khi có con trỏ và không chạm WebGL.
  let shineFrame=0, pane=null, x=0, y=0;
  document.addEventListener("pointermove",e=>{
    if (lowMotion() || e.pointerType!=="mouse") return;
    const target=e.target.closest(".context-card,.workflow-step,.arch-card,.sch-card,.member-card,.kpi-chip,.studio-pane,.orb-card");
    if (target!==pane) {
      pane?.style.removeProperty("--glint");
      pane=target;
    }
    if(!pane)return;
    x=e.clientX;y=e.clientY;
    if(!shineFrame) shineFrame=requestAnimationFrame(()=>{
      shineFrame=0;
      if(!pane)return;
      const box=pane.getBoundingClientRect();
      pane.style.setProperty("--glint",(x-box.left)+"px "+(y-box.top)+"px");
    });
  },{passive:true});
  return { sync() { sync(); schedule(); } };
}

function initWorkflow(lowMotion) {
  const rail = document.getElementById("workflow-steps");
  const steps = Array.from(rail.children);
  if (steps.length < 2) return;
  const prev = document.getElementById("flow-prev");
  const next = document.getElementById("flow-next");
  const count = document.getElementById("flow-count");
  const nav = count.parentElement;
  let current = 0;
  function update() {
    nav.hidden = rail.scrollWidth <= rail.clientWidth + 1;
    if (nav.hidden) return;
    const stride = steps[1].offsetLeft - steps[0].offsetLeft;
    current = Math.min(steps.length - 1, Math.max(0, Math.round(rail.scrollLeft / stride)));
    const text = "Bước " + (current + 1) + " / " + steps.length;
    if (count.textContent !== text) count.textContent = text;
    prev.disabled = current === 0;
    next.disabled = current === steps.length - 1;
  }
  function go(index) {
    rail.scrollTo({ left: steps[index].offsetLeft - steps[0].offsetLeft, behavior: lowMotion() ? "instant" : "smooth" });
  }
  prev.addEventListener("click", () => go(Math.max(0, current - 1)));
  next.addEventListener("click", () => go(Math.min(steps.length - 1, current + 1)));
  rail.addEventListener("scroll", update, { passive: true });
  rail.addEventListener("focusin", event => {
    const index = steps.indexOf(event.target.closest("li"));
    if (!nav.hidden && index >= 0) go(index);
  });
  new ResizeObserver(update).observe(rail);
  update();
}

// Đo lại sau khi đổi kích thước, mở accordion hoặc lọc BOM.
function initReadingProgress(lowMotion) {
  const bar = document.querySelector(".reading-progress");
  const rail = document.createElement("nav");
  rail.className = "section-rail";
  rail.setAttribute("aria-label", "Chuyển nhanh giữa các mục");
  for (const link of document.querySelectorAll(".main-nav [data-nav]")) {
    const dot = document.createElement("a");
    dot.href = link.hash;
    dot.setAttribute("aria-label", link.textContent);
    rail.append(dot);
  }
  document.querySelector("main").after(rail);
  const links = Array.from(document.querySelectorAll(".main-nav a, .mobile-nav a[href^='#'], .section-rail a"));
  const sections = Array.from(document.querySelectorAll("#start, .scene-anchor, main > section[id]"));
  const headings = Array.from(document.querySelectorAll(".section-mini-head h2"), el => {
    const words = el.textContent.trim().split(/\s+/).map(word => {
      const span = document.createElement("span");
      span.textContent = word;
      return span;
    });
    el.replaceChildren(...words.flatMap((span,i) => i ? [" ", span] : [span]));
    return { el, words };
  });
  let raf = 0, active = "", cy = scrollY, last = 0;
  const selector = ".context-card, .workflow-step, .arch-card, .sch-card, .member-card, .hero-copy, .garden-map, .kpi-chip, .section-head, .team-banner";

  function paint(now) {
    raf = 0;
    if (document.hidden) return;
    const low = lowMotion();
    const height = innerHeight;
    const travel = Math.max(1, document.documentElement.scrollHeight - height);
    const dt = last ? Math.min(now-last, 50) : 16.67;
    const y = scrollY;
    // Chỉ làm mượt lớp hiệu ứng. Trình duyệt vẫn điều khiển cuộn và điểm neo.
    cy += (y-cy)*(1-Math.pow(.88, dt/16.67));
    if (low || Math.abs(y-cy) < .45 || Math.abs(y-cy) > height) cy = y;
    last = cy === y ? 0 : now;
    const lag = Math.max(-height*.16, Math.min(height*.16, y-cy));
    let id = sections[0].id;
    for (const section of sections) {
      if (section.getBoundingClientRect().top > Math.max(100, height*.32)) break;
      id = section.id;
    }
    const phase = document.getElementById("stage").dataset.phase;
    if (phase && ["start","map","studio"].includes(id)) id=phase;
    if (y >= travel-1) id = sections.at(-1).id;
    const cards = [];
    // Đọc toàn bộ bố cục trước khi cập nhật style. Danh sách có thể đổi khi lọc.
    if (!low) {
      for (const card of document.querySelectorAll(selector)) {
        const rect = card.getBoundingClientRect();
        if (rect.top > height*1.3 || rect.bottom < -height*.3) continue;
        const d = (2*(rect.top+lag)+rect.height-height)/(height+rect.height);
        const k = ease(clamp((Math.abs(d)-.28)/.72));
        cards.push([card, k ? (Math.sign(d)*k).toFixed(3) : ""]);
      }
    }
    const phases = headings.map(({el}) => clamp((height*.94-el.getBoundingClientRect().top-lag)/(height*.35)));
    bar.style.transform = "scaleX("+clamp(cy/travel)+")";
    for (const [card,k] of cards) {
      if (card.style.getPropertyValue("--tilt") !== k) {
        card.style.setProperty("--tilt", k);
        card.classList.toggle("scroll-tilt", Boolean(k));
      }
    }
    headings.forEach(({words},i) => words.forEach((word,j) => {
      const value = low ? "" : (.62+.38*ease(clamp(phases[i]*words.length-j))).toFixed(2);
      if (word.style.opacity !== value) word.style.opacity = value;
    }));
    if (cy !== y) schedule();
    if (id === active) return;
    const brand = document.querySelector(".brand");
    if (id==="start") brand.setAttribute("aria-current","location");
    else brand.removeAttribute("aria-current");
    active = id;
    for (const a of links) {
      const current = a.hash === "#" + id;
      a.classList.toggle("is-active", current);
      if (current) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
  }
  function schedule() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(paint);
  }
  document.addEventListener("lab:phase",schedule);
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", schedule);
  const observer = new ResizeObserver(schedule);
  sections.forEach(section => observer.observe(section));
  schedule();
  return schedule;
}
