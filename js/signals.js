import * as THREE from 'three';
import { definitions, deviceIcon, makeMotor } from './scene/device-kit.js';

// Ba mốc của một kịch bản minh họa. Chỉ thay đổi cảnh trong Studio.
const manual = (name,pin,command) => [
  ['main-esp32','Nhận lệnh','Lệnh từ Dashboard','Khi người dùng bật '+name+', Dashboard gửi '+command+' qua MQTT tới ESP32 chính. Trong Lab, cả ba bước chỉ là mô phỏng.'],
  ['roof-esp32-a4988','Truyền lệnh','Từ bộ điều khiển tới mạch mái','ESP32 chính chuyển lệnh qua ESP-NOW đến mạch mái che. Trên mạch này có hai ngõ điều khiển rơ-le riêng cho tưới và bón phân.'],
  [null,'GPIO'+pin,'Rơ-le đóng mạch','GPIO'+pin+' chuyển lên mức cao để bật '+name+'. Mạch gửi lại trạng thái rơ-le. Hình quay minh họa hoạt động, không đo lưu lượng.']
];
const routes = {
  roof:[
    ['sensor-rain','Đo mưa','Giọt mưa đầu tiên','Nước chạm các vạch dẫn trên tấm cảm biến. ESP32 đọc tín hiệu mưa ở GPIO32 và kiểm tra dữ liệu có hợp lệ hay không.'],
    ['main-esp32','Xử lý','Khi nào cần đóng mái?','Trong chế độ tự động, nếu hồ sơ cây yêu cầu đóng mái khi mưa, bộ điều khiển đợi ba lần xác nhận liên tiếp rồi gửi lệnh qua ESP-NOW.'],
    ['roof-canopy','Đóng mái','Động cơ đưa mái về vị trí đóng','Mạch mái điều khiển động cơ bước qua A4988. Khi chạm công tắc giới hạn, động cơ dừng rồi lùi nhẹ để nhả công tắc.']
  ],
  mist:[
    ['sensor-dht11','Đo ẩm','Khi không khí khô','DHT11 đo độ ẩm không khí. ESP32 đọc cảm biến ở GPIO4 và so sánh với ngưỡng thấp nhất trong hồ sơ cây.'],
    ['main-esp32','Xử lý','Giữ ẩm mà không bật tắt liên tục','Ví dụ ngưỡng 50%, phun khi độ ẩm xuống dưới 50%. Để dừng, độ ẩm phải lên ít nhất 58% và các điều kiện nhiệt độ, đất cũng phải đạt.'],
    ['mist-nozzle-rail','Phun sương','Đưa hơi ẩm tới tán cây','Mạch phun nhận lệnh qua ESP-NOW. Bốn đầu phun tạo sương. Khi cảm biến báo mưa, chế độ tự động ưu tiên tắt phun.']
  ],
  light:[
    ['sensor-ldr','Ánh sáng','Ánh sáng giảm dần','Điện trở quang thay đổi theo ánh sáng. ESP32 đọc tín hiệu ở GPIO34 và quy đổi thành mức sáng tương đối.'],
    ['main-esp32','Xử lý','Hai ngưỡng cho một đèn','Trong chế độ tự động thông thường, đèn bật khi mức sáng dưới 35% và tắt từ 45%. Giữa hai ngưỡng, bộ điều khiển giữ trạng thái trước.'],
    [null,'GPIO21','Chiếu sáng bổ sung','Mạch đèn nhận lệnh và điều khiển đầu ra GPIO21. Quầng sáng tím xanh trong mô hình cho thấy vùng được chiếu sáng.']
  ],
  water:manual('bơm tưới',19,'waterPumpCmd'),
  fert:manual('động cơ phân bón',23,'fertPumpCmd')
};

const get=id=>document.getElementById(id);
export function initSignals(engine,state,closeDrawers) {
  const studio=get('studio-view'), deck=get('signal-deck'), hud=get('signal-hud');
  const start=get('trace-start'), exit=get('trace-close'), play=get('trace-play');
  const {model,controls,camera}=engine;
  const parts=model.partMap;
  const drives=new THREE.Group();
  engine.scene.add(drives);
  const motors={};
  const nodes=[],steps=[];
  const pathList=hud.querySelectorAll('path');
  const points=Array.from({length:3},()=>new THREE.Vector3());
  const screen=points.map(()=>new THREE.Vector3());
  const simple=()=>state.ecoMode||engine.prefersReducedMotion;
  let route='roof', step=0, saved, running=false, progress=0, last=0, previous='', pending;
  const pins={roof:'Mưa · GPIO32',mist:'DHT11 · GPIO4',light:'LDR · GPIO34',water:'Tưới · GPIO19',fert:'Phân bón · GPIO23'};
  function create(parent,cls,title,action) {
    const b=document.createElement('button');
    b.type='button';b.className=cls;b.title=title;b.onclick=action;
    parent.append(b);
    return b;
  }
  for (const [id,[name,color]] of Object.entries(definitions)) {
    const button=create(get('signal-routes'),'route-choice',name,()=>choose(id));
    button.dataset.route=id;
    button.style.setProperty('--tint',color);
    button.innerHTML=deviceIcon(id)+'<span>'+name+'</span>';
  }
  for(let i=0;i<3;i++){
    nodes.push(create(get('signal-nodes'),'signal-point','',()=>show(i)));
    steps.push(create(deck.querySelector('.signal-steps'),'signal-step','',()=>show(i)));
  }
  const lid=parts.get('main-box').children.slice(0,2);
  const link=get('trace-live');
  function setDevice(id){
    const url=new URL(location.href);
    if(id){url.searchParams.set('device',id);url.hash='studio';}
    else url.searchParams.delete('device');
    if(url.href!==location.href) history.replaceState(history.state,'',url);
  }
  function choose(id){
    setDevice(id);
    route=id;
    studio.style.setProperty('--signal',definitions[id][1]);
    deck.querySelectorAll('[data-route]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.route===id)));
    routes[id].forEach(([,name,title],i)=>{
      const label=(i+1)+'. '+name;
      nodes[i].textContent=i+1;
      nodes[i].setAttribute('aria-label',label);
      nodes[i].title=title;
      steps[i].title=title;
      steps[i].innerHTML='<b>0'+(i+1)+'</b>'+name;
    });
    link.href='https://huy288326-cell.github.io/khu-vuon-iot/?device='+id+'#overview';
    link.title='Xem '+definitions[id][0]+' trên Dashboard';
    if(['water','fert'].includes(id)&&!motors[id]){
      const group=new THREE.Group();
      drives.add(group);
      motors[id]={group,update:makeMotor(group,id)};
      group.traverse(o=>{
        if(o.isMesh){
          o.userData.partId='roof-esp32-a4988';
          o.userData.subsystemId='auto-roof';
          o.material.side=THREE.DoubleSide;
          o.material.clippingPlanes=engine.clippingPlanes;
        }
      });
    }
    for(const key in motors) motors[key].group.visible=key===route;
    show(0);
  }
  function fly(restore=false){
    const target=new THREE.Vector3(-.17,.52,0);
    let yaw=.57, pitch=.55, width=5.65,height=4.16;
    if(step===1){
      target.set(-.68,.8,-.12);yaw=.22;pitch=1.00;width=3.5;height=2.65;
    } else if(step===2){
      if(route==='light'){target.set(.33,.46,.23);yaw=.16;pitch=-.12;width=3.4;height=2.0;}
      if(route==='mist'){target.set(.2,1,-.36);yaw=.72;pitch=.61;width=3.8;height=2.2;}
      if(route==='water'||route==='fert'){
        target.copy(points[2]);yaw=route==='water'?-.38:.42;pitch=.22;width=2.4;height=1.58;
      }
    }
    const aspect=engine.containerEl.clientWidth/Math.max(1,engine.containerEl.clientHeight);
    const d=Math.max(height,width/aspect)/(2*Math.tan(camera.fov*Math.PI/360));
    const eye=new THREE.Vector3().setFromSphericalCoords(d,Math.PI/2-pitch,yaw).add(target);
    engine._startCameraTween(restore?saved.eye:eye,restore?saved.target:target,simple() ? .05 : .85);
  }
  function anchors(){
    routes[route].forEach(([id],i)=>{
      if(id==='roof-canopy') {
        const hinge=parts.get(id).children[0];
        hinge.updateWorldMatrix(true,false);
        points[i].set(1.5,0,.42).applyMatrix4(hinge.matrixWorld);
      } else if(id==='mist-nozzle-rail')points[i].set(.83,1.06,-.55);
      else if(id)parts.get(id).getWorldPosition(points[i]);
      else points[i].fromArray(definitions[route],2);
    });
  }
  function playback(enable){
    running=enable;
    last=0;
    play.textContent=running?'Tạm dừng':step===2?'Chạy lại':progress?'Tiếp tục':'Chạy thử';
    play.setAttribute('aria-pressed',String(enable));
  }
  function show(index,auto=false){
    step=index;progress=0;
    playback(auto&&step!==2);
    const [,,title,body]=routes[route][step];
    get('signal-kind').textContent=pins[route]+'   /   0'+(step+1)+' — 03';
    get('signal-title').textContent=title;
    get('signal-description').textContent=body;
    [...steps,...nodes].forEach((b,i)=>b.setAttribute('aria-pressed',String(i%3===step)));
    const on=step===2;
    engine.setSimulationState({rain:route==='roof',roofOpen:!(route==='roof'&&on),
      mist:route==='mist'&&on,light:route==='light'&&on,aiCamScan:false,npkScan:false,voiceActive:false});
    lid.forEach((o,i)=>o.visible=saved.lid[i] && step!==1);
    engine._shadowDirty=true;
    anchors();fly();
    updateBar();
  }
  function updateBar(){
    deck.style.setProperty('--phase',((step+progress)/2*100)+'%');
  }
  function frame(now){
    if(running){
      if(last)progress+=Math.min(150,now-last)/4800;
      last=now;
      if(progress>=1) show(step+1,true);
      else updateBar();
    }
    motors[route]?.update(step===2,simple()?0:now*.001);
    const w=hud.clientWidth,h=hud.clientHeight;
    camera.updateMatrixWorld();
    anchors();
    for(let i=0;i<3;i++){
      const p=screen[i].copy(points[i]).project(camera);
      p.x=Math.round((p.x+1)*w/2);p.y=Math.round((1-p.y)*h/2);
      // Bảo toàn độ đọc của cả ba số ở góc nhìn dọc trục.
      for(let pass=0;pass<i;pass++){
        for(let j=0;j<i;j++){
          const q=screen[j];
          if(Math.hypot(p.x-q.x,p.y-q.y)<44)p.y=q.y+45;
        }
      }
      const clipped=p.z>1||p.x<17||p.x>w-17||p.y<15||p.y>h-15;
      if(nodes[i].hidden!==clipped)nodes[i].hidden=clipped;
      if(!clipped)nodes[i].style.transform='translate('+(p.x-17)+'px,'+(p.y-17)+'px)';
    }
    let d='';
    for(let i=1;i<3;i++){
      const a=screen[i-1],b=screen[i];
      if(a.z>1||b.z>1)continue;
      const arc=Math.min(125,Math.hypot(a.x-b.x,a.y-b.y)*.55);
      d+='M'+a.x+' '+a.y+'Q'+((a.x+b.x)/2)+' '+(Math.min(a.y,b.y)-arc)+' '+b.x+' '+b.y;
    }
    if(previous!==d){pathList.forEach(path=>path.setAttribute('d',d));previous=d;}
  }
  function open(id){
    if(saved)return;
    closeDrawers();
    const anchor=get('studio');
    const y=anchor.getBoundingClientRect().top-parseFloat(getComputedStyle(anchor).scrollMarginTop);
    if(Math.abs(y)>2)window.scrollBy({top:y,behavior:'instant'});
    saved={lid:lid.map(o=>o.visible),eye:camera.position.clone(),target:controls.target.clone(),part:state.selectedPartId,sub:state.selectedSubsystemId};
    engine.selectPart(null);
    engine.setSystemExplode(0);engine.setSubExplode(0);
    engine.setClippingState(Object.fromEntries(Object.keys(state.planes).map(k=>[k,{enabled:false}])),{showHelpers:false});
    engine.signalFrame=frame;
    get('viewport-tooltip').hidden=true;
    studio.classList.add('tracing');
    start.setAttribute('aria-pressed','true');
    deck.hidden=hud.hidden=false;
    drives.visible=true;
    choose(id);
    exit.focus({preventScroll:true});
  }
  function close(focus=true){
    if(!saved)return;
    playback(false);
    setDevice(null);
    engine.signalFrame=null;
    lid.forEach((o,i)=>o.visible=saved.lid[i]);
    drives.visible=false;
    deck.hidden=hud.hidden=true;
    studio.classList.remove('tracing');
    start.setAttribute('aria-pressed','false');
    engine.setSystemExplode(state.sysExplode);
    engine.setSubExplode(state.subExplode);
    engine.setClippingState(state.planes,{showHelpers:state.showLaserHelpers});
    engine.setSimulationState({...state.sim,light:null});
    engine._shadowDirty=true;
    const opts={isolate:state.isolateMode,flyTo:false};
    if(saved.part)engine.selectPart(saved.part,opts);
    else engine.selectSubsystem(saved.sub,opts);
    fly(true);saved=null;
    if(focus)start.focus({preventScroll:true});
  }
  play.onclick=()=>{
    if(step===2)show(0,true);
    else playback(!running);
  };
  exit.onclick=()=>close();
  start.hidden=false;
  start.onclick=()=>saved?close():open(route);
  controls.addEventListener('start',()=>{if(saved)playback(false);});
  new ResizeObserver(()=>{if(saved)fly();}).observe(hud);
  document.addEventListener('visibilitychange',()=>{last=0;});
  const param=new URLSearchParams(location.search).get('device');
  pending=Object.hasOwn(routes,param)&&location.hash==='#studio'?param:null;
  document.addEventListener('lab:phase',()=>{
    if(studio.inert)close(false);
    else if(pending){open(pending);pending=null;}
  });
  return {active:()=>!!saved,close,recenter:()=>fly()};
}
