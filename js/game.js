import { v3, add, sub, scl, nrm, len, ident, trans, rotY, rotX, rotZ, mul, m4, lookAt } from "./math.js";
import { Renderer, boxGeom, sphereGeom, cylGeom, mergeG, offsetG, meshFrom } from "./engine.js";
import * as T from "./textures.js";

const canvas=document.getElementById("gl");
const R=new Renderer(canvas);
const gl=R.gl;

const tex={
  brick:R.canvasTex(T.brick()),
  road:R.canvasTex(T.asphalt()),
  conc:R.canvasTex(T.concrete()),
  plas:R.canvasTex(T.plaster()),
  wood:R.canvasTex(T.wood()),
  metal:R.canvasTex(T.metal()),
  skin:R.canvasTex(T.skin()),
  chad:R.canvasTex(T.chador()),
  flag:R.canvasTex(T.flagIR()),
  glass:R.canvasTex(T.glass()),
  leaf:R.canvasTex(T.foliage()),
};

const solids=[]; // {mesh, aabb}
const dynamics=[]; // npcs, flags, decals
const colliders=[]; // aabb {min,max}

function aabb(x,y,z,sx,sy,sz){
  return {min:[x-sx/2,y,z-sz/2], max:[x+sx/2,y+sy,z+sz/2]};
}
function addSolid(g, tex, x,y,z, sx,sy,sz, collide=true){
  const m=meshFrom(gl,g,tex);
  ident(m.model); m.model[12]=x; m.model[13]=y; m.model[14]=z;
  solids.push(m);
  if(collide) colliders.push(aabb(x,y-sy/2,z,sx,sy,sz));
  return m;
}

function building(x,z,w,d,floors,col){
  const h=floors*3.2+2;
  const body=boxGeom(w,h,d, col[0],col[1],col[2], floors);
  const parts=[offsetG(body,0,h/2,0)];
  // ledges per floor
  for(let f=1;f<=floors;f++){
    parts.push(offsetG(boxGeom(w+0.35,0.18,d+0.35,0.55,0.5,0.45,1),0,f*3.2,0));
  }
  // roof parapet
  parts.push(offsetG(boxGeom(w+0.4,0.7,d+0.4,0.5,0.48,0.42),0,h+0.2,0));
  // windows as inset glass panels (not cubes only - frames)
  for(let f=0;f<floors;f++){
    for(let k=-Math.floor(w/3);k<=Math.floor(w/3);k++){
      const wy=f*3.2+1.6;
      parts.push(offsetG(boxGeom(1.1,1.6,0.12,0.35,0.55,0.7), k*2.2, wy, d/2+0.02));
      parts.push(offsetG(boxGeom(1.1,1.6,0.12,0.35,0.55,0.7), k*2.2, wy, -d/2-0.02));
    }
  }
  const g=mergeG(parts);
  const m=meshFrom(gl,g,tex.brick);
  m.model[12]=x; m.model[13]=0; m.model[14]=z;
  solids.push(m);
  colliders.push(aabb(x,0,z,w,h+1,d));
}

function tree(x,z){
  const trunk=offsetG(cylGeom(0.22,2.4,8,0.35,0.22,0.1),0,1.2,0);
  const crown=offsetG(sphereGeom(1.4,8,0.2,0.5,0.18),0,2.8,0);
  const m=meshFrom(gl,mergeG([trunk,crown]),tex.leaf);
  m.model[12]=x; m.model[14]=z;
  solids.push(m);
  colliders.push(aabb(x,0,z,0.6,2.2,0.6));
}

// street
{
  const road=boxGeom(28,0.12,160,0.25,0.25,0.27,8);
  addSolid(offsetG(road,0,0.06,0), tex.road, 0,0,0, 28,0.12,160, false);
  const walk=boxGeom(8,0.14,160,0.62,0.6,0.55,4);
  addSolid(offsetG(walk,0,0.07,0), tex.conc, 18,0,0, 8,0.14,160, false);
  addSolid(offsetG(walk,0,0.07,0), tex.conc, -18,0,0, 8,0.14,160, false);
}

// city blocks
const pal=[[0.72,0.55,0.42],[0.62,0.58,0.52],[0.55,0.45,0.4],[0.7,0.62,0.5]];
let pi=0;
for(let z=-70;z<=70;z+=22){
  for(const side of [-36,36]){
    const fl=4+((Math.abs(z)/11)|0)%6;
    building(side,z, 12+ (z%7), 10, fl, pal[pi++%pal.length]);
  }
  if(z%44===0){tree(18,z+6); tree(-18,z-4);}
}

// PLAYER SNIPER NEST — apartment interior high up, overlooking street
const nestY=22;
const nest={x: -22.2, y: nestY, z: 2};
{
  const wallC=[0.82,0.76,0.68];
  // floor
  addSolid(offsetG(boxGeom(8,0.28,7, ...wallC),0,0,0), tex.wood, nest.x, nestY, nest.z, 8,0.28,7);
  // ceiling
  addSolid(offsetG(boxGeom(8,0.25,7,0.75,0.72,0.68),0,0,0), tex.plas, nest.x, nestY+3.2, nest.z, 8,0.25,7);
  // back wall (-X, away from street)
  addSolid(offsetG(boxGeom(0.35,3.2,7,...wallC),0,1.6,0), tex.plas, nest.x-3.9, nestY, nest.z, 0.35,3.2,7);
  // side walls along Z
  addSolid(offsetG(boxGeom(8,3.2,0.35,...wallC),0,1.6,0), tex.plas, nest.x, nestY, nest.z-3.4, 8,3.2,0.35);
  addSolid(offsetG(boxGeom(8,3.2,0.35,...wallC),0,1.6,0), tex.plas, nest.x, nestY, nest.z+3.4, 8,3.2,0.35);
  // +X wall with WINDOW toward street: pillars, lintel, sill
  addSolid(offsetG(boxGeom(0.4,3.2,1.5,...wallC),0,1.6,0), tex.plas, nest.x+3.95, nestY, nest.z-2.7, 0.4,3.2,1.5);
  addSolid(offsetG(boxGeom(0.4,3.2,1.5,...wallC),0,1.6,0), tex.plas, nest.x+3.95, nestY, nest.z+2.7, 0.4,3.2,1.5);
  addSolid(offsetG(boxGeom(0.4,0.55,7,...wallC),0,0.27,0), tex.plas, nest.x+3.95, nestY+2.85, nest.z, 0.4,0.55,7);
  addSolid(offsetG(boxGeom(0.4,0.75,7,...wallC),0,0.37,0), tex.plas, nest.x+3.95, nestY, nest.z, 0.4,0.75,7);
  addSolid(offsetG(boxGeom(0.9,0.12,4.4,0.45,0.42,0.38),0,0,0), tex.conc, nest.x+4.6, nestY+1.05, nest.z, 0.9,0.12,4.4);
  addSolid(offsetG(boxGeom(0.08,0.55,4.4,0.7,0.7,0.72),0,0,0), tex.metal, nest.x+5.0, nestY+1.4, nest.z, 0.08,0.55,4.4);
  // furniture
  addSolid(offsetG(boxGeom(1.6,0.7,0.7,0.35,0.22,0.12),0,0.35,0), tex.wood, nest.x-2.2, nestY+0.14, nest.z-1.5, 1.6,0.7,0.7);
  addSolid(offsetG(cylGeom(0.22,0.85,10,0.2,0.15,0.1),0,0.42,0), tex.wood, nest.x+2.4, nestY+0.14, nest.z-1.8, 0.5,0.85,0.5);
  // exterior facade of nest building below window
  building(-36, 2, 14, 14, 8, [0.68,0.58,0.48]);
}

// sky sun mesh
const sunMesh=meshFrom(gl, sphereGeom(6,12,1,0.95,0.7));
sunMesh.model[12]=80; sunMesh.model[13]=70; sunMesh.model[14]=-40;
const sunPos=v3(80,70,-40);

// clouds as flattened ellipsoids
const clouds=[];
for(let i=0;i<10;i++){
  const g=mergeG([
    offsetG(sphereGeom(8,8,0.95,0.96,0.98),0,0,0),
    offsetG(sphereGeom(6,8,0.95,0.96,0.98),7,0.5,2),
    offsetG(sphereGeom(5,8,0.95,0.96,0.98),-6,0.2,-1),
  ]);
  const m=meshFrom(gl,g);
  m.model[12]=-40+i*18; m.model[13]=48+((i*7)%9); m.model[14]=-50+(i%3)*20;
  clouds.push(m);
}

function rifleGeom(){
  const parts=[];
  const rec=offsetG(boxGeom(0.085,0.095,0.42,0.14,0.14,0.15), 0.12,-0.02,-0.05);
  parts.push(rec);
  parts.push(offsetG(cylGeom(0.012,0.72,10,0.18,0.18,0.2), 0.12,0.01,0.42)); // barrel along +z later rotated
  // Actually barrel along -Z for FPS: we'll orient later
  parts.push(offsetG(cylGeom(0.018,0.12,10,0.1,0.1,0.1), 0.12,0.01,0.12)); // muzzle brake
  parts.push(offsetG(boxGeom(0.04,0.07,0.22,0.1,0.1,0.11), 0.12,-0.07,-0.18)); // mag
  parts.push(offsetG(boxGeom(0.03,0.09,0.16,0.18,0.12,0.1), 0.12,-0.08,-0.32)); // stock grip
  parts.push(offsetG(boxGeom(0.04,0.05,0.28,0.16,0.16,0.16), 0.12,0.02,-0.38)); // stock
  parts.push(offsetG(cylGeom(0.022,0.14,8,0.08,0.1,0.12), 0.12,0.08,-0.02)); // scope tube
  parts.push(offsetG(cylGeom(0.028,0.05,8,0.05,0.05,0.06), 0.12,0.08,0.06));
  parts.push(offsetG(cylGeom(0.028,0.05,8,0.05,0.05,0.06), 0.12,0.08,-0.1));
  return mergeG(parts);
}
const rifle=meshFrom(gl, rifleGeom(), tex.metal);

// NPCs
function humanGeom(kind){
  const skinC= kind==="flag"? [0.82,0.62,0.48]: [0.78+Math.random()*0.1,0.55,0.42];
  const shirt= kind==="flag"? [0.08,0.08,0.1]: [0.2+Math.random()*0.5,0.25,0.3+Math.random()*0.4];
  const pants=[0.18,0.2,0.28];
  const parts=[];
  parts.push(offsetG(sphereGeom(0.13,10,...skinC),0,1.62,0)); // head
  parts.push(offsetG(sphereGeom(0.035,6,0.12,0.18,0.22), -0.045,1.64,0.11)); // eyes
  parts.push(offsetG(sphereGeom(0.035,6,0.12,0.18,0.22), 0.045,1.64,0.11));
  parts.push(offsetG(cylGeom(0.16,0.42,8,...shirt),0,1.28,0)); // torso
  if(kind==="flag"){
    parts.push(offsetG(sphereGeom(0.28,8,0.08,0.08,0.1),0,1.45,0)); // chador hood
    parts.push(offsetG(boxGeom(0.55,0.85,0.35,0.08,0.08,0.1),0,1.05,0));
  }
  parts.push(offsetG(cylGeom(0.055,0.38,6,...shirt), -0.22,1.22,0));
  parts.push(offsetG(cylGeom(0.055,0.38,6,...shirt), 0.22,1.22,0));
  parts.push(offsetG(cylGeom(0.07,0.5,6,...pants), -0.08,0.55,0));
  parts.push(offsetG(cylGeom(0.07,0.5,6,...pants), 0.08,0.55,0));
  return mergeG(parts);
}

function flagCloth(){
  const P=[],N=[],C=[],U=[];
  const gw=8,gh=5, w=0.7,h=0.42;
  for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){
    if(i===gw-1||j===gh-1) continue;
    const q=(ii,jj)=>{
      const u=ii/gw,v=jj/gh;
      return [u*w, v*h, 0, 0,0,1, u,v];
    };
    const a=q(i,j),b=q(i+1,j),c=q(i+1,j+1),d=q(i,j+1);
    for(const t of [a,b,c,a,c,d]){P.push(t[0],t[1],t[2]);N.push(0,0,1);C.push(1,1,1);U.push(t[6],t[7]);}
  }
  return {p:new Float32Array(P),n:new Float32Array(N),c:new Float32Array(C),u:new Float32Array(U), gw,gh};
}

const npcs=[];
function spawnNpc(kind,x,z){
  const g=humanGeom(kind);
  const m=meshFrom(gl,g, kind==="flag"?tex.chad:tex.skin);
  const n={
    kind, mesh:m, x,y:0,z, yaw:Math.random()*6.28,
    spd: kind==="flag"?0.7:1.15,
    state:"walk", t:Math.random()*10, alive:true,
    vx:0,vy:0,vz:0, rag:false, parts:null,
    hp:1, blood:[]
  };
  if(kind==="flag"){
    const fg=flagCloth();
    n.flagBase=fg;
    n.flag=meshFrom(gl, {p:new Float32Array(fg.p), n:fg.n, c:fg.c, u:fg.u}, tex.flag);
    n.torn=false;
  }
  npcs.push(n);
}

for(let i=0;i<18;i++) spawnNpc("civ", (Math.random()-0.5)*16, -50+i*6 + Math.random()*3);
for(let i=0;i<8;i++) spawnNpc("flag", (Math.random()-0.5)*10, -40+i*12);

const decals=[];
function addDecal(x,y,z, nx,ny,nz, blood){
  const g=blood? sphereGeom(0.07,6,0.45,0.02,0.02) : boxGeom(0.08,0.08,0.04,0.08,0.07,0.06);
  const m=meshFrom(gl,g, blood?null:tex.conc);
  // inset into surface
  m.model[12]=x-nx*0.02; m.model[13]=y-ny*0.02; m.model[14]=z-nz*0.02;
  decals.push(m);
}

// PLAYER
const P={
  x: nest.x, y: nestY+1.65, z: nest.z+1.2,
  vx:0,vy:0,vz:0, yaw:0.05, pitch:-0.28,
  onGround:true, aiming:false, ammo:5, mag:5, reserve:25,
  reloading:false, relT:0, recoil:0, score:0, jump:false
};

const keys={};
addEventListener("keydown",e=>{keys[e.code]=true; if(e.code==="Space") e.preventDefault();});
addEventListener("keyup",e=>keys[e.code]=false);

const lockEl=document.getElementById("lock");
canvas.addEventListener("click",()=>canvas.requestPointerLock());
document.addEventListener("pointerlockchange",()=>{
  lockEl.style.display=document.pointerLockElement===canvas?"none":"flex";
});
addEventListener("mousemove",e=>{
  if(document.pointerLockElement!==canvas) return;
  const s=P.aiming?0.0006:0.0022;
  P.yaw-=e.movementX*s; P.pitch-=e.movementY*s;
  P.pitch=Math.max(-1.4,Math.min(1.4,P.pitch));
});
addEventListener("mousedown",e=>{
  if(document.pointerLockElement!==canvas) return;
  if(e.button===2) P.aiming=true;
  if(e.button===0) shoot();
});
addEventListener("mouseup",e=>{ if(e.button===2) P.aiming=false; });
addEventListener("contextmenu",e=>e.preventDefault());
addEventListener("keydown",e=>{ if(e.code==="KeyR") startReload(); });

function startReload(){
  if(P.reloading||P.ammo===P.mag||P.reserve<=0) return;
  P.reloading=true; P.relT=0;
}

function collidePlayer(nx,ny,nz){
  const r=0.28, h=1.6;
  const feet=ny-1.55;
  for(const c of colliders){
    if(nx+r>c.min[0]&&nx-r<c.max[0]&& nz+r>c.min[2]&&nz-r<c.max[2] && feet<c.max[1]&& ny>c.min[1]){
      // push out on smallest axis
      const ox1=c.max[0]-(nx-r), ox2=(nx+r)-c.min[0];
      const oz1=c.max[2]-(nz-r), oz2=(nz+r)-c.min[2];
      const oy=c.max[1]-feet;
      const mx=Math.min(ox1,ox2), mz=Math.min(oz1,oz2);
      if(oy<mx && oy<mz && P.vy<=0){ ny=c.max[1]+1.55; P.vy=0; P.onGround=true; }
      else if(mx<mz){ nx += ox1<ox2? ox1+0.001: -(ox2+0.001); }
      else { nz += oz1<oz2? oz1+0.001: -(oz2+0.001); }
    }
  }
  // floor of nest / street
  if(ny<1.65){ ny=1.65; P.vy=0; P.onGround=true; }
  // nest floor
  if(Math.abs(nx-nest.x)<4 && Math.abs(nz-nest.z)<3.6 && feet<nestY+0.3 && ny>nestY){
    ny=nestY+1.65; P.vy=0; P.onGround=true;
  }
  return [nx,ny,nz];
}

function fwd(){
  return v3(Math.sin(P.yaw)*Math.cos(P.pitch), Math.sin(P.pitch), Math.cos(P.yaw)*Math.cos(P.pitch));
}

function rayHit(o,d, maxd=220){
  let best=maxd, hit=null;
  // npc
  for(const n of npcs){
    if(!n.alive && n.rag) {
      // still can hit corpse
    }
    const dx=n.x-o[0], dy=(n.y+1.1)-o[1], dz=n.z-o[2];
    const t=dx*d[0]+dy*d[1]+dz*d[2];
    if(t<0||t>best) continue;
    const px=o[0]+d[0]*t-n.x, py=o[1]+d[1]*t-(n.y+1.1), pz=o[2]+d[2]*t-n.z;
    if(px*px+py*py*0.5+pz*pz < 0.28){ best=t; hit={type:"npc",n,t, x:o[0]+d[0]*t,y:o[1]+d[1]*t,z:o[2]+d[2]*t}; }
  }
  // world colliders as boxes
  for(const c of colliders){
    // slab
    let tmin=0,tmax=best;
    for(let a=0;a<3;a++){
      const orig=o[a], dir=d[a];
      if(Math.abs(dir)<1e-6){ if(orig<c.min[a]||orig>c.max[a]) {tmin=1;tmax=0;} }
      else {
        let t1=(c.min[a]-orig)/dir, t2=(c.max[a]-orig)/dir; if(t1>t2){const k=t1;t1=t2;t2=k;}
        tmin=Math.max(tmin,t1); tmax=Math.min(tmax,t2);
      }
    }
    if(tmin<tmax && tmin>0.15 && tmin<best){
      best=tmin;
      const hx=o[0]+d[0]*tmin,hy=o[1]+d[1]*tmin,hz=o[2]+d[2]*tmin;
      let nx=0,ny=0,nz=0;
      const e=0.04;
      if(Math.abs(hx-c.min[0])<e)nx=-1; else if(Math.abs(hx-c.max[0])<e)nx=1;
      else if(Math.abs(hy-c.min[1])<e)ny=-1; else if(Math.abs(hy-c.max[1])<e)ny=1;
      else if(Math.abs(hz-c.min[2])<e)nz=-1; else nz= (Math.abs(hz-c.max[2])<Math.abs(hz-c.min[2]))?1:-1;
      hit={type:"world",t:tmin,x:hx,y:hy,z:hz,nx,ny,nz};
    }
  }
  return hit;
}

const tracers=[];
function shoot(){
  if(P.reloading||P.ammo<=0){ startReload(); return; }
  P.ammo--; P.recoil+=0.045;
  const f=fwd();
  const o=v3(P.x, P.y, P.z);
  const hit=rayHit(o,f);
  tracers.push({x:o[0],y:o[1],z:o[2], dx:f[0],dy:f[1],dz:f[2], life:0.12, t:hit?hit.t:80});
  if(!hit) return;
  if(hit.type==="npc"){
    const n=hit.n;
    addDecal(hit.x,hit.y,hit.z, f[0],f[1],f[2], true);
    n.blood.push({x:hit.x,y:hit.y,z:hit.z});
    if(n.alive){
      n.alive=false; n.rag=true; n.vy=1.2;
      n.vx=f[0]*3; n.vz=f[2]*3;
      if(n.kind==="flag"){ P.score+=100; if(n.flag) n.torn=true; }
    }
  } else {
    addDecal(hit.x,hit.y,hit.z, hit.nx,hit.ny,hit.nz, false);
    // gouge chunk
    const chunk=meshFrom(gl, boxGeom(0.12,0.12,0.12,0.35,0.3,0.25), tex.conc);
    chunk.model[12]=hit.x-hit.nx*0.04; chunk.model[13]=hit.y-hit.ny*0.04; chunk.model[14]=hit.z-hit.nz*0.04;
    decals.push(chunk);
  }
}

const tracerMesh=meshFrom(gl, cylGeom(0.012,1,6,1,0.85,0.35));

function placeHuman(n){
  ident(n.mesh.model);
  const tmp=m4();
  trans(n.mesh.model, n.x, n.y, n.z, tmp);
  rotY(tmp, n.yaw, n.mesh.model);
}

function updateFlag(n,t){
  if(!n.flag) return;
  const p=n.flag.vp ? null : null;
  const src=n.flagBase.p;
  const np=new Float32Array(src);
  const torn=n.torn?0.35:1;
  for(let i=0;i<np.length;i+=3){
    const u=src[i]/0.7;
    np[i]=src[i];
    np[i+1]=src[i+1]+Math.sin(t*4+u*8)*0.03*u;
    np[i+2]=src[i+2]+Math.sin(t*5+u*6)*0.06*u*torn;
    if(n.torn && u>0.45) { np[i]+=0.15; np[i+2]+=0.2; }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, n.flag.vp);
  gl.bufferData(gl.ARRAY_BUFFER, np, gl.DYNAMIC_DRAW);
  ident(n.flag.model);
  const tmp=m4();
  trans(n.flag.model, n.x+0.28, n.y+1.15, n.z, tmp);
  rotY(tmp, n.yaw, n.flag.model);
}

let last=performance.now();
const eye=v3(), cen=v3();
const cam={fov:1.15, cen};

const mapCv=document.createElement("canvas");
mapCv.width=168; mapCv.height=168;
document.getElementById("minimap").appendChild(mapCv);
const mx=mapCv.getContext("2d");

function hud(){
  document.getElementById("ammo").querySelector(".n").textContent=`${P.ammo} / ${P.reserve}`;
  document.getElementById("score").textContent=`SCORE  ${P.score}`;
  document.getElementById("wind").textContent=`WIND  ${(Math.sin(performance.now()*0.0003)*6).toFixed(1)} m/s`;
  document.getElementById("scope").classList.toggle("on", P.aiming);
  document.getElementById("cross").style.opacity=P.aiming?0:1;
  mx.fillStyle="#1a2a1c"; mx.fillRect(0,0,168,168);
  mx.save(); mx.translate(84,84); mx.rotate(-P.yaw);
  mx.fillStyle="#3a4a38"; mx.fillRect(-60,-80,120,160);
  mx.fillStyle="#2a2a2a"; mx.fillRect(-14,-80,28,160);
  mx.fillStyle="#c8c070"; mx.beginPath(); mx.arc(0,0,4,0,6.3); mx.fill();
  mx.fillStyle="#e05050";
  for(const n of npcs){
    if(n.kind!=="flag"||!n.alive) continue;
    mx.fillRect((n.x-P.x)*1.2-2, (n.z-P.z)*1.2-2, 4,4);
  }
  mx.restore();
  mx.strokeStyle="#8fbf90"; mx.lineWidth=3; mx.beginPath(); mx.arc(84,84,80,0,6.3); mx.stroke();
}

function loop(now){
  const dt=Math.min(0.033,(now-last)/1000); last=now;
  const t=now*0.001;

  // movement
  const sp=(P.aiming?2.2:5.2);
  let mx=0,mz=0;
  if(keys.KeyW){mx+=Math.sin(P.yaw); mz+=Math.cos(P.yaw);}
  if(keys.KeyS){mx-=Math.sin(P.yaw); mz-=Math.cos(P.yaw);}
  if(keys.KeyA){mx-=Math.cos(P.yaw); mz+=Math.sin(P.yaw);}
  if(keys.KeyD){mx+=Math.cos(P.yaw); mz-=Math.sin(P.yaw);}
  const ml=Math.hypot(mx,mz)||1; mx/=ml; mz/=ml;
  P.x+=mx*sp*dt; P.z+=mz*sp*dt;
  if(keys.Space && P.onGround){ P.vy=6.2; P.onGround=false; }
  P.vy-=18*dt; P.y+=P.vy*dt;
  P.onGround=false;
  const c=collidePlayer(P.x,P.y,P.z); P.x=c[0];P.y=c[1];P.z=c[2];
  P.recoil*=0.86;
  P.pitch+=P.recoil*0.02;

  if(P.reloading){
    P.relT+=dt;
    if(P.relT>2.1){
      const need=P.mag-P.ammo; const g=Math.min(need,P.reserve);
      P.ammo+=g; P.reserve-=g; P.reloading=false;
    }
  }

  // npcs
  for(const n of npcs){
    if(n.rag){
      n.vy-=16*dt; n.y+=n.vy*dt; n.x+=n.vx*dt; n.z+=n.vz*dt;
      if(n.y<0){n.y=0;n.vy=0;n.vx*=0.8;n.vz*=0.8;}
      n.yaw+=dt*2;
      placeHuman(n);
      if(n.flag) updateFlag(n,t);
      continue;
    }
    n.t+=dt;
    if(n.state==="walk"){
      n.x+=Math.sin(n.yaw)*n.spd*dt;
      n.z+=Math.cos(n.yaw)*n.spd*dt;
      n.y=Math.abs(Math.sin(n.t*6))*0.04;
      if(n.t>4+ (n.x%3)) { n.state="idle"; n.t=0; }
    } else {
      n.y=0;
      if(n.t>2){ n.state="walk"; n.t=0; n.yaw+= (Math.random()-0.5)*1.4; }
    }
    // keep on street
    n.x=Math.max(-10,Math.min(10,n.x));
    n.z=Math.max(-75,Math.min(75,n.z));
    // collider vs buildings
    for(const col of colliders){
      if(n.x>col.min[0]-0.3&&n.x<col.max[0]+0.3&&n.z>col.min[2]-0.3&&n.z<col.max[2]+0.3 && col.max[1]>1){
        n.yaw+=Math.PI*0.5; n.x+=Math.sin(n.yaw)*0.4; n.z+=Math.cos(n.yaw)*0.4;
      }
    }
    placeHuman(n);
    if(n.flag) updateFlag(n,t);
  }

  const f=fwd();
  eye[0]=P.x; eye[1]=P.y; eye[2]=P.z;
  cen[0]=P.x+f[0]; cen[1]=P.y+f[1]; cen[2]=P.z+f[2];
  cam.fov=P.aiming?0.22:1.05;
  const lookingSun = f[0]*sunPos[0]+f[1]*sunPos[1]+f[2]*sunPos[2] > 0.92*len(sunPos);

  R.begin(cam, eye, sunPos, lookingSun);
  for(const m of solids) R.draw(m);
  for(const c of clouds){ c.model[12]+=dt*1.5; if(c.model[12]>90)c.model[12]=-80; R.draw(c); }
  R.draw(sunMesh);
  for(const n of npcs){ R.draw(n.mesh); if(n.flag) R.draw(n.flag); }
  for(const d of decals) R.draw(d);

  // tracers
  for(let i=tracers.length-1;i>=0;i--){
    const tr=tracers[i]; tr.life-=dt;
    if(tr.life<=0){tracers.splice(i,1);continue;}
    ident(tracerMesh.model);
    const tmp=m4(), tmp2=m4();
    trans(tracerMesh.model, tr.x+tr.dx*2, tr.y+tr.dy*2, tr.z+tr.dz*2, tmp);
    rotY(tmp, P.yaw, tmp2);
    rotX(tmp2, -P.pitch, tracerMesh.model);
    scaleInPlace(tracerMesh.model, 1, tr.t*0.15, 1);
    R.draw(tracerMesh);
  }

  // rifle viewmodel
  ident(rifle.model);
  const bob=P.aiming?0:Math.sin(t*8)*0.008;
  const rel=P.reloading? Math.sin(P.relT*4)*0.25 : 0;
  const vm=m4(), t1=m4(), t2=m4();
  lookAt(eye,cen,v3(0,1,0),vm); // not used
  // place rifle in camera space then to world
  const ox=P.aiming?0.02:0.18, oy=P.aiming?-0.04:-0.12+bob+rel, oz=P.aiming?0.28:0.42;
  const rx=P.x + f[0]*oz + Math.cos(P.yaw)*ox;
  const ry=P.y + f[1]*oz + oy - P.recoil;
  const rz=P.z + f[2]*oz - Math.sin(P.yaw)*ox;
  trans(rifle.model, rx,ry,rz, t1);
  rotY(t1, P.yaw, t2);
  rotX(t2, -P.pitch + (P.reloading?0.4:0), rifle.model);
  R.draw(rifle);

  if(lookingSun) document.getElementById("dmg").style.opacity="0.35";
  else document.getElementById("dmg").style.opacity="0";

  hud();
  requestAnimationFrame(loop);
}

function scaleInPlace(m,x,y,z){
  m[0]*=x;m[1]*=x;m[2]*=x;
  m[4]*=y;m[5]*=y;m[6]*=y;
  m[8]*=z;m[9]*=z;m[10]*=z;
}

requestAnimationFrame(loop);
