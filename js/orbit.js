// Bản đồ độc lập với camera của Studio. Dùng dữ liệu phân hệ thay cho tuyến mẫu.
import { SUBSYSTEMS, COMPONENTS } from "./data/project-data.js?v=school1";

const paths = [
  "M2 8l10-5 10 5-10 5z M2 12l10 5 10-5M2 16l10 5 10-5",
  "M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3",
  "M2 11l10-8 10 8M5 10v11h14V10M9 21v-7h6v7",
  "M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13zM9 15q0 3 3 3",
  "M8 3h8m-6 0v8l-6 9q0 1 1 1h14q1 0 1-1l-6-9V3M8 15h8",
  "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  "M3 11v3m4-8v12m5-15v18m5-14v10m4-7v4"
];
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const tau=2*Math.PI;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function initOrbit(navigate, currentId) {
  const el=id=>document.getElementById(id);
  const panel=el("orbitalView"), stage=el("orb-stage"), sky=el("orb-sky"), dock=el("orb-dock");
  const ctx=sky.getContext("2d");
  if (!ctx) return;
  let visible=false, scrollAngle=0, pending=null;
  const low=()=>reduced.matches || document.body.classList.contains("eco-mode");
  const stars=Array.from({length:140},()=>[Math.random(),Math.random(),Math.random()]);
  let w,h,cw,ch,raf=0,last=0,clock=0,active=-1,drag=null,velocity=0;
  let yaw=0,pitch=1.02,roll=0,focus=null,multi=false,auto=false,view=0;
  const modes=[1.02,1.46,.68], labels=["Góc nghiêng","Nhìn từ trên","Nhìn ngang"];
  const nodes=SUBSYSTEMS.map((sub,i)=>{
    const card=document.createElement("button"), button=document.createElement("button");
    const id=String(i+1).padStart(2,"0");
    card.type=button.type="button";
    card.className="orb-card";
    card.style.setProperty("--c",sub.color);
    card.dataset.index=i;
    card.innerHTML='<span>'+sub.code+'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[i]+'"/></svg></span><strong></strong><small></small>';
    card.querySelector("strong").textContent=sub.shortName;
    card.querySelector("small").textContent=COMPONENTS.filter(c=>c.subsystemId===sub.id).length+" linh kiện";
    button.textContent=id;
    button.setAttribute("aria-label",sub.name);
    button.title=sub.shortName;
    button.addEventListener("click",()=>choose(i));
    card.addEventListener("click",e=>{
      if (e.detail===0) choose(i);
    });
    dock.append(button);
    stage.append(card);
    return {sub,card,button,phase:tau*i/SUBSYSTEMS.length,x:0,y:0,vx:0,vy:0};
  });

  function select(i) {
    if (active===i) return;
    active=i;
    nodes.forEach(({button,card},j)=>{
      button.setAttribute("aria-pressed",String(i===j));
      card.setAttribute("aria-pressed",String(i===j));
    });
    el("orb-name").textContent=nodes[i].sub.name;
  }
  function spin(enabled) {
    if(enabled) pending=null;
    auto=enabled;
    el("orb-auto").setAttribute("aria-pressed",String(auto));
    wake();
  }
  function choose(i) {
    pending=nodes[i].sub.id;
    spin(false);
    velocity=0;
    select(i);
    focus=yaw+wrap(-nodes[i].phase-yaw);
    if (low()) { yaw=focus; focus=null; }
    wake();
  }
  function layout() {
    w=stage.clientWidth; h=stage.clientHeight;
    cw=nodes[0].card.offsetWidth;
    ch=Math.max(...nodes.map(n=>n.card.offsetHeight));
    const ratio=Math.min(devicePixelRatio||1,1.5);
    sky.width=Math.round(w*ratio);sky.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    wake();
  }
  function reset() {
    pending=null;
    drag=focus=null;
    view=yaw=roll=velocity=0;
    pitch=modes[0]; multi=false;
    el("orb-mode").setAttribute("aria-pressed","false");
    el("orb-view").textContent=labels[0];
    nodes.forEach(n=>{
      n.x=n.y=n.vx=n.vy=0;
      n.card.classList.remove("dragging");
    });
    select(0);
    spin(false);
  }

  // Lấy cùng một phép chiếu cho đường quỹ đạo, vị trí neo và thẻ.
  function project(angle,i) {
    const x=Math.sin(angle), z=Math.cos(angle);
    const d=multi ? .13*Math.sin(i*2.4) : 0;
    const y=d*Math.cos(pitch)+z*Math.sin(pitch);
    const depth=z*Math.cos(pitch)-d*Math.sin(pitch);
    const scale=1/(1-.12*depth);
    const a=x*Math.cos(roll)-y*Math.sin(roll);
    const b=x*Math.sin(roll)+y*Math.cos(roll);
    const rx=Math.min(w*.397, w/2-cw*.56, h*.93);
    // Giãn hai thẻ ở xa trên màn hình hẹp.
    const spread=w<540 ? 1+.32*(1-Math.abs(a)) : 1;
    const ry=Math.max(12,h*.5-ch*.6);
    return {x:w/2+a*rx*scale*spread, y:h/2+b*ry*scale, depth, scale};
  }

  function background() {
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle="#dbfff2";
    for (const [a,b,k] of stars) {
      ctx.globalAlpha=.16+k*.55;
      ctx.fillRect((a*w+20*Math.sin(yaw)*k+w)%w,b*h,1+k,1+k);
    }
    ctx.globalAlpha=1;
    for(let i=0;i<(multi?nodes.length:1);i++){
      ctx.beginPath();
      for(let j=0;j<=96;j++){
        const p=project(tau*j/96,i);
        if(!j)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
      }
      ctx.strokeStyle=multi?nodes[i].sub.color+"52":"#7fffc090";
      ctx.stroke();
    }
    ctx.save();ctx.translate(w/2,h/2);
    const r=Math.max(25,Math.min(w*.21,h*.40,275));
    for(let j=0;j<3;j++) {
      const angle=j*1.04+.26*clock+(yaw+scrollAngle)*.3;
      const radius=r*(.9+j*.12);
      ctx.rotate(angle);
      ctx.strokeStyle=["#38eebb62","#bef97152","#79d9ff42"][j];
      ctx.beginPath();ctx.ellipse(0,0,radius,radius*(.37+.19*Math.cos(clock+j)),0,0,tau);ctx.stroke();
      ctx.fillStyle="#aaffde";
      ctx.beginPath();ctx.arc(radius,0,2.6,0,tau);ctx.fill();
      ctx.rotate(-angle);
    }
    ctx.restore();
  }
  function wake() {
    if (!raf && !document.hidden && visible) raf=requestAnimationFrame(draw);
  }
  function draw(now) {
    raf=0;
    if(!visible||document.hidden)return;
    const dt=clamp((now-last)/1000,.001,.043);
    last=now;
    if(focus!==null) {
      yaw+=(focus-yaw)*(1-Math.exp(-dt*10));
      if(Math.abs(focus-yaw)<.002){yaw=focus;focus=null;}
    } else if (!drag) {
      if(auto) {yaw+=dt*.18;clock+=dt;}
      yaw+=velocity*dt;
      velocity*=Math.exp(-dt*6);
      if(Math.abs(velocity)<.008)velocity=0;
    }
    const positions=nodes.map((n,i)=>project(n.phase+yaw+scrollAngle,i));
    if (focus===null && (auto||velocity||drag?.index===-1)) {
      select(positions.reduce((best,p,i)=>p.depth>positions[best].depth?i:best,0));
    }
    // Giữ khoảng hở cho các thẻ cùng hàng, kể cả khi nhìn ngang.
    const gapX=cw*1.025+6, gapY=ch*1.04+6;
    for(let pass=0;pass<7;pass++) {
      for(let i=0;i<positions.length;i++) {
        const p=positions[i];
        for(let j=0;j<i;j++) {
          const q=positions[j], dx=p.x-q.x, dy=p.y-q.y;
          const x=gapX-Math.abs(dx), y=gapY-Math.abs(dy);
          if(x<=0||y<=0) continue;
          if(x/gapX<y/gapY) {
            const shift=(dx<0?-1:1)*x*.51; p.x+=shift;q.x-=shift;
          } else {
            const shift=(dy<0?-1:1)*y*.51; p.y+=shift;q.y-=shift;
          }
        }
      }
      for(const p of positions) {
        p.x=clamp(p.x,cw*.54+4,w-cw*.54-4);
        p.y=clamp(p.y,ch*.54+4,h-ch*.54-4);
      }
    }
    background();
    let moving=false;
    nodes.forEach((n,i)=>{
      const p=positions[i], held=drag?.index===i, front=i===active;
      if (!held && (n.x||n.y)) {
        // Lò xo tắt dần. Chia nhỏ bước để thẻ ổn định cả ở tốc độ khung hình thấp.
        const steps=Math.ceil(dt*120), t=dt/steps, k=multi?115:245;
        for(let j=0;j<steps;j++){
          n.vx-=t*(k*n.x+1.53*Math.sqrt(k)*n.vx);
          n.vy-=t*(k*n.y+1.53*Math.sqrt(k)*n.vy);
          n.x+=n.vx*t; n.y+=n.vy*t;
        }
        if(low() || Math.hypot(n.x,n.y,n.vx,n.vy)<.3) n.x=n.y=n.vx=n.vy=0;
        else moving=true;
      }
      const sc=held?1:clamp(p.scale*(front?1.015:.94),.72,1.18);
      const x=clamp(p.x+n.x,cw*sc*.5+3,w-cw*sc*.5-3);
      const y=clamp(p.y+n.y,ch*sc*.5+4,h-ch*sc*.5-4);
      if (Math.hypot(n.x,n.y)>4) {
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(x,y);ctx.setLineDash([4,5]);
        ctx.strokeStyle=n.sub.color;ctx.stroke();ctx.setLineDash([]);
      }
      const tilt=front||held?0:((x/w)-.5)*-38;
      n.card.style.setProperty("--shine", (50+36*Math.sin(yaw+scrollAngle+n.phase))+"%");
      n.card.style.transform="translate3d("+x+"px,"+y+"px,0) translate(-50%,-50%) perspective(760px) rotateY("+tilt+"deg) scale("+sc+")";
      n.card.style.opacity=front||held?1:.87+.11*p.depth;
      n.card.style.zIndex=held?300:front?250:Math.round(100+p.depth*70);
    });
    if (moving||auto||velocity||focus!==null) wake();
  }

  function launchNode(i) {
    if (i<0)return;
    choose(i);
    pending=null;
    navigate(nodes[i].sub.id,true);
  }
  stage.addEventListener("pointerdown",e=>{
    if(drag||e.button!==0)return;
    const index=Number(e.target.closest(".orb-card")?.dataset.index??-1);
    drag={id:e.pointerId,index,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,moved:false};
    stage.setPointerCapture(e.pointerId);
    focus=null; velocity=0; spin(false);
  });
  stage.addEventListener("pointermove",e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(e.pointerType==="mouse"&&!(e.buttons&1))return release(e,true);
    if(!drag.moved && Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<6)return;
    drag.moved=true;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;
    if(drag.index<0) {
      pending=null;
      if(e.shiftKey)roll=clamp(roll+dx*.009,-.52,.52);
      else {yaw+=dx*.008;pitch=clamp(pitch+dy*.008,.66,1.51);velocity=low()?0:clamp(dx*.17,-2,2);}
    } else {
      const n=nodes[drag.index];
      n.card.classList.add("dragging");
      n.x+=dx;n.y+=dy;n.vx=n.vy=0;
    }
    wake();
  });
  function release(e,cancel) {
    if(!drag||e && drag.id!==e.pointerId)return;
    const {index,moved}=drag;
    drag=null;
    if(cancel)velocity=0;
    if(index>=0) {
      nodes[index].card.classList.remove("dragging");
      if(!moved&&!cancel) {
        if(index===active)launchNode(index);
        else choose(index);
      }
    }
    wake();
  }
  stage.addEventListener("pointerup",e=>release(e,false));
  for(const type of ["lostpointercapture","pointercancel"])stage.addEventListener(type,e=>release(e,true));
  window.addEventListener("blur",()=>release(null,true));
  el("orb-auto").onclick=()=>{focus=null;spin(!auto);};
  el("orb-view").onclick=()=>{
    view=(view+1)%modes.length;pitch=modes[view];roll=0;
    el("orb-view").textContent=labels[view];wake();
  };
  el("orb-mode").onclick=e=>{multi=!multi;e.currentTarget.setAttribute("aria-pressed",String(multi));wake();};
  el("orb-reset").onclick=reset;
  el("orb-open").onclick=()=>launchNode(active);
  panel.addEventListener("keydown",e=>{
    e.stopPropagation();
    if(e.key==="ArrowRight"||e.key==="ArrowLeft") {
      e.preventDefault();
      const i=(active+(e.key==="ArrowRight"?1:-1)+nodes.length)%nodes.length;
      choose(i);nodes[i].button.focus({preventScroll:true});
    } else if(e.key==="Enter" && (dock.contains(e.target)||stage.contains(e.target))){
      e.preventDefault();
      launchNode(nodes.findIndex(n=>n.button===e.target||n.card===e.target));
    }
  });
  new ResizeObserver(layout).observe(stage);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){cancelAnimationFrame(raf);raf=0;release(null,true);}
    else wake();
  });
  if (matchMedia("(pointer: coarse)").matches) {
    el("orb-hint").textContent="Vuốt ngang để xoay · Cuộn xuống để vào Studio";
  }
  const syncMotion=()=>{
    if (low()) {
      spin(false);velocity=0;
      if(focus!==null){yaw=focus;focus=null;}
    }
    wake();
  };
  reduced.addEventListener("change",syncMotion);
  document.addEventListener("lab:motion",syncMotion);
  reset();layout();
  let previousId;
  return {
    leave(next) {
      // Cuộn tiếp sau khi chọn thẻ phải mở đúng phân hệ, không ép trang cuộn lần hai.
      if(next==="studio" && pending) navigate(pending,false);
      pending=null;
    },
    scrub(opacity,angle) {
      if (!opacity) {
        if (visible) { visible=false; release(null,true); cancelAnimationFrame(raf);raf=0; }
        return;
      }
      if(!visible) {
        visible=true;
        const id=currentId();
        if(id!==previousId) {
          previousId=id;
          const i=nodes.findIndex(n=>n.sub.id===id);
          if(i>=0){yaw=-nodes[i].phase;focus=null;select(i);}
        }
        wake();
      }
      if(scrollAngle!==angle){scrollAngle=angle;wake();}
    }
  };
}
