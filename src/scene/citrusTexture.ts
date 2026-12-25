import * as T from 'three';
import {rng} from './rng';

const size=512;
function canvas(){
  const c=document.createElement('canvas');c.width=c.height=size;
  return c.getContext('2d')!;
}
function map(ctx:CanvasRenderingContext2D,color=true){
  const texture=new T.CanvasTexture(ctx.canvas);
  texture.wrapS=T.RepeatWrapping;
  if(color)texture.colorSpace=T.SRGBColorSpace;
  else {texture.wrapT=T.RepeatWrapping;texture.repeat.set(2,2)}
  return texture;
}
function cutMap(golden:boolean){
  const ctx=canvas(),random=rng(87);
  ctx.translate(256,256);
  ctx.fillStyle=golden?'#eba310':'#e95c00';ctx.fillRect(-256,-256,512,512);
  ctx.fillStyle='#fff1c9';ctx.beginPath();ctx.arc(0,0,236,0,Math.PI*2);ctx.fill();
  const juice=ctx.createRadialGradient(0,0,12,0,0,223);
  juice.addColorStop(0,'#ffdc85');juice.addColorStop(.7,golden?'#ffbd19':'#ff8e0c');juice.addColorStop(1,golden?'#facb49':'#ffb13a');
  for(let i=0;i<6;i++){
    ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(20,0);ctx.arc(0,0,220,-.503,.503);ctx.closePath();
    ctx.fillStyle=juice;ctx.fill();ctx.save();ctx.clip();
    for(let j=0;j<380;j++){
      const angle=random()-.5,r=Math.sqrt(random())*220;
      ctx.fillStyle=random()<.65?'#fff8ba55':'#bb460020';ctx.beginPath();
      ctx.ellipse(r*Math.cos(angle),r*Math.sin(angle),3+random()*12,1+random()*2,angle,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  return map(ctx);
}
function generate(){
  const random=rng(173),height=new Float32Array(size*size);
  const index=(x:number,y:number)=>(y&511)*size+(x&511);
  for(let i=0;i<height.length;i++)height[i]=.07*(random()-.5);
  for(let i=0;i<4300;i++){
    const x=random()*size,y=random()*size,r=1.4+random()*3.6;
    for(let b=Math.floor(y-r);b<=y+r;b++)for(let a=Math.floor(x-r);a<=x+r;a++){
      const d=((a-x)**2+(b-y)**2)/(r*r);
      if(d<1)height[index(a,b)]+=.72*(4*d-1)*(1-d)**3;
    }
  }
  const layers=[canvas(),canvas(),canvas(),canvas()];
  const pixels=layers.map(c=>c.createImageData(size,size));
  const [normal,rough,orange,gold]=pixels.map(p=>p.data);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=index(x,y),k=i*4,h=height[i];
    const dx=height[index(x-1,y)]-height[index(x+1,y)],dy=height[index(x,y+1)]-height[index(x,y-1)];
    const scale=127/Math.sqrt(1+dx*dx+dy*dy);
    normal[k]=128+dx*scale;normal[k+1]=128+dy*scale;normal[k+2]=128+scale;
    rough[k+1]=Math.min(140,Math.max(46,62-h*150));
    const u=x*Math.PI*2/size,v=y/size,m=4*Math.sin(u*7+v*21)+3*Math.sin(u*19-v*42)+12*h;
    const sun=(1-v)**3,green=Math.max(0,1-v*13);
    orange[k]=237+m+sun*23-green*98;orange[k+1]=91+m+sun*54;orange[k+2]=sun*26;
    gold[k]=241+m+sun*16;gold[k+1]=162+m*2+sun*52;gold[k+2]=20+m+sun*58;
    normal[k+3]=rough[k+3]=orange[k+3]=gold[k+3]=255;
  }
  layers.forEach((c,i)=>c.putImageData(pixels[i],0,0));
  const skin={normalMap:map(layers[0],false),normalScale:new T.Vector2(.68,.68),roughnessMap:map(layers[1],false),roughness:1,clearcoat:.48,clearcoatRoughness:.28};
  const cut=(golden:boolean)=>new T.MeshPhysicalMaterial({map:cutMap(golden),roughness:.32,clearcoat:.35,side:T.DoubleSide,emissive:0x532100,emissiveIntensity:.3});
  return {
    orangePeel:new T.MeshPhysicalMaterial({...skin,map:map(layers[2]),emissive:0x611b00,emissiveIntensity:.26}),
    goldPeel:new T.MeshPhysicalMaterial({...skin,map:map(layers[3]),metalness:.64,emissive:0xff9b00,emissiveIntensity:.65}),
    orangeCut:cut(false),goldCut:cut(true)
  };
}
let materials:ReturnType<typeof generate>|undefined;
export function createCitrusMaterials(){return materials??=generate()}
