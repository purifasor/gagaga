import { ident, mul, persp, lookAt, m4, v3 } from "./math.js";

const VS=`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;attribute vec2 aU;
uniform mat4 uMVP,uM;uniform mat3 uN;
varying vec3 vN,vC,vW;varying vec2 vU;
void main(){vec4 w=uM*vec4(aP,1.0);vW=w.xyz;vN=normalize(uN*aN);vC=aC;vU=aU;gl_Position=uMVP*vec4(aP,1.0);}`;

const FS=`precision mediump float;
varying vec3 vN,vC,vW;varying vec2 vU;
uniform vec3 uL,uCam,uSun;uniform sampler2D uT;uniform float uFog,uSunI,uTex;
void main(){
  vec3 n=normalize(vN);
  vec3 col=mix(vC,texture2D(uT,vU).rgb*vC,uTex);
  vec3 L=normalize(uL-vW);
  float diff=max(dot(n,L),0.08);
  vec3 V=normalize(uCam-vW);
  float spec=pow(max(dot(reflect(-L,n),V),0.0),48.0)*0.25;
  vec3 sunD=normalize(uSun-vW);
  float sunH=pow(max(dot(V,normalize(uSun)),0.0),80.0)*uSunI;
  vec3 lit=col*diff+vec3(spec)+vec3(1.0,0.92,0.7)*sunH*0.35;
  float fog=clamp((length(uCam-vW)-40.0)/uFog,0.0,1.0);
  vec3 fogC=vec3(0.55,0.68,0.82);
  gl_FragColor=vec4(mix(lit,fogC,fog),1.0);
}`;

function compile(gl,t,s){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);return sh;}
function prog(gl){
  const p=gl.createProgram();
  gl.attachShader(p,compile(gl,gl.VERTEX_SHADER,VS));
  gl.attachShader(p,compile(gl,gl.FRAGMENT_SHADER,FS));
  gl.linkProgram(p);return p;
}

export class Mesh {
  constructor(gl, pos, nrm, col, uv){
    this.gl=gl; this.n=pos.length/3;
    this.vp=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.vp); gl.bufferData(gl.ARRAY_BUFFER,pos,gl.STATIC_DRAW);
    this.vn=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.vn); gl.bufferData(gl.ARRAY_BUFFER,nrm,gl.STATIC_DRAW);
    this.vc=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.vc); gl.bufferData(gl.ARRAY_BUFFER,col,gl.STATIC_DRAW);
    this.vu=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.vu); gl.bufferData(gl.ARRAY_BUFFER,uv,gl.STATIC_DRAW);
    this.model=ident(m4()); this.tex=null; this.useTex=0;
  }
}

export class Renderer {
  constructor(canvas){
    this.gl=canvas.getContext("webgl",{antialias:true,alpha:false});
    const gl=this.gl;
    this.p=prog(gl);
    this.loc={
      aP:gl.getAttribLocation(this.p,"aP"), aN:gl.getAttribLocation(this.p,"aN"),
      aC:gl.getAttribLocation(this.p,"aC"), aU:gl.getAttribLocation(this.p,"aU"),
      uMVP:gl.getUniformLocation(this.p,"uMVP"), uM:gl.getUniformLocation(this.p,"uM"),
      uN:gl.getUniformLocation(this.p,"uN"), uL:gl.getUniformLocation(this.p,"uL"),
      uCam:gl.getUniformLocation(this.p,"uCam"), uSun:gl.getUniformLocation(this.p,"uSun"),
      uT:gl.getUniformLocation(this.p,"uT"), uFog:gl.getUniformLocation(this.p,"uFog"),
      uSunI:gl.getUniformLocation(this.p,"uSunI"), uTex:gl.getUniformLocation(this.p,"uTex")
    };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    gl.clearColor(0.52,0.66,0.82,1);
    this.white=this.solidTex(255,255,255);
    this.mvp=m4(); this.tmp=m4(); this.nm=new Float32Array(9);
  }
  solidTex(r,g,b){
    const gl=this.gl, t=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array([r,g,b]));
    return t;
  }
  canvasTex(cv){
    const gl=this.gl, t=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
    return t;
  }
  resize(){
    const c=this.gl.canvas, d=devicePixelRatio||1;
    const w=c.clientWidth*d, h=c.clientHeight*d;
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;this.gl.viewport(0,0,w,h);}
  }
  begin(cam, eye, sun, lookingSun){
    const gl=this.gl; this.resize();
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.p);
    persp(cam.fov, gl.canvas.width/gl.canvas.height, 0.08, 420, this.tmp);
    lookAt(eye, cam.cen, v3(0,1,0), this.mvp);
    mul(this.tmp, this.mvp, this.mvp);
    gl.uniform3fv(this.loc.uL, sun);
    gl.uniform3fv(this.loc.uCam, eye);
    gl.uniform3fv(this.loc.uSun, sun);
    gl.uniform1f(this.loc.uFog, 220);
    gl.uniform1f(this.loc.uSunI, lookingSun?1.4:0.15);
    gl.uniform1i(this.loc.uT, 0);
  }
  draw(mesh){
    const gl=this.gl, L=this.loc;
    gl.uniformMatrix4fv(L.uMVP,false, mul(this.mvp, mesh.model, this.tmp));
    gl.uniformMatrix4fv(L.uM,false, mesh.model);
    const m=mesh.model;
    this.nm[0]=m[0];this.nm[1]=m[1];this.nm[2]=m[2];
    this.nm[3]=m[4];this.nm[4]=m[5];this.nm[5]=m[6];
    this.nm[6]=m[8];this.nm[7]=m[9];this.nm[8]=m[10];
    gl.uniformMatrix3fv(L.uN,false,this.nm);
    gl.uniform1f(L.uTex, mesh.useTex);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, mesh.tex||this.white);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vp); gl.enableVertexAttribArray(L.aP); gl.vertexAttribPointer(L.aP,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vn); gl.enableVertexAttribArray(L.aN); gl.vertexAttribPointer(L.aN,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vc); gl.enableVertexAttribArray(L.aC); gl.vertexAttribPointer(L.aC,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vu); gl.enableVertexAttribArray(L.aU); gl.vertexAttribPointer(L.aU,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLES,0,mesh.n);
  }
}

export function boxGeom(sx,sy,sz, r,g,b, uScale=1){
  const hx=sx/2,hy=sy/2,hz=sz/2;
  const faces=[
    [[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz],[0,0,1]],
    [[hx,-hy,-hz],[-hx,-hy,-hz],[-hx,hy,-hz],[hx,hy,-hz],[0,0,-1]],
    [[-hx,hy,-hz],[-hx,hy,hz],[hx,hy,hz],[hx,hy,-hz],[0,1,0]],
    [[-hx,-hy,hz],[-hx,-hy,-hz],[hx,-hy,-hz],[hx,-hy,hz],[0,-1,0]],
    [[hx,-hy,hz],[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz],[1,0,0]],
    [[-hx,-hy,-hz],[-hx,-hy,hz],[-hx,hy,hz],[-hx,hy,-hz],[-1,0,0]],
  ];
  const P=[],N=[],C=[],U=[];
  for(const f of faces){
    const q=[f[0],f[1],f[2],f[0],f[2],f[3]];
    for(const p of q){P.push(...p);N.push(...f[4]);C.push(r,g,b);}
    U.push(0,0,uScale,0,uScale,uScale, 0,0,uScale,uScale,0,uScale);
  }
  return {p:new Float32Array(P),n:new Float32Array(N),c:new Float32Array(C),u:new Float32Array(U)};
}

export function sphereGeom(rad, seg, r,g,b){
  const P=[],N=[],C=[],U=[];
  function sph(i,j){
    const th=i/seg*Math.PI, ph=j/seg*Math.PI*2;
    const x=Math.sin(th)*Math.cos(ph), y=Math.cos(th), z=Math.sin(th)*Math.sin(ph);
    return [x*rad,y*rad,z*rad,x,y,z,j/seg,i/seg];
  }
  for(let i=0;i<seg;i++)for(let j=0;j<seg;j++){
    const a=sph(i,j),b=sph(i+1,j),c=sph(i+1,j+1),d=sph(i,j+1);
    const tri=[a,b,c,a,c,d];
    for(const t of tri){P.push(t[0],t[1],t[2]);N.push(t[3],t[4],t[5]);C.push(r,g,b);U.push(t[6],t[7]);}
  }
  return {p:new Float32Array(P),n:new Float32Array(N),c:new Float32Array(C),u:new Float32Array(U)};
}

export function cylGeom(r,h,seg, cr,cg,cb){
  const P=[],N=[],C=[],U=[]; const hy=h/2;
  for(let i=0;i<seg;i++){
    const a=i/seg*Math.PI*2, b=(i+1)/seg*Math.PI*2;
    const xa=Math.cos(a)*r,za=Math.sin(a)*r, xb=Math.cos(b)*r,zb=Math.sin(b)*r;
    const q=[[xa,-hy,za],[xb,-hy,zb],[xb,hy,zb],[xa,-hy,za],[xb,hy,zb],[xa,hy,za]];
    const ns=[[xa,0,za],[xb,0,zb],[xb,0,zb],[xa,0,za],[xb,0,zb],[xa,0,za]];
    for(let k=0;k<6;k++){P.push(...q[k]);N.push(...ns[k]);C.push(cr,cg,cb);U.push(0,0);}
    P.push(0,hy,0, xa,hy,za, xb,hy,zb); N.push(0,1,0,0,1,0,0,1,0); C.push(cr,cg,cb,cr,cg,cb,cr,cg,cb); U.push(0,0,0,0,0,0);
    P.push(0,-hy,0, xb,-hy,zb, xa,-hy,za); N.push(0,-1,0,0,-1,0,0,-1,0); C.push(cr,cg,cb,cr,cg,cb,cr,cg,cb); U.push(0,0,0,0,0,0);
  }
  return {p:new Float32Array(P),n:new Float32Array(N),c:new Float32Array(C),u:new Float32Array(U)};
}

export function mergeG(list){
  let np=0; for(const g of list) np+=g.p.length;
  const p=new Float32Array(np), n=new Float32Array(np), c=new Float32Array(np), u=new Float32Array(np/3*2);
  let i=0,iu=0;
  for(const g of list){
    p.set(g.p,i); n.set(g.n,i); c.set(g.c,i); u.set(g.u,iu);
    i+=g.p.length; iu+=g.u.length;
  }
  return {p,n,c,u};
}

export function offsetG(g,x,y,z){
  const p=new Float32Array(g.p);
  for(let i=0;i<p.length;i+=3){p[i]+=x;p[i+1]+=y;p[i+2]+=z;}
  return {p,n:g.n,c:g.c,u:g.u};
}

export function meshFrom(gl,g,tex){
  const m=new Mesh(gl,g.p,g.n,g.c,g.u);
  if(tex){m.tex=tex;m.useTex=1;}
  return m;
}
