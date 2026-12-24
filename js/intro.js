// Tạo hạt từ mặt nạ chữ có dấu. Không phụ thuộc mạng hay thư viện hiệu ứng.
const dialog = document.getElementById("garden-intro");
const sky = document.getElementById("intro-sky");
const studio = document.getElementById("studio");
const viewport = document.getElementById("garden-viewport");
const studioReplay = document.getElementById("studio-replay");
const replay = document.getElementById("replay-intro");
const skip = document.getElementById("skip-intro");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = n => Math.min(1, Math.max(0, n));
const ramp = (t, a, b) => { const u = clamp((t - a) / (b - a)); return u*u*(3-2*u); };
const mix = (a,b,t) => a + (b-a)*t;
const tau = Math.PI*2;
const duration = 5100;
let engine, flight, raf, last, elapsed, w, h, ctx, mask, dots, stars, rect, dpr;
let failsafe, ready = false, positioned = false, autoEntry = !!dialog.dataset.enterStudio;
let running = false, spark;
export function attachStudio(instance) {
  engine = instance;
  ready = true;
  if (autoEntry && engine) {
    // Đặt mái về trạng thái khởi động ngay cả khi bỏ qua trước khung hình đầu.
    for (let i=0;i<35;i++) engine.model.updateSimulation(.05,0,engine.simState);
    engine.model.rootGroup.updateMatrixWorld(true);
    engine.renderer.shadowMap.needsUpdate=true;
  }
  if (autoEntry && !running && !location.hash) {
    // Bỏ qua khi tải chậm: đo lại sau khi đã tạo các thẻ phía trên Studio.
    positionStudio();
    enterStudio();
  } else if (running && positioned) positionStudio();
}

function layout() {
  w = dialog.clientWidth;
  h = dialog.clientHeight;
  dpr = Math.min(1.5, devicePixelRatio || 1);
  sky.width = Math.round(w*dpr);
  sky.height = Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if (positioned) positionStudio();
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

// Định vị trong lúc nền còn kín. Không cuộn qua các mục trung gian.
function positionStudio() {
  studio.scrollIntoView({block:"start", behavior:"instant"});
  rect=viewport.getBoundingClientRect();
  positioned=true;
  document.dispatchEvent(new Event("lab:studio"));
}

// Khớp phối cảnh với vùng trống giữa thanh chế độ và bảng điều khiển.
// Mỗi góc hộp bao phải nằm trong cả bốn mặt phẳng của hình chóp nhìn.
function fitCamera() {
  const {camera, controls, raycastTargets}=engine;
  const tan=Math.tan(camera.fov*Math.PI/360);
  const sx=tan*rect.width/rect.height*.91;
  const top=studio.querySelector(".vp-top-bar").getBoundingClientRect().bottom-rect.top;
  const bottom=rect.bottom-document.getElementById("control-dock").getBoundingClientRect().top;
  const up=tan*Math.max(.4, 1-2*(top+12)/rect.height);
  const down=tan*Math.max(.4, 1-2*(bottom+12)/rect.height);
  const inv=camera.quaternion.clone().invert();
  const v=controls.target.clone();
  let l=-Infinity,r=-Infinity,t=-Infinity,b=-Infinity;
  for (const mesh of raycastTargets) {
    if (!mesh.visible) continue;
    const g=mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    for (let i=0;i<8;i++) {
      v.set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z)
        .applyMatrix4(mesh.matrixWorld).sub(controls.target).applyQuaternion(inv);
      l=Math.max(l,v.z*sx-v.x);
      r=Math.max(r,v.z*sx+v.x);
      t=Math.max(t,v.z*up+v.y);
      b=Math.max(b,v.z*down-v.y);
    }
  }
  const distance=Math.max((l+r)/(2*sx),(t+b)/(up+down));
  if (!Number.isFinite(distance)) return;
  const offset=v.set((r-l)/2,(t-b+distance*(down-up))/2,0).applyQuaternion(camera.quaternion);
  controls.target.add(offset);
  camera.position.copy(controls.target).add(v.set(0,0,distance).applyQuaternion(camera.quaternion));
  engine.defaultTarget.copy(controls.target);
  engine.defaultCamPos.copy(camera.position);
}

function prepareFlight() {
  if (!engine || flight) return;
  const {camera,controls,camTween}=engine;
  // Xem lại intro từ một linh kiện sẽ trở về chính góc đang xem.
  if (camTween) {
    camera.position.copy(camTween.endPos);
    controls.target.copy(camTween.endTarget);
    engine.camTween=null;
    controls.update();
  }
  if (autoEntry) fitCamera();
  const end=camera.position.clone();
  const axis=end.clone().sub(controls.target);
  const scale=Math.max(1,Math.min(2.25, controls.maxDistance/axis.length()));
  const floor=new Map();
  engine.scene.getObjectByName("studio-pedestal-floor")?.traverse(o=>{
    if (o.material?.transparent) floor.set(o.material,o.material.opacity);
  });
  flight={end,floor,axis,scale};
}

function enterStudio() {
  if (!ready) return;
  if (!positioned) positionStudio();
  if (autoEntry && !flight && engine) fitCamera();
  if (engine && (!flight || elapsed<4880)) {
    // Vẽ đúng tư thế ngay trong khung hình bấm bỏ qua.
    engine.controls.update();
    engine.renderer.render(engine.scene,engine.camera);
  }
  autoEntry=false;
  studio.focus({preventScroll:true});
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
  const release = ramp(t,2540,3600);
  const move = ramp(t,2500,3680);
  const blend = ramp(t,3540,4700);
  if (t>=1650 && !positioned) positionStudio();
  if (t>=2570) {
    prepareFlight();
    if (flight) {
      // Chỉ thay đổi khoảng cách, giữ nguyên trục nhìn của OrbitControls.
      const u=ramp(t,2630,4880);
      // Lấy log khoảng cách để tốc độ phóng đại không tăng vọt lúc đến gần.
      engine.camera.position.copy(flight.end).addScaledVector(flight.axis,flight.scale**(1-u)-1);
    }
  }
  dialog.style.setProperty("--time",t/duration);
  dialog.style.setProperty("--caption",1-ramp(t,3180,4010));
  dialog.style.setProperty("--blend",ramp(t,2780,3650));
  if (t>=3650) studio.style.setProperty("--studio-ui",ramp(t,3650,5010));
  if (t>=2700 && flight) {
    const floorAlpha=ramp(t,3520,4630);
    for (const [material,opacity] of flight.floor) material.opacity=opacity*floorAlpha;
  }
  dialog.style.setProperty("--exit",1-ramp(t,4610,duration));
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.globalCompositeOperation="lighter";
  ctx.fillStyle="#96edc8";
  for (const [x,y,a,s] of stars) {
    ctx.globalAlpha=(.37+.22*Math.sin(a+t*.0017))*(1-blend);
    ctx.fillRect(x,y,s,s);
  }
  const cx=rect ? mix(w/2,rect.left+rect.width/2,move) : w/2;
  const cy=rect ? mix(h*.49,rect.top+rect.height/2,move) : h*.49;
  ctx.translate(cx,cy);
  const radius=Math.min(w*.40,h*.42);
  const burst=ramp(t,0,530), merge=ramp(t,270,1650);
  light(0,0,radius*(.26+burst*.98),"#46ffac",(.32+.44*Math.sin(burst*Math.PI))*(1-merge));
  const ringSize=radius*(.36+burst*.62+release*.12+.42*ramp(t,3350,4680));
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
function finishFlight() {
  if (!flight) return;
  engine.camera.position.copy(flight.end);
  for (const [material,opacity] of flight.floor) material.opacity=opacity;
}
function stop(enter=true) {
  if (!running) return;
  running=false;
  clearTimeout(failsafe);
  cancelAnimationFrame(raf);
  finishFlight();
  if (enter && !positioned) positionStudio();
  mask=spark=dots=stars=null;
  sky.width=sky.height=1;
  dialog.close();
  dialog.removeAttribute("style");
  studio.style.removeProperty("--studio-ui");
  if (enter) enterStudio();
  else autoEntry=false;
  flight=null;
  document.dispatchEvent(new Event("lab:resume"));
}
function frame(now) {
  if (!running || document.hidden) return;
  if (!dialog.open) return stop();
  elapsed+=last===null ? 0 : Math.min(100,now-last);
  last=now;
  // Chờ mô-đun Studio trong lúc chữ còn rõ, nút bỏ qua vẫn hoạt động.
  if (elapsed>2490 && !ready) elapsed=2490;
  if (elapsed>=duration) return stop();
  try { paint(elapsed); }
  catch (error) { console.warn("Kết thúc intro",error); stop(); return; }
  raf=requestAnimationFrame(frame);
}
function start() {
  if (running) return;
  running=true;
  positioned=false;
  rect=null;
  try {
    if (!dialog.open) dialog.showModal();
    document.dispatchEvent(new Event("lab:pause"));
    if (!ready) failsafe=setTimeout(()=>{if(!ready)stop();},9000);
    elapsed=0;
    last=null;
    ctx=sky.getContext("2d");
    layout();
    dialog.dispatchEvent(new Event("ready"));
    raf=requestAnimationFrame(frame);
  } catch { stop(); }
}
if (dialog.showModal) {
  replay.hidden=studioReplay.hidden=false;
  for (const button of [replay, studioReplay]) button.addEventListener("click",start);
  skip.addEventListener("click",()=>stop());
  dialog.addEventListener("cancel",e=>{e.preventDefault();stop();});
  dialog.addEventListener("close",()=>{ if(!dialog.open)stop(); });
  dialog.addEventListener("keydown",e=>e.stopPropagation());
  window.addEventListener("pagehide",()=>stop(false));
  window.addEventListener("hashchange",()=>stop(false));
  window.addEventListener("resize",()=>{
    if(!running)return;
    finishFlight();
    flight=null;
    layout();
  });
  reduced.addEventListener("change",()=>{if(reduced.matches)stop();});
  document.addEventListener("visibilitychange",()=>{
    if (!running) return;
    cancelAnimationFrame(raf);
    last=null;
    if (!document.hidden) raf=requestAnimationFrame(frame);
  });
  if(dialog.open)start();
}
