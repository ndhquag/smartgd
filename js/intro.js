// Tiêu đề, quỹ đạo và Studio cùng dùng vị trí cuộn của một khung cố định.
const el = id => document.getElementById(id);
const track=el("start"), stage=el("stage"), studio=el("studio-view"), viewport=el("garden-viewport");
const map=el("orbitalView"), intro=el("garden-intro"), canvas=el("intro-sky");
const ctx=canvas.getContext("2d");
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const low=()=>reduced.matches || document.body.classList.contains("eco-mode");
const clamp=x=>Math.min(1,Math.max(0,x));
const ramp=(t,a,b)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x);};
const tau=2*Math.PI;
const floor=new Map();
let engine,orbit,rect,w,h,dpr,range,top,raf=0,last=0,progress=null,phase;
let stars=[],seeds=[],glow,dy=0,dx=0,baseZoom=.4,covered=false;
export function attachStudio(instance) {
  engine=instance;
  if (!engine) return;
  // Đặt mái về tư thế khởi động trước khi đo hình chiếu.
  for(let i=0;i<35;i++) engine.model.updateSimulation(.05,0,engine.simState);
  engine.model.rootGroup.updateMatrixWorld(true);
  engine.renderer.shadowMap.needsUpdate=true;
  floor.clear();
  engine.scene.getObjectByName("studio-pedestal-floor")?.traverse(node=>{
    if (node.material?.transparent) floor.set(node.material,node.material.opacity);
  });
  rect=viewport.getBoundingClientRect();
  fitCamera();
  // Giữ cuộn dọc xuyên suốt. Alt + cuộn, pinch và toàn màn hình vẫn dùng OrbitControls.
  engine.renderer.domElement.addEventListener("wheel",e=>{
    if (!e.altKey && !e.ctrlKey && !el("studio-shell").classList.contains("is-fullscreen")) e.stopImmediatePropagation();
  },{capture:true,passive:true});
  if (phase) measure();
}

// Khớp phối cảnh với vùng trống giữa thanh chế độ và bảng điều khiển.
// Mỗi góc hộp bao phải nằm trong cả bốn mặt phẳng của hình chóp nhìn.
function fitCamera() {
  const {camera, controls, raycastTargets}=engine;
  const tan=Math.tan(camera.fov*Math.PI/360);
  const sx=tan*rect.width/rect.height*.91;
  const toolbar=studio.querySelector(".vp-top-bar");
  const top=toolbar.offsetTop+toolbar.offsetHeight;
  const bottom=rect.height-el("control-dock").offsetTop;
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

// Điểm đích lấy trực tiếp từ hai dòng tiêu đề, dùng cùng font và khoảng cách chữ.
function particles() {
  if (!ctx) return;
  dpr=Math.min(devicePixelRatio||1,1.5);
  canvas.width=Math.round(w*dpr);
  canvas.height=Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  let seed=1997;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const mask=document.createElement("canvas");
  mask.width=w; mask.height=h;
  const ink=mask.getContext("2d",{willReadFrequently:true});
  const title=el("intro-title"), style=getComputedStyle(title);
  const size=parseFloat(style.fontSize), line=parseFloat(style.lineHeight);
  ink.font=style.fontWeight+" "+size+"px "+style.fontFamily;
  ink.letterSpacing=style.letterSpacing;
  ink.wordSpacing=style.wordSpacing;
  ink.textAlign="center";
  const center=title.offsetTop+title.offsetParent.offsetTop+title.offsetHeight/2;
  for (const [i,word] of ["Khu Vườn","Thông Minh"].entries()) {
    ink.fillText(word,w/2,center+(i-.5)*line+size*.34);
  }
  const pixels=ink.getImageData(0,0,mask.width,mask.height).data;
  const step=Math.max(1,Math.round(size/36));
  seeds=[];
  for(let y=0;y<h;y+=step) for(let x=0;x<w;x+=step) {
    if(pixels[(y*mask.width+x)*4+3]<120) continue;
    seeds.push({x,y,angle:random()*tau,z:random(),s:random(),delay:random()*.05});
  }
  stars=Array.from({length:Math.min(2200,Math.floor(w*1.35))},()=>[random(),random(),random(),random()]);
  glow=document.createElement("canvas");
  glow.width=glow.height=42;
  const g=glow.getContext("2d"), light=g.createRadialGradient(21,21,0,21,21,21);
  light.addColorStop(0,"#ffffff");light.addColorStop(.1,"#ceffef");light.addColorStop(.26,"#4fffc995");light.addColorStop(1,"#17ffc100");
  g.fillStyle=light;g.fillRect(0,0,42,42);
}

function paintSky(p) {
  if(!ctx || p>=.94)return;
  ctx.clearRect(0,0,w,h);
  const focus=ramp(p,.26,.51), exit=ramp(p,.61,.93);
  const cx=w*.5,cy=h*.5;
  const rx=Math.min(w*.445,h*.84), ry=Math.min(h*.345,w*.38);
  ctx.save();
  ctx.translate(cx,cy);
  ctx.globalCompositeOperation="lighter";
  // Độ sâu và bán kính của các vành sáng thay đổi theo cuộn.
  for(let j=0;j<3;j++){
    ctx.save();
    ctx.rotate((j===0?-.24:j===1?.24:-.48)*(1-focus)+p*.25);
    const a=rx*(1+j*.09)*(1+exit*.62),b=ry*(1-j*.14);
    const line=ctx.createLinearGradient(-a,0,a,0);
    line.addColorStop(0,"#75ffc3");line.addColorStop(.31,"#5fecfd24");line.addColorStop(.68,"#99ff7422");line.addColorStop(1,"#afff71");
    ctx.strokeStyle=line;ctx.globalAlpha=(.7-j*.18)*(1-focus*.86);
    ctx.beginPath();ctx.ellipse(0,0,a,b,0,0,tau);ctx.stroke();
    for(let i=0;i<4;i++){
      const t=(i*.5+j*.24)*Math.PI+p*(j+2),r=i===0?15:7;
      ctx.drawImage(glow,a*Math.cos(t)-r,b*Math.sin(t)-r,2*r,2*r);
    }
    ctx.restore();
  }
  for(const [a,b,z,k] of stars){
    let x,y;
    if(k<.65){
      const theta=tau*a+p*(.45+z);
      const jitter=(b-.5)*(.05+z**4*.48);
      const f=(1+jitter)*(1+exit*.48);
      const tilt=-.24*(1-focus)+p*.25;
      const u=rx*f*Math.cos(theta),v=ry*f*Math.sin(theta);
      x=u*Math.cos(tilt)-v*Math.sin(tilt);
      y=u*Math.sin(tilt)+v*Math.cos(tilt);
    } else {
      const f=1+p*z*1.2;
      x=(a-.5)*w*f;y=(b-.5)*h*f;
    }
    const s=.5+z**3*1.6;
    ctx.globalAlpha=(.23+.6*z)*(1-.63*focus);
    if(z>.945) ctx.drawImage(glow,x-5,y-5,10,10);
    else {ctx.fillStyle=b>.53?"#88ffda":"#c5fb92";ctx.fillRect(x,y,s,s);}
  }
  if(p>.017 && p<.42) for(const d of seeds){
    const f=ramp(p,.089+d.delay,.296+d.delay);
    const a=d.angle+f*(1.1+d.s);
    const r=(.42+d.z*.72)*(1+exit*.5);
    const x=(d.x-cx)*(1-f)+rx*Math.cos(a)*f*r;
    const y=(d.y-cy)*(1-f)+ry*Math.sin(a)*f*r;
    const s=.9+d.s*1.45;
    ctx.globalAlpha=ramp(p,.017,.094)*(1-ramp(p,.238,.41))*(.32+.68*d.z);
    if (d.s>.86) ctx.drawImage(glow,x-6,y-6,12,12);
    else {ctx.fillStyle=d.z>.46?"#b4ff8a":"#ccfff1";ctx.fillRect(x,y,s,s);}
  }
  ctx.restore();
}

function measure(){
  w=stage.clientWidth;h=stage.clientHeight;
  const lastRange=range;
  range=el("studio").offsetTop;
  top=track.getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(stage).top);
  // Khi xoay máy, giữ đúng khung Studio nếu vừa đứng tại mốc tương tác.
  if (lastRange && lastRange!==range && phase==='studio' &&
      (studio.classList.contains('tracing') || Math.abs(scrollY-top-lastRange)<10)) {
    progress=1;
    window.scrollTo({top:top+range,behavior:'instant'});
  }
  const shell=studio.querySelector(".viewport-frame").getBoundingClientRect();
  rect={width:viewport.clientWidth,height:viewport.clientHeight};
  // Lọc theo thao tác của người dùng để đổi kích thước không làm mất góc đã chọn.
  if(engine && !engine.camTween && !engine.selectedPartId && !engine.selectedSubsystemId &&
      engine.camera.position.distanceToSquared(engine.defaultCamPos)<.0001 &&
      !engine.currentSysExplode && !engine.currentSubExplode) fitCamera();
  const stageRect=stage.getBoundingClientRect(), field=el("orb-stage").getBoundingClientRect();
  dx=w/2-(shell.left+shell.width/2-stageRect.left);
  dy=field.top+field.height/2-shell.top-shell.height/2;
  baseZoom=Math.max(.19,Math.min(.61,field.height*.54/rect.height,w*.315/rect.width));
  particles();
  last=0;
  schedule();
}

function update(now) {
  raf=0;
  if(document.hidden||!range)return;
  const raw=(scrollY-top)/range, target=clamp(raw);
  const simple=low();
  const dt=last?Math.min(50,now-last):16;
  if(progress===null||simple||raw>1.22) progress=target;
  else progress+=(target-progress)*(1-Math.exp(-dt/62));
  if(Math.abs(target-progress)<.00065)progress=target;
  last=now;
  const p=progress;
  // Từ phần tổng quan trở đi chỉ thanh tiến trình và các thẻ cần theo dõi cuộn.
  if (raw>2 && phase==="studio" && stage.style.getPropertyValue("--exit")==="1") return;
  const next=p<.274?"start":p<.797?"map":"studio";
  const ui=ramp(p,.712,.942), showMap=ramp(p,.172,.33)*(1-ramp(p,.61,.79));
  const cameraIn=ramp(p,.21,.384), approach=ramp(p,.566,.945);
  const out=clamp((raw-1)*range/h);
  const props=stage.style;
  props.setProperty("--copy",1-ramp(p,.035,.139));
  props.setProperty("--lift",simple?0:ramp(p,.015,.205));
  props.setProperty("--light",1-ui);
  props.setProperty("--map",showMap);
  props.setProperty("--ui",ui);
  props.setProperty("--exit",simple?0:ramp(out,.12,.94));
  props.setProperty("--model",cameraIn);
  props.setProperty("--sky",1-ramp(p,.65,.935));
  const delta=1-approach;
  props.setProperty("--dx",dx*delta+"px");props.setProperty("--dy",dy*delta+"px");
  // Giữ đúng tâm và góc do người xem chọn, dùng ống kính của Studio để phóng đại.
  if(engine){
    const floorAlpha=.12*cameraIn+.88*ramp(p,.74,.95);
    for(const [material,opacity] of floor)material.opacity=opacity*floorAlpha;
    const lens=simple ? (p<.78?baseZoom:1) : (baseZoom*(.56+.4*cameraIn+.08*ramp(p,.305,.655)))**(1-approach);
    if(engine.camera.zoom!==lens){
      engine.camera.zoom=lens;
      engine.camera.updateProjectionMatrix();
    }
  }
  if(phase!==next) {
    if (phase==="map") orbit?.leave(next);
    phase=stage.dataset.phase=next;
    map.inert=phase!=="map";
    studio.inert=phase!=="studio";
    intro.inert=phase!=="start";
    document.dispatchEvent(new Event("lab:phase"));
  }
  stage.classList.toggle("in-flight",ui<1);
  if(p<.94 && el("studio-shell").classList.contains("is-fullscreen")) el("btn-studio-fullscreen").click();
  // Đặt canvas đã khuất ra ngoài vùng nhìn để IntersectionObserver dừng WebGL.
  if(covered!==(p<.188)) {covered=p<.188;stage.classList.toggle("covered",covered);}
  orbit?.scrub(showMap,simple?0:(ramp(p,.17,.39)-1)*.84+ramp(p,.59,.8)*.92+(p-.48)*.66);
  if (p<.935) paintSky(simple?(p<.22?0:.52):p);
  if(progress!==target)schedule();
}
function schedule(){if(!raf&&!document.hidden)raf=requestAnimationFrame(update);}
export function initJourney(controller){
  orbit=controller;
  new ResizeObserver(measure).observe(stage);
  document.fonts.ready.then(measure);
  const hints=studio.querySelector(".vp-hint");
  const full=el("studio-shell");
  new MutationObserver(()=>{
    hints.textContent=full.classList.contains("is-fullscreen")?"Kéo để xoay · Cuộn để zoom":"Kéo để xoay · Alt + cuộn để zoom";
  }).observe(full,{attributes:true,attributeFilter:["class"]});
  addEventListener("scroll",schedule,{passive:true});
  addEventListener("pageshow",schedule);
  document.addEventListener("visibilitychange",schedule);
  document.addEventListener("lab:motion",schedule);
  reduced.addEventListener("change",schedule);
  measure();
}
