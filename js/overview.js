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
  initReadingProgress();
  initWorkflow(lowMotion);
  return { sync };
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
function initReadingProgress() {
  const bar = document.querySelector(".reading-progress");
  const links = Array.from(document.querySelectorAll(".main-nav a, .mobile-nav a[href^='#']"));
  const sections = Array.from(document.querySelectorAll("main > section[id]"));
  let raf = 0, active = "";
  function paint() {
    raf = 0;
    const travel = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const progress = clamp(scrollY / travel);
    let id = sections[0].id;
    for (const section of sections) {
      if (section.getBoundingClientRect().top > Math.max(100, innerHeight * .32)) break;
      id = section.id;
    }
    if (progress >= .999) id = sections[sections.length - 1].id;
    bar.style.transform = `scaleX(${progress})`;
    if (id === active) return;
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
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  document.addEventListener("visibilitychange", schedule);
  new ResizeObserver(schedule).observe(document.querySelector("main"));
  paint();
}
