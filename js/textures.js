export function makeTex(w,h,fn){
  const c=document.createElement("canvas"); c.width=w;c.height=h;
  const x=c.getContext("2d"); fn(x,w,h); return c;
}
function nse(x,y){return (Math.sin(x*12.9898+y*78.233)*43758.5453)%1;}

export function brick(){
  return makeTex(256,256,(x,w,h)=>{
    x.fillStyle="#6a3a2a"; x.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=16){
      const off=(Math.floor(y/16)%2)*20;
      for(let px=-20;px<w;px+=40){
        const v=20+((nse(px,y)*30)|0);
        x.fillStyle=`rgb(${140+v},${70+v/2},${50})`;
        x.fillRect(px+off+1,y+1,38,14);
      }
    }
  });
}
export function asphalt(){
  return makeTex(256,256,(x,w,h)=>{
    const im=x.createImageData(w,h);
    for(let i=0;i<im.data.length;i+=4){
      const g=40+(nse(i,i*0.01)*25)|0;
      im.data[i]=g;im.data[i+1]=g;im.data[i+2]=g+4;im.data[i+3]=255;
    }
    x.putImageData(im,0,0);
    x.strokeStyle="#c8b44a"; x.lineWidth=6;
    x.beginPath(); x.moveTo(w/2,0); x.lineTo(w/2,h); x.setLineDash([18,16]); x.stroke();
  });
}
export function concrete(){
  return makeTex(256,256,(x,w,h)=>{
    const im=x.createImageData(w,h);
    for(let i=0;i<im.data.length;i+=4){
      const g=150+(nse(i*0.2,i)*20)|0;
      im.data[i]=g;im.data[i+1]=g-4;im.data[i+2]=g-10;im.data[i+3]=255;
    }
    x.putImageData(im,0,0);
  });
}
export function plaster(){
  return makeTex(128,128,(x,w,h)=>{
    x.fillStyle="#d8c4a8"; x.fillRect(0,0,w,h);
    for(let i=0;i<80;i++){x.fillStyle=`rgba(90,70,50,${Math.random()*0.08})`;x.fillRect(Math.random()*w,Math.random()*h,8,3);}
  });
}
export function wood(){
  return makeTex(128,128,(x,w,h)=>{
    for(let y=0;y<h;y++){
      const v=90+Math.sin(y*0.3)*20+(nse(y,1)*15);
      x.fillStyle=`rgb(${v+40},${v},${v-20})`; x.fillRect(0,y,w,1);
    }
  });
}
export function metal(){
  return makeTex(64,64,(x,w,h)=>{
    const g=x.createLinearGradient(0,0,w,h);
    g.addColorStop(0,"#2a2e32"); g.addColorStop(.5,"#6a7278"); g.addColorStop(1,"#1c2024");
    x.fillStyle=g; x.fillRect(0,0,w,h);
  });
}
export function skin(){
  return makeTex(64,64,(x,w,h)=>{
    x.fillStyle="#d4a07a"; x.fillRect(0,0,w,h);
    x.fillStyle="rgba(180,80,70,.15)"; x.beginPath(); x.arc(32,40,18,0,6.3); x.fill();
  });
}
export function chador(){
  return makeTex(64,64,(x,w,h)=>{
    x.fillStyle="#1a1a1c"; x.fillRect(0,0,w,h);
    x.fillStyle="#2a2a30"; x.fillRect(0,0,w,8);
  });
}
export function flagIR(){
  return makeTex(256,128,(x,w,h)=>{
    x.fillStyle="#239f40"; x.fillRect(0,0,w,h/3);
    x.fillStyle="#fff"; x.fillRect(0,h/3,w,h/3);
    x.fillStyle="#da0000"; x.fillRect(0,2*h/3,w,h/3);
    x.fillStyle="#da0000"; x.beginPath(); x.arc(w/2,h/2,16,0,6.3); x.strokeStyle="#da0000"; x.lineWidth=3; x.stroke();
  });
}
export function glass(){
  return makeTex(32,32,(x,w,h)=>{
    x.fillStyle="#6aa8c8"; x.fillRect(0,0,w,h);
    x.fillStyle="rgba(255,255,255,.35)"; x.fillRect(0,0,w/2,h/2);
  });
}
export function foliage(){
  return makeTex(64,64,(x,w,h)=>{
    x.fillStyle="#1e5a28"; x.fillRect(0,0,w,h);
    for(let i=0;i<40;i++){x.fillStyle=`rgb(${20+Math.random()*40},${90+Math.random()*80},30)`;
      x.beginPath(); x.arc(Math.random()*w,Math.random()*h,8,0,6.3); x.fill();}
  });
}
