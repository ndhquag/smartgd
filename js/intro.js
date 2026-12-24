// Tạo hạt từ mặt nạ chữ có dấu. Không phụ thuộc mạng hay thư viện hiệu ứng.
const dialog = document.getElementById("garden-intro");
const sky = document.getElementById("intro-sky");
const scene = dialog.querySelector(".intro-scene");
const replay = document.getElementById("replay-intro");
const skip = document.getElementById("skip-intro");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = n => Math.min(1, Math.max(0, n));
const ramp = (t, a, b) => { const u = clamp((t - a) / (b - a)); return u*u*(3-2*u); };
const mix = (a,b,t) => a + (b-a)*t;
const tau = Math.PI*2;
const duration = 5400;
let engine, preview, raf, last, elapsed, w, h, ctx, mask, dots, stars, mapRect, dpr;
let running = false, spark;
export function attachStudio(instance) { engine = instance; }

function layout() {
  w = dialog.clientWidth;
  h = dialog.clientHeight;
  dpr = Math.min(1.5, devicePixelRatio || 1);
  sky.width = Math.round(w*dpr);
  sky.height = Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  mapRect = document.querySelector(".garden-image").getBoundingClientRect();
  const lines = w < 760 && h > w*.8 ? ["Khu Vườn", "Thông Minh"] : ["Khu Vườn Thông Minh"];
  const font = '800 100px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.font = font;
  const units = Math.max(...lines.map(line => ctx.measureText(line).width))/100;
  const size = Math.min(w*.86/units, h*.22, 152);
  const width = Math.ceil(size*(units+.24)), height = Math.ceil(size*(lines.length*1.23+.25));
  mask = document.createElement("canvas");
  mask.width = Math.ceil(width*dpr);
  mask.height = Math.ceil(height*dpr);
  const m = mask.getContext("2d");
  m.scale(dpr,dpr);
  m.font = font.replace("100px", size+"px");
  m.textAlign = "center";
  const gradient = m.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0, "#6affc3");
  gradient.addColorStop(.46, "#eefff4");
  gradient.addColorStop(1, "#bdff72");
  m.fillStyle = gradient;
  lines.forEach((line,i) => m.fillText(line,width/2,height/2+size*(.34+1.23*(i-(lines.length-1)/2))));
  // Dùng chung một quầng sáng nhỏ cho các hạt nổi bật.
  spark = document.createElement("canvas");
  spark.width = spark.height = 32;
  const sc = spark.getContext("2d");
  const halo = sc.createRadialGradient(16,16,0,16,16,16);
  halo.addColorStop(0, "#f7ffdf");
  halo.addColorStop(.15, "#b3ffb6cc");
  halo.addColorStop(.36, "#56ffbc57");
  halo.addColorStop(1, "#12ffa600");
  sc.fillStyle = halo;
  sc.fillRect(0,0,32,32);
  const pixels = m.getImageData(0,0,mask.width,mask.height).data;
  const stride = Math.max(1,Math.sqrt(mask.width*mask.height/(w<700?9200:16500)));
  dots = [];
  for(let y=.5;y<mask.height;y+=stride) for(let x=.5;x<mask.width;x+=stride) {
    if (pixels[4*(Math.floor(y)*mask.width+Math.floor(x))+3] < 100) continue;
    const a = Math.random()*tau, k = Math.random();
    dots.push({x:x/dpr-width/2,y:y/dpr-height/2,a,k,
      radius:Math.sqrt(Math.random())*.69, size:Math.max(.95,stride/dpr*(.38+k*.51)),
      delay:k*.43 + .23*x/mask.width});
  }
  stars = Array.from({length:Math.min(270,Math.floor(w*.29))}, () =>
    [Math.random()*w,Math.random()*h,Math.random()*tau,Math.random()*1.5+.5]);
}

// Chỉ mượn WebGL khi Studio nằm ngoài vùng nhìn thấy.
function borrowScene() {
  const fallback = document.querySelector(".garden-image").cloneNode();
  fallback.removeAttribute("class");
  fallback.alt = "";
  scene.replaceChildren(fallback);
  const width = Math.min(w*1.38, h*1.11, 1390);
  scene.style.width = width+"px";
  scene.style.height = width*11/14+"px";
  const result = { width, restore() {}, draw() {} };
  if (!engine?.isPaused || engine.isInViewport || engine.selectedPartId || engine.selectedSubsystemId ||
      engine.currentSysExplode || engine.currentSubExplode ||
      Object.values(engine.clipState).some(p=>p.enabled)) return result;
  const { renderer, scene:world } = engine;
  const canopy = engine.partEntries.find(p => p.partId === "roof-canopy");
  const hinge = canopy?.object.children.find(child => child.isGroup);
  const canvas = renderer.domElement, parent = canvas.parentNode;
  const floor = world.getObjectByName("studio-pedestal-floor");
  if (!hinge || !floor) return result;
  const camera = engine.camera.clone();
  camera.aspect = 14/11;
  camera.fov = 30;
  camera.updateProjectionMatrix();
  result.restore = () => {
    parent.prepend(canvas);
    renderer.setSize(Math.max(1,parent.clientWidth),Math.max(1,parent.clientHeight),false);
    renderer.shadowMap.needsUpdate = true;
  };
  try {
    scene.replaceChildren(canvas);
    const size = Math.min(Math.floor(1080/renderer.getPixelRatio()),Math.ceil(width));
    renderer.setSize(size,Math.round(size*11/14),false);
    renderer.shadowMap.needsUpdate = true;
    let previous = -100;
    result.draw = t => {
      if (previous >= 4220 || t-previous < 32 || !engine.isPaused) return;
      previous = t;
      const distance = 1.35 - .35*ramp(t,2650,4220);
      camera.position.set(5.2*distance,1.04+4.36*distance,8.9*distance);
      camera.lookAt(0,1.04,0);
      const wasVisible = floor.visible;
      // Mượn tư thế mái của ảnh tổng quan trong đúng một lần vẽ.
      const angle = hinge.rotation.z;
      floor.visible = false;
      hinge.rotation.z = Math.PI*.28;
      try { renderer.render(world,camera); }
      finally { floor.visible = wasVisible; hinge.rotation.z = angle; }
    };
  } catch (err) {
    result.restore();
    scene.replaceChildren(fallback);
    result.restore = () => {};
    console.warn("Dùng ảnh dự phòng cho intro",err);
  }
  return result;
}

function light(x,y,r,color,alpha) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,"#f3ffed");
  g.addColorStop(.08,color);
  g.addColorStop(.33,color+"48");
  g.addColorStop(1,color+"00");
  ctx.fillStyle=g;
  ctx.globalAlpha=alpha;
  ctx.fillRect(x-r,y-r,r*2,r*2);
}
function paint(t) {
  const release = ramp(t,2650,3530);
  const move = ramp(t,3860,4940);
  const blend = ramp(t,4330,duration);
  if (t>4800) document.documentElement.style.setProperty("--handoff",ramp(t,4850,5180));
  dialog.style.setProperty("--time",t/duration);
  dialog.style.setProperty("--caption",1-blend);
  dialog.style.setProperty("--blend",blend);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  ctx.fillStyle="#96edc8";
  for (const [x,y,a,s] of stars) {
    ctx.globalAlpha=(.37+.22*Math.sin(a+t*.0017))*(1-blend);
    ctx.fillRect(x,y,s,s);
  }
  if (move && !preview?.settling) {
    mapRect=document.querySelector(".garden-image").getBoundingClientRect();
    if (preview) preview.settling=true;
  }
  const cx=mix(w/2,mapRect.left+mapRect.width/2,move);
  const cy=mix(h*.49,mapRect.top+mapRect.height/2,move);
  if (t>2690) {
    preview ||= borrowScene();
    const { width }=preview;
    const scale=mix(1,mapRect.width/width,move);
    preview.draw(t);
    scene.style.transform="translate3d("+(cx-width*scale/2)+"px,"+(cy-width*scale*11/28)+"px,0) scale("+scale+")";
    dialog.style.setProperty("--reveal",ramp(t,2770,3400)*(1-ramp(t,5090,5400)));
  }
  ctx.translate(cx,cy);
  const radius=Math.min(w*.43,h*.42);
  const burst=ramp(t,0,530), merge=ramp(t,270,1650);
  light(0,0,radius*(.26+burst*.98),"#46ffac",(.32+.44*Math.sin(burst*Math.PI))*(1-merge));
  const ringSize=radius*(.36+burst*.62+release*.09);
  for(let k=0;k<3;k++) {
    ctx.save();
    ctx.rotate((k-1)*.31 + t*.00012*(k-1));
    const ry=ringSize*(.26+.09*k);
    ctx.strokeStyle=["#a6ff67","#4efcb0","#7ddaff"][k];
    ctx.globalAlpha=(1-blend)*(.22-.135*merge+.24*release);
    ctx.lineWidth=1;
    ctx.beginPath();ctx.ellipse(0,0,ringSize,ry,0,0,tau);ctx.stroke();
    const a=k*2.1+t*.001;
    light(ringSize*Math.cos(a),ry*Math.sin(a),13,"#8effbf",.8*(1-blend));
    ctx.restore();
  }
  if(t<4150) {
    const fade=ramp(t,0,210)*(1-ramp(t,3320,4150));
    for (const d of dots) {
      const u=ramp(t,260+650*d.delay,1250+680*d.delay);
      const f=ramp(t,2500+d.delay*480,3150+d.delay*930);
      const a=d.a+(1-u)*1.9+f*2.4;
      const length=d.radius*burst*(1-u);
      const x=d.x*u*(1-f)+Math.cos(a)*(w*length+ringSize*f*(.9+d.k*.2));
      const y=d.y*u*(1-f)+Math.sin(a)*(h*length+ringSize*f*.38);
      ctx.globalAlpha=fade*(.46+d.k*.54)*(1-.63*u*(1-f))*(1-f*.46);
      ctx.fillStyle=d.k<.33?"#78fbd0":d.k<.78?"#bdfc81":"#f0fff9";
      if (d.k>.77 && (u<1 || f>0)) {
        const r=d.size*(2.8+.9*Math.sin(4*a+t*.006));
        ctx.drawImage(spark,x-r,y-r,r*2,r*2);
      } else {
        ctx.fillRect(x-d.size/2,y-d.size/2,d.size,d.size);
      }
    }
  }
  const ink=ramp(t,1300,1830)*(1-ramp(t,2480,2930));
  if(ink>0) {
    const mw=mask.width/dpr,mh=mask.height/dpr;
    ctx.shadowColor="#59ff8b";
    ctx.shadowBlur=24*dpr;
    ctx.globalAlpha=ink*.57;
    ctx.drawImage(mask,-mw/2,-mh/2,mw,mh);
    ctx.globalCompositeOperation="source-over";
    ctx.globalAlpha=ink;
    ctx.shadowBlur=6*dpr;
    ctx.drawImage(mask,-mw/2,-mh/2,mw,mh);
  }
  ctx.restore();
}
function stop() {
  if (!running) return;
  running=false;
  cancelAnimationFrame(raf);
  preview?.restore();
  preview=null;
  scene.replaceChildren();
  mask=spark=dots=stars=null;
  sky.width=sky.height=1;
  dialog.close();
  dialog.removeAttribute("style");
  document.documentElement.style.removeProperty("--handoff");
  document.dispatchEvent(new Event("lab:resume"));
}
function frame(now) {
  if (!running || document.hidden) return;
  if (!dialog.open) return stop();
  elapsed+=last===null ? 0 : Math.min(110,now-last);
  last=now;
  if (elapsed>=duration) return stop();
  try { paint(elapsed); }
  catch (error) { console.warn("Kết thúc intro",error); stop(); return; }
  raf=requestAnimationFrame(frame);
}
function start() {
  if (running) return;
  running=true;
  try {
    if (!dialog.open) {
      window.scrollTo({top:0,behavior:"instant"});
      dialog.showModal();
    }
    document.dispatchEvent(new Event("lab:pause"));
    elapsed=0;
    last=null;
    ctx=sky.getContext("2d");
    layout();
    dialog.dispatchEvent(new Event("ready"));
    raf=requestAnimationFrame(frame);
  } catch { stop(); }
}
if (dialog.showModal) {
  replay.hidden=false;
  replay.addEventListener("click",start);
  skip.addEventListener("click",stop);
  dialog.addEventListener("cancel",e=>{e.preventDefault();stop();});
  dialog.addEventListener("close",()=>{ if(!dialog.open)stop(); });
  dialog.addEventListener("keydown",e=>e.stopPropagation());
  window.addEventListener("pagehide",stop);
  window.addEventListener("hashchange",stop);
  window.addEventListener("resize",()=>{if(running){preview?.restore();preview=null;layout();}});
  reduced.addEventListener("change",()=>{if(reduced.matches)stop();});
  document.addEventListener("visibilitychange",()=>{
    if (!running) return;
    cancelAnimationFrame(raf);
    last=null;
    if (!document.hidden) raf=requestAnimationFrame(frame);
  });
  if(dialog.open)start();
}
