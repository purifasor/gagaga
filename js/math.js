export function v3(x=0,y=0,z=0){return new Float32Array([x,y,z]);}
export function add(a,b,o){o[0]=a[0]+b[0];o[1]=a[1]+b[1];o[2]=a[2]+b[2];return o;}
export function sub(a,b,o){o[0]=a[0]-b[0];o[1]=a[1]-b[1];o[2]=a[2]-b[2];return o;}
export function scl(a,s,o){o[0]=a[0]*s;o[1]=a[1]*s;o[2]=a[2]*s;return o;}
export function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
export function cross(a,b,o){o[0]=a[1]*b[2]-a[2]*b[1];o[1]=a[2]*b[0]-a[0]*b[2];o[2]=a[0]*b[1]-a[1]*b[0];return o;}
export function len(a){return Math.hypot(a[0],a[1],a[2]);}
export function nrm(a,o){const l=len(a)||1;o[0]=a[0]/l;o[1]=a[1]/l;o[2]=a[2]/l;return o;}
export function cpy(a,o){o[0]=a[0];o[1]=a[1];o[2]=a[2];return o;}
export function lerp(a,b,t,o){o[0]=a[0]+(b[0]-a[0])*t;o[1]=a[1]+(b[1]-a[1])*t;o[2]=a[2]+(b[2]-a[2])*t;return o;}

export function m4(){return new Float32Array(16);}
export function ident(o){o.fill(0);o[0]=o[5]=o[10]=o[15]=1;return o;}
export function mul(a,b,o){
  const t=new Float32Array(16);
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)t[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3];
  o.set(t);return o;
}
export function persp(fovy,asp,n,f,o){
  const t=1/Math.tan(fovy/2);ident(o);
  o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=(2*f*n)/(n-f);o[15]=0;return o;
}
export function lookAt(eye,cen,up,o){
  const z=v3(),x=v3(),y=v3();
  nrm(sub(eye,cen,z),z);nrm(cross(up,z,x),x);cross(z,x,y);
  ident(o);
  o[0]=x[0];o[4]=x[1];o[8]=x[2];
  o[1]=y[0];o[5]=y[1];o[9]=y[2];
  o[2]=z[0];o[6]=z[1];o[10]=z[2];
  o[12]=-dot(x,eye);o[13]=-dot(y,eye);o[14]=-dot(z,eye);return o;
}
export function trans(m,x,y,z,o){ident(o);o[12]=x;o[13]=y;o[14]=z;return mul(m,o,o);}
export function scaleM(m,x,y,z,o){ident(o);o[0]=x;o[5]=y;o[10]=z;return mul(m,o,o);}
export function rotY(m,a,o){ident(o);const c=Math.cos(a),s=Math.sin(a);o[0]=c;o[2]=s;o[8]=-s;o[10]=c;return mul(m,o,o);}
export function rotX(m,a,o){ident(o);const c=Math.cos(a),s=Math.sin(a);o[5]=c;o[6]=s;o[9]=-s;o[10]=c;return mul(m,o,o);}
export function rotZ(m,a,o){ident(o);const c=Math.cos(a),s=Math.sin(a);o[0]=c;o[1]=s;o[4]=-s;o[5]=c;return mul(m,o,o);}
