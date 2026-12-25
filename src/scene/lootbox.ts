import * as T from 'three';

import {createCitrusMaterials} from './citrusTexture';

export function calyx(){
  const top=new T.Group();top.position.y=1.16;
  const green=new T.MeshPhysicalMaterial({color:0x427d23,clearcoat:.4,roughness:.42});
  const leafShape=new T.SphereGeometry(1,16,8);
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4,tip=new T.Mesh(leafShape,green);
    tip.scale.set(.18,.035,.074);tip.position.set(.112*Math.cos(a),-.013,.112*Math.sin(a));
    tip.rotation.set(0,-a,-.19,'YXZ');top.add(tip);
  }
  const stem=new T.Mesh(new T.CylinderGeometry(.035,.06,.22,10),new T.MeshStandardMaterial({color:0x644022}));
  stem.position.y=.09;stem.rotation.z=.16;
  const leaf=new T.Mesh(leafShape,green);leaf.scale.set(.36,.045,.15);leaf.position.set(.29,.18,.01);leaf.rotation.set(.42,0,.22);
  top.add(stem,leaf);return top;
}
export function lootbox(){
  const group=new T.Group(), treasure=new T.Group(), sparks=new T.Group();
  const pivot=new T.Group(),identity=new T.Quaternion();group.add(pivot);
  const {orangePeel,goldPeel,orangeCut,goldCut}=createCitrusMaterials();
  let golden=false,progress=0,velX=0,velY=0,lastMove=0;
  function resetRotation(){pivot.rotation.set(0,0,0,'YXZ');velX=velY=0}
  function rotateBy(dx:number,dy:number){
    if(progress>0)return;
    pivot.rotation.y+=dx*.014;
    pivot.rotation.x=T.MathUtils.clamp(pivot.rotation.x+dy*.014,-1.25,1.25);
    velX=T.MathUtils.clamp(dy*.32,-4,4);velY=T.MathUtils.clamp(dx*.32,-6,6);lastMove=performance.now();
  }
  function setGolden(on:boolean){
    golden=on;
    for(const {shell,cut} of halves){shell.material=on?goldPeel:orangePeel;cut.material=on?goldCut:orangeCut}
    aura.scale.setScalar(on?5.5:4.4);
  }
  const gold=new T.MeshStandardMaterial({color:0xffc655,metalness:.65,roughness:.32,emissive:0x7d3000});
  const halves=[-1,1].map(side=>{
    const half=new T.Group();pivot.add(half);
    const geo=new T.SphereGeometry(1,64,48,side===1?Math.PI/2:-Math.PI/2,Math.PI);
    const uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5+side*.25);
    const shell=new T.Mesh(geo.scale(.92,1.18,.92),orangePeel);
    const cut=new T.Mesh(new T.CircleGeometry(.998,64).scale(.92,1.18,1),orangeCut);cut.rotation.y=Math.PI/2;
    if(side===1)half.add(calyx());
    half.add(shell,cut);return {half,shell,cut};
  });
  const roll=new T.Mesh(new T.CylinderGeometry(.14,.14,1,32),new T.MeshStandardMaterial({color:0xb01919}));
  treasure.add(roll);
  for(const y of [-.5,0,.5]){const cap=new T.Mesh(new T.CylinderGeometry(.165,.165,.09,24),gold);cap.position.y=y;treasure.add(cap)}
  const core=new T.PointLight(0xffbc30,0,4);core.position.z=.38;treasure.add(core);
  const glow=document.createElement('canvas');glow.width=glow.height=128;
  const c=glow.getContext('2d')!,gradient=c.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'#fff9cd');gradient.addColorStop(.42,'#ffb52daa');gradient.addColorStop(1,'#ff910000');c.fillStyle=gradient;c.fillRect(0,0,128,128);
  const aura=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glow),blending:T.AdditiveBlending,depthWrite:false}));aura.position.z=-.4;aura.scale.setScalar(4.4);
  const gem=new T.OctahedronGeometry(.025);
  for(let i=0;i<38;i++){
    const dot=new T.Mesh(gem,gold),r=1.13+Math.random()*.55;dot.position.set(Math.cos(i*2.4)*r,Math.sin(i*2.4)*r,Math.sin(i));dot.scale.y=2;sparks.add(dot);
  }
  group.add(treasure,aura,sparks);group.visible=false;
  function setOpenProgress(p:number){
    progress=p;
    if(p>0)velX=velY=0;
    halves.forEach(({half},i)=>{const sign=i?1:-1;half.position.x=sign*1.35*p;half.rotation.z=-sign*p*.48;half.rotation.y=sign*p*1.18});
    core.intensity=p*(golden?6:4);treasure.scale.setScalar(.5+p*.6);aura.material.opacity=golden?.82+p*.18:.5+p*.5;
  }
  return {group,setGolden,setOpenProgress,rotateBy,resetRotation,animate(dt:number,t:number,ready:boolean){
    if(progress>0)pivot.quaternion.slerp(identity,1-Math.exp(-20*dt));
    else if(performance.now()-lastMove>45){
      pivot.rotation.x=T.MathUtils.clamp(pivot.rotation.x+velX*dt,-1.25,1.25);
      pivot.rotation.y+=velY*dt;
      velX*=Math.exp(-6*dt);velY*=Math.exp(-6*dt);
    }
    sparks.visible=ready;aura.visible=ready||golden;sparks.rotation.z=t*.85;
    group.rotation.z=.035*Math.cos(t*2)*(1-progress);
  }};
}
