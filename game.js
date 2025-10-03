
import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

/* ======= Audio ======= */
let audioCtx, musicGain, sfxGain, musicInterval;
function initAudio(){ if(audioCtx) return; audioCtx = new (window.AudioContext||window.webkitAudioContext)(); musicGain=audioCtx.createGain(); musicGain.gain.value=0.12; musicGain.connect(audioCtx.destination); sfxGain=audioCtx.createGain(); sfxGain.gain.value=0.25; sfxGain.connect(audioCtx.destination); }
function beep(freq, dur, when, type='sine', gain=musicGain, vol=1){ const o=audioCtx.createOscillator(); const g=audioCtx.createGain(); o.type=type; o.frequency.value=freq; o.connect(g); g.connect(gain); const t0=when; g.gain.setValueAtTime(0,t0); g.gain.linearRampToValueAtTime(0.9*vol,t0+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t0+dur/1000); o.start(t0); o.stop(t0+dur/1000+0.02); }
const musicPattern=[[0,220,150,'sine'],[150,277,150,'sine'],[300,330,150,'sine'],[480,392,150,'sine'],[660,330,180,'sine'],[840,440,220,'sine']];
function startMusic(){ initAudio(); stopMusic(); const loopLen=1.6; const start=audioCtx.currentTime+0.05; function schedule(t){ musicPattern.forEach(([ms,f,d,tpe])=>beep(f,d,t+ms/1000,tpe,musicGain,1)); for(let i=0;i<4;i++)beep(90,70,t+i*0.4,'sine',musicGain,0.5);} schedule(start); musicInterval=setInterval(()=>schedule(audioCtx.currentTime+0.05), loopLen*1000); }
function stopMusic(){ if(musicInterval) clearInterval(musicInterval); }
function sfxJump(){ if(!audioCtx) return; const n=audioCtx.currentTime; const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.type='triangle'; o.frequency.setValueAtTime(300,n); o.frequency.exponentialRampToValueAtTime(800,n+0.15); g.gain.setValueAtTime(0,n); g.gain.linearRampToValueAtTime(0.6,n+0.03); g.gain.exponentialRampToValueAtTime(0.0001,n+0.25); o.connect(g); g.connect(sfxGain); o.start(n); o.stop(n+0.25); }
function sfxCoin(){ if(!audioCtx) return; const n=audioCtx.currentTime; const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.type='square'; o.frequency.setValueAtTime(700,n); o.frequency.exponentialRampToValueAtTime(1200,n+0.08); g.gain.setValueAtTime(0,n); g.gain.linearRampToValueAtTime(0.7,n+0.02); g.gain.exponentialRampToValueAtTime(0.0001,n+0.2); o.connect(g); g.connect(sfxGain); o.start(n); o.stop(n+0.22); }
function sfxHit(){ if(!audioCtx) return; const n=audioCtx.currentTime; const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.type='sawtooth'; o.frequency.setValueAtTime(220,n); o.frequency.exponentialRampToValueAtTime(90,n+0.2); g.gain.setValueAtTime(0.7,n); g.gain.exponentialRampToValueAtTime(0.0001,n+0.3); o.connect(g); g.connect(sfxGain); o.start(n); o.stop(n+0.35); }

/* ======= Scene / Renderer ======= */
const wrap = document.getElementById('wrap');
const renderer = new THREE.WebGLRenderer({ antialias:true, alpha:false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setClearColor(0x0b0e12, 1);
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0b0e12, 6, 24);
const camera = new THREE.PerspectiveCamera(65, window.innerWidth/window.innerHeight, 0.1, 100);
camera.position.set(0, 1.7, 3.8);

/* Lights with Day/Night cycle */
const hemi = new THREE.HemisphereLight(0x99ccff, 0x223344, 1.0);
const dir = new THREE.DirectionalLight(0xffffff, 0.9);
dir.position.set(2,4,1);
scene.add(hemi); scene.add(dir);

/* Sky quad for color gradient */
const skyGeo = new THREE.SphereGeometry(60, 16, 16);
const skyMat = new THREE.MeshBasicMaterial({ color: 0x0b0e12, side: THREE.BackSide });
const sky = new THREE.Mesh(skyGeo, skyMat);
scene.add(sky);

function setDayNight(t01){
  // t01: 0..1 (0 day, 0.5 dusk, 1 night)
  const dayColor = new THREE.Color(0x87c8ff);
  const duskColor = new THREE.Color(0x2b3455);
  const nightColor = new THREE.Color(0x0b0e12);
  let skyColor;
  if(t01<0.5){ // day -> dusk
    const k=t01/0.5; skyColor=dayColor.clone().lerp(duskColor,k);
  } else { // dusk -> night
    const k=(t01-0.5)/0.5; skyColor=duskColor.clone().lerp(nightColor,k);
  }
  skyMat.color.copy(skyColor);
  hemi.color.setHex(0x99ccff).lerp(new THREE.Color(0x334466), t01);
  hemi.groundColor.setHex(0x223344).lerp(new THREE.Color(0x0a0c14), t01);
  dir.intensity = 0.9*(1.0-t01) + 0.15; // brighter at day, dim at night
}

/* Textures */
const loaderTex = new THREE.TextureLoader();
const texRoad = loaderTex.load('textures/road.png'); texRoad.wrapS=texRoad.wrapT=THREE.RepeatWrapping; texRoad.repeat.set(1,8);
const texSide = loaderTex.load('textures/sidewalk.png'); texSide.wrapS=texSide.wrapT=THREE.RepeatWrapping; texSide.repeat.set(1,8);
const texWall = loaderTex.load('textures/wall.png'); texWall.wrapS=texWall.wrapT=THREE.RepeatWrapping; texWall.repeat.set(1,8);

/* World segments */
const groundY = 0.3, segLen=12, segCount=8, segments=[];
function makeLamp(x,z){
  const lamp = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,2,8), new THREE.MeshStandardMaterial({ color:0x99aabb, metalness:0.2 }));
  pole.position.set(x, groundY+1.0, z); lamp.add(pole);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.08,12,12), new THREE.MeshStandardMaterial({ color:0xffeeaa, emissive:0x332200, emissiveIntensity:0.6 }));
  head.position.set(0,1.0,0); pole.add(head);
  lamp.userData = { head };
  return lamp;
}
function makeSegment(z){
  const g=new THREE.Group();
  const road=new THREE.Mesh(new THREE.PlaneGeometry(3,segLen), new THREE.MeshStandardMaterial({map:texRoad})); road.rotation.x=-Math.PI/2; road.position.set(0,groundY-0.001,0); g.add(road);
  const swL=new THREE.Mesh(new THREE.PlaneGeometry(1.2,segLen), new THREE.MeshStandardMaterial({map:texSide})); swL.rotation.x=-Math.PI/2; swL.position.set(-2.1,groundY,0); g.add(swL);
  const swR=swL.clone(); swR.position.x=2.1; g.add(swR);
  const wallH=2.0;
  const w1=new THREE.Mesh(new THREE.PlaneGeometry(segLen,wallH), new THREE.MeshStandardMaterial({map:texWall})); w1.rotation.y=Math.PI/2; w1.position.set(-2.8,groundY+wallH/2,0); g.add(w1);
  const w2=w1.clone(); w2.position.x=2.8; w2.rotation.y=-Math.PI/2; g.add(w2);
  // lamps (offset to avoid perfect symmetry)
  g.add(makeLamp(-1.9, -segLen*0.25));
  g.add(makeLamp( 1.9,  segLen*0.25));
  g.position.z=z; scene.add(g); segments.push(g);
}
for(let i=0;i<segCount;i++) makeSegment(-i*segLen);

/* Day/Night cycle timing (auto) */
let dnTime = 0;               // in seconds
const dnCycleSeconds = 60;    // full day->night cycle duration
function updateDayNight(dt){
  dnTime = (dnTime + dt) % dnCycleSeconds;
  const t01 = dnTime / dnCycleSeconds; // 0..1
  setDayNight(t01);
  // lamps stronger at night
  const lampIntensity = 0.2 + 1.0 * Math.max(0, (t01-0.35)/0.65); // fade in after dusk
  segments.forEach(s=>{
    s.children.forEach(ch=>{
      if(ch.userData && ch.userData.head){
        ch.userData.head.material.emissiveIntensity = lampIntensity;
      }
    });
  });
}

/* Lanes & Dummy character */
const lanes=[-0.8,0,0.8]; let laneIndex=1;
function makeDummy(){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.18,0.3,6,12), new THREE.MeshStandardMaterial({color:0x11ffee, emissive:0x003333, emissiveIntensity:0.35})); body.position.y=groundY+0.35; g.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.16,16,16), new THREE.MeshStandardMaterial({color:0xff33aa, emissive:0x220011, emissiveIntensity:0.4})); head.position.set(0,groundY+0.68,0); g.add(head);
  return g;
}
const player = makeDummy(); player.position.set(lanes[laneIndex], groundY, 0); scene.add(player);
const playerHalf = new THREE.Vector3(0.25,0.35,0.25);

/* Gameplay containers */
const obstacles=[], coins=[], gaps=[], powerups=[], particles=[];
const obsMat=new THREE.MeshStandardMaterial({color:0xffb86c, roughness:0.6});
const coinGeo=new THREE.SphereGeometry(0.18,16,16);
const coinMat=new THREE.MeshStandardMaterial({color:0xffcc33, emissive:0x442200, emissiveIntensity:0.5});
const puGeoMag=new THREE.TetrahedronGeometry(0.22);
const puGeoShield=new THREE.TorusGeometry(0.22,0.06,12,24);
const puMatMag=new THREE.MeshStandardMaterial({color:0x33ffd6, emissive:0x114433, emissiveIntensity:0.6});
const puMatShield=new THREE.MeshStandardMaterial({color:0x66aaff, emissive:0x112244, emissiveIntensity:0.6});

/* Realistic obstacles */
function makeCrate(lane){
  const m=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.6,0.6), new THREE.MeshStandardMaterial({color:0x8b5a2b, roughness:0.8, metalness:0.05}));
  m.position.set(lane, groundY+0.3, -8 - Math.random()*2); scene.add(m);
  obstacles.push({type:'crate', mesh:m, half:new THREE.Vector3(0.3,0.3,0.3)});
}
function makeFenceRow(){
  const z = -8 - Math.random()*2;
  const y = groundY+0.45;
  for(let i=0;i<3;i++){
    if(Math.random()<0.4) continue; // leave a gap lane
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.9,0.8), new THREE.MeshStandardMaterial({color:0xcccccc, metalness:0.4, roughness:0.4}));
    m.position.set(lanes[i], y, z); scene.add(m);
    obstacles.push({type:'fence', mesh:m, half:new THREE.Vector3(0.2,0.45,0.35)});
  }
}
function makeCone(lane){
  const m=new THREE.Mesh(new THREE.ConeGeometry(0.25,0.5,16), new THREE.MeshStandardMaterial({color:0xff7f00}));
  m.position.set(lane, groundY+0.25, -8 - Math.random()*2); scene.add(m);
  obstacles.push({type:'cone', mesh:m, half:new THREE.Vector3(0.22,0.25,0.22)});
}
function makeTrainBlock(){
  // occupies two outer lanes, free in middle
  const z = -8 - Math.random()*2;
  ['L','R'].forEach((side,idx)=>{
    const x = (idx===0)? lanes[0] : lanes[2];
    const m=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.8,0.8), new THREE.MeshStandardMaterial({color:0x334488, metalness:0.2, roughness:0.6, emissive:0x001122, emissiveIntensity:0.2}));
    m.position.set(x, groundY+0.4, z); scene.add(m);
    obstacles.push({type:'train', mesh:m, half:new THREE.Vector3(0.45,0.4,0.4)});
  });
}
function makeGap(){
  const lane=Math.floor(Math.random()*3), len=1.2;
  const m=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.02,len), new THREE.MeshStandardMaterial({color:0x05070b}));
  m.position.set(lanes[lane], groundY-0.02, -8 - Math.random()*2); scene.add(m);
  gaps.push({lane, mesh:m, len});
}
function spawnObstacle(){
  const r=Math.random();
  if(r<0.3) makeCrate(lanes[Math.floor(Math.random()*3)]);
  else if(r<0.55) makeFenceRow();
  else if(r<0.75) makeCone(lanes[Math.floor(Math.random()*3)]);
  else if(r<0.9) makeGap();
  else makeTrainBlock();
}

/* State/UI */
let running=false, gameOver=false, paused=false;
let vy=0, onGround=true, jumpsLeft=2, t=0, score=0, speed=6, magnetT=0, shield=false;
const scoreEl=document.getElementById('score'), bestEl=document.getElementById('best'), coinsEl=document.getElementById('coins');
const missionBadge=document.getElementById('missionBadge'), magnetBadge=document.getElementById('magnetBadge'), shieldBadge=document.getElementById('shieldBadge');
const center=document.getElementById('center'), btnRestart=document.getElementById('btnRestart'), btnHow=document.getElementById('btnHow'), btnPause=document.getElementById('btnPause');
const musicToggle=document.getElementById('musicToggle'), sfxToggle=document.getElementById('sfxToggle');
let best=Number(localStorage.getItem('mr3_best')||0); let wallet=Number(localStorage.getItem('mr3_coins')||0);
bestEl.textContent='Best: '+best; coinsEl.textContent='Münzen: '+wallet;
function todayKey(){ const d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); }
let mission=JSON.parse(localStorage.getItem('mr3_mission')||'null'); if(!mission || mission.date!==todayKey()){ mission={date:todayKey(),target:25,progress:0,reward:10,done:false}; localStorage.setItem('mr3_mission',JSON.stringify(mission)); }
function updateMissionBadge(){ missionBadge.textContent = mission.done? `Mission: ✔︎ +${mission.reward}` : `Mission: ${mission.progress}/${mission.target}`; }
updateMissionBadge();
function getLB(){ return JSON.parse(localStorage.getItem('mr3_lb')||'[]'); }
function saveLB(a){ localStorage.setItem('mr3_lb', JSON.stringify(a)); }
function addScoreToLB(s){ const lb=getLB(); lb.push({score:s, at:Date.now()}); lb.sort((a,b)=>b.score-a.score); while(lb.length>5) lb.pop(); saveLB(lb); return lb; }

/* Shop (skins affect dummy colors) */
const modalWrap=document.getElementById('modalWrap'), btnShop=document.getElementById('btnShop'), closeShop=document.getElementById('closeShop');
const skinsEl=document.getElementById('skins'), walletInfo=document.getElementById('walletInfo');
const SKINS=[
  {name:'Neon', cost:0, primary:0x11ffee, accent:0xff33aa},
  {name:'Ocean', cost:15, primary:0x1fb6ff, accent:0x00e6a8},
  {name:'Sunset', cost:25, primary:0xff6b6b, accent:0xffd166},
  {name:'Gold', cost:40, primary:0xffcc33, accent:0xffe599},
  {name:'Violet', cost:30, primary:0x9b5bff, accent:0x33ffd6}
];
const owned=JSON.parse(localStorage.getItem('mr3_owned')||'{"Neon":true}');
let equipped=localStorage.getItem('mr3_equipped')||'Neon';
function applySkin(){
  const skin = SKINS.find(s=>s.name===equipped)||SKINS[0];
  if(player?.children?.length){
    // body (0), head (1)
    if(player.children[0]?.material?.color) player.children[0].material.color.setHex(skin.primary);
    if(player.children[1]?.material?.color) player.children[1].material.color.setHex(skin.accent);
  }
}
function renderShop(){
  walletInfo.textContent='Deine Münzen: '+wallet; skinsEl.innerHTML='';
  SKINS.forEach(s=>{
    const div=document.createElement('div'); div.className='skin';
    const left=document.createElement('div'); left.innerHTML=`<strong>${s.name}</strong><div class="small">Cost: ${s.cost}</div>`;
    const prev=document.createElement('canvas'); prev.width=80; prev.height=40; const ctx=prev.getContext('2d'); ctx.fillStyle='#0b0e12'; ctx.fillRect(0,0,80,40); ctx.fillStyle='#'+s.primary.toString(16).padStart(6,'0'); ctx.fillRect(10,6,60,28); ctx.fillStyle='#'+s.accent.toString(16).padStart(6,'0'); ctx.fillRect(14,24,52,6);
    const btn=document.createElement('button'); btn.className='buyBtn'; const has=!!owned[s.name];
    btn.textContent=(equipped===s.name)?'Ausgerüstet':(has?'Ausrüsten':'Kaufen');
    btn.onclick=()=>{ if(!owned[s.name]){ if(wallet<s.cost){ alert('Nicht genug Münzen!'); return; } wallet-=s.cost; coinsEl.textContent='Münzen: '+wallet; localStorage.setItem('mr3_coins',wallet); owned[s.name]=true; localStorage.setItem('mr3_owned',JSON.stringify(owned)); } equipped=s.name; localStorage.setItem('mr3_equipped',equipped); applySkin(); renderShop(); };
    div.append(left, prev, btn); skinsEl.appendChild(div);
  });
}
function openShop(){ modalWrap.style.display='grid'; renderShop(); if(running && !paused) togglePause(true); }
function closeShopModal(){ modalWrap.style.display='none'; }
btnShop.addEventListener('click', openShop); closeShop.addEventListener('click', closeShopModal);
modalWrap.addEventListener('click', (e)=>{ if(e.target===modalWrap) closeShopModal(); });

/* Input + robust start */
function doJump(){ if(!paused && jumpsLeft>0){ vy = onGround ? 9.5 : 8.7; onGround=false; jumpsLeft--; if(sfxToggle.checked){ initAudio(); sfxJump(); } emitParticles(player.position, 0x11ffee); } }
function moveLane(dir){ if(paused) return; laneIndex=Math.max(0,Math.min(2,laneIndex+dir)); }
let tSX=0, tSY=0;
window.addEventListener('pointerdown', e=>{ tSX=e.clientX; tSY=e.clientY; if(!running) return; if(gameOver){ restart(); return; } });
window.addEventListener('pointerup', e=>{ if(!running) return; if(paused){ togglePause(false); return; } const dx=e.clientX-tSX, dy=e.clientY-tSY; if(Math.abs(dx)>40 && Math.abs(dx)>Math.abs(dy)) moveLane(dx>0?+1:-1); else doJump(); });
window.addEventListener('keydown', e=>{ if(e.code==='Space'||e.code==='ArrowUp'){ if(!running) return; if(gameOver){ restart(); return; } doJump(); e.preventDefault(); } if(e.code==='ArrowLeft'||e.code==='KeyA') moveLane(-1); if(e.code==='ArrowRight'||e.code==='KeyD') moveLane(+1); if(e.code==='KeyP'){ if(running && !gameOver) togglePause(!paused); }});
document.getElementById('btnHow').addEventListener('click', ()=> alert('Tippen/Leertaste: Springen • Wischen/← →: Spur wechseln • Auto Day/Night • Neue Hindernisse'));
document.getElementById('btnRestart').addEventListener('click', restart);
document.getElementById('btnPause').addEventListener('click', ()=>{ if(running && !gameOver) togglePause(!paused); });
document.addEventListener('visibilitychange', ()=>{ if(document.hidden && running && !gameOver) togglePause(true); });

// Start button fix: add multiple listeners + preventDefault, and as final fallback start on any interaction
function start(){ running=true; center.style.display='none'; btnRestart.style.display='none'; applySkin(); if(musicToggle.checked){ initAudio(); startMusic(); } }
function startHandler(e){ if(e){ try{ e.preventDefault(); }catch{} } if(!running){ start(); } }
const tapStart = document.getElementById('tapStart');
tapStart.addEventListener('click', startHandler, {passive:false});
tapStart.addEventListener('touchend', startHandler, {passive:false});
['pointerup','mouseup','touchstart','keydown'].forEach(evt=> window.addEventListener(evt, startHandler, {passive:true}));

/* Particles */
function emitParticles(pos,colorHex){
  const count=24, geo=new THREE.BufferGeometry(), positions=new Float32Array(count*3), velocities=new Float32Array(count*3);
  for(let i=0;i<count;i++){ positions[i*3]=pos.x+(Math.random()-0.5)*0.2; positions[i*3+1]=pos.y+(Math.random()-0.2)*0.2; positions[i*3+2]=pos.z+(Math.random()-0.5)*0.2; velocities[i*3]=(Math.random()-0.5)*1.5; velocities[i*3+1]=Math.random()*1.5; velocities[i*3+2]=(Math.random()-0.5)*1.5; }
  geo.setAttribute('position', new THREE.BufferAttribute(positions,3)); const mat=new THREE.PointsMaterial({color:colorHex,size:0.05}); const points=new THREE.Points(geo,mat); scene.add(points);
  particles.push({points,velocities,life:0.7});
}
function updateParticles(dt){
  for(let i=particles.length-1;i>=0;i--){ const p=particles[i], pos=p.points.geometry.attributes.position.array;
    for(let j=0;j<pos.length/3;j++){ pos[j*3]+=p.velocities[j*3]*dt; pos[j*3+1]+=p.velocities[j*3+1]*dt; pos[j*3+2]+=p.velocities[j*3+2]*dt; p.velocities[j*3+1]-=3*dt; }
    p.points.geometry.attributes.position.needsUpdate=true; p.life-=dt; if(p.life<=0){ scene.remove(p.points); particles.splice(i,1); }
  }
}

/* Powerups & coins */
function spawnCoin(){ const c=new THREE.Mesh(coinGeo, coinMat.clone()); const lane=lanes[Math.floor(Math.random()*3)]; c.position.set(lane, groundY+0.9+Math.random()*0.5, -8-Math.random()); scene.add(c); coins.push(c); }
function spawnPowerUp(){ const type=Math.random()<0.5?'magnet':'shield'; const lane=lanes[Math.floor(Math.random()*3)]; const geo=type==='magnet'?puGeoMag:puGeoShield; const mat=type==='magnet'?puMatMag:puMatShield; const m=new THREE.Mesh(geo,mat); m.userData={type}; m.position.set(lane, groundY+1.1, -8-Math.random()*2); scene.add(m); powerups.push({type,mesh:m}); }
function updateBadges(){ if(magnetT>0){ magnetBadge.style.display='inline-block'; magnetBadge.textContent=`Magnet ${Math.ceil(magnetT)}s`; } else magnetBadge.style.display='none'; shieldBadge.style.display=shield?'inline-block':'none'; }

/* Utils */
function aabb(aPos,aHalf,bPos,bHalf){ return Math.abs(aPos.x-bPos.x) <= (aHalf.x+bHalf.x) && Math.abs(aPos.y-bPos.y) <= (aHalf.y+bHalf.y) && Math.abs(aPos.z-bPos.z) <= (aHalf.z+bHalf.z); }

/* Loop */
let last=performance.now(), spawnT=0, coinT=1.0, puT=3.0;
function tick(now){
  const dt=Math.min(0.033,(now-last)/1000); last=now;
  updateDayNight(dt);
  // scroll world
  const scroll=(running && !gameOver && !paused)?(speed*dt):0;
  segments.forEach(seg=>{ seg.position.z+=scroll; if(seg.position.z>segLen*0.5){ seg.position.z-=segLen*segCount; } });
  if(running && !gameOver && !paused){
    // movement + physics
    const targetX=lanes[laneIndex]; player.position.x += (targetX-player.position.x)*Math.min(1,dt*12);
    vy -= 22*dt; player.position.y += vy*dt; if(player.position.y<=groundY){ player.position.y=groundY; vy=0; if(!onGround){ onGround=true; jumpsLeft=2; emitParticles(player.position,0x11ffee);} }
    // timers
    if(magnetT>0){ magnetT-=dt; if(magnetT<0) magnetT=0; } updateBadges();
    spawnT-=dt; coinT-=dt; puT-=dt;
    if(spawnT<=0){ spawnObstacle(); const minI=Math.max(0.45, 1.0 - t*0.02); spawnT=minI+Math.random()*0.6; }
    if(coinT<=0){ spawnCoin(); coinT=0.7+Math.random()*1.0; }
    if(puT<=0){ spawnPowerUp(); puT=8+Math.random()*6; }
    // move & collide
    for(let i=obstacles.length-1;i>=0;i--){ const o=obstacles[i], m=o.mesh; m.position.z+=scroll; if(m.position.z>2){ scene.remove(m); obstacles.splice(i,1); continue; } if(aabb(player.position, playerHalf, m.position, o.half)){ if(shield){ shield=false; updateBadges(); scene.remove(m); obstacles.splice(i,1);} else { return gameOverNow(); } } }
    for(let i=gaps.length-1;i>=0;i--){ const g=gaps[i]; g.mesh.position.z+=scroll; if(g.mesh.position.z>2){ scene.remove(g.mesh); gaps.splice(i,1); continue; } const near=Math.abs(g.mesh.position.z)<(g.len*0.6+0.3); if(near && lanes[laneIndex]===g.mesh.position.x && player.position.y<=groundY+0.01){ if(shield){ shield=false; updateBadges(); scene.remove(g.mesh); gaps.splice(i,1);} else { return gameOverNow(); } } }
    for(let i=coins.length-1;i>=0;i--){ const c=coins[i]; c.position.z+=scroll; c.rotation.y+=2.5*dt; if(magnetT>0){ const v=new THREE.Vector3().subVectors(player.position,c.position); const d=v.length(); if(d<2.5){ v.normalize().multiplyScalar(6*dt); c.position.add(v);} } if(c.position.z>2){ scene.remove(c); coins.splice(i,1); continue; } if(aabb(player.position, playerHalf, c.position, new THREE.Vector3(0.2,0.2,0.2))){ scene.remove(c); coins.splice(i,1); wallet+=1; coinsEl.textContent='Münzen: '+wallet; localStorage.setItem('mr3_coins',wallet); if(!mission.done){ mission.progress+=1; if(mission.progress>=mission.target){ mission.done=true; wallet+=mission.reward; coinsEl.textContent='Münzen: '+wallet; localStorage.setItem('mr3_coins',wallet);} localStorage.setItem('mr3_mission',JSON.stringify(mission)); updateMissionBadge(); } if(sfxToggle.checked){ initAudio(); sfxCoin(); } emitParticles(player.position,0xffcc33);} }
    for(let i=powerups.length-1;i>=0;i--){ const p=powerups[i], m=p.mesh; m.position.z+=scroll; m.rotation.y+=1.8*dt; if(m.position.z>2){ scene.remove(m); powerups.splice(i,1); continue; } if(aabb(player.position, playerHalf, m.position, new THREE.Vector3(0.25,0.25,0.25))){ if(p.type==='magnet') magnetT=8; if(p.type==='shield') shield=true; updateBadges(); scene.remove(m); powerups.splice(i,1);} }
    // score + camera
    t+=dt; speed=6+Math.min(6,t*0.5); score+=dt*(10+speed*3); scoreEl.textContent='Score: '+Math.floor(score); camera.position.y=1.6+Math.sin(t*3)*0.03;
  }
  updateParticles(dt);
  renderer.render(scene,camera);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

/* Pause/Restart */
function togglePause(state){ paused=state; center.style.display=paused?'grid':'none'; if(paused){ center.innerHTML='<div><h1>Pause</h1><p class="dim">Tippe oder P</p></div>'; stopMusic(); } else { if(musicToggle.checked){ initAudio(); startMusic(); } } }
function restart(){ running=true; gameOver=false; paused=false; t=0; score=0; speed=6; vy=0; onGround=true; jumpsLeft=2; laneIndex=1; player.position.set(lanes[laneIndex],groundY,0);
  obstacles.forEach(o=>scene.remove(o.mesh)); obstacles.length=0; coins.forEach(c=>scene.remove(c)); coins.length=0; particles.forEach(p=>scene.remove(p.points)); particles.length=0; gaps.forEach(g=>scene.remove(g.mesh)); gaps.length=0; powerups.forEach(p=>scene.remove(p.mesh)); powerups.length=0;
  spawnT=0; coinT=0.8; puT=3; center.style.display='none'; btnRestart.style.display='none'; magnetT=0; shield=false; updateBadges(); if(musicToggle.checked){ initAudio(); startMusic(); } }
function gameOverNow(){ if(gameOver) return; gameOver=true; running=false; paused=false; stopMusic(); if(sfxToggle.checked){ initAudio(); sfxHit(); } const s=Math.floor(score); const lb=addScoreToLB(s); let lbHtml='<ol style="text-align:left;margin:8px auto;display:inline-block;">'+lb.map(x=>`<li>${x.score}</li>`).join('')+'</ol>'; center.style.display='grid'; center.innerHTML=`<div><h1>Game Over</h1><p class="dim">Score: <strong>${s}</strong></p><div class="small">Top 5:</div>${lbHtml}<div style="margin-top:10px;"><button class="startBtn" id="playAgain">▶︎ Nochmal</button></div></div>`; document.getElementById('playAgain').addEventListener('click', ()=>{ restart(); }, {passive:true}); btnRestart.style.display='block'; if(score>best){ best=Math.floor(score); localStorage.setItem('mr3_best',best); bestEl.textContent='Best: '+best; } }

/* Resize */
window.addEventListener('resize', ()=>{ camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
