import * as T from 'three';
import {sfx} from '../audio';
import {kumquat,uniforms} from './tree';
import {buildCourtyard} from './courtyard';
import {studio} from './env';
import {AmbientFestive,Fireworks,Crackers} from './fx';
import {createCitrusMaterials} from './citrusTexture';
import {calyx,lootbox} from './lootbox';
import {smooth} from './rng';

export function stage(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  uniforms.uNight.value=1;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1,.1,150);
  const yard=buildCourtyard(), tree=kumquat(), hero=lootbox(), fireworks=new Fireworks(), paper=new Crackers();
  const ambient=new AmbientFestive();
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  scene.add(ambient.group);
  tree.setLights(120,'warm');yard.setCouplet('迎春接福财源广','大吉大利好运来','恭喜发财');
  const sun=new T.DirectionalLight(0xffcfa0,.85);sun.position.set(7,13,9);
  sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:10,bottom:-2,near:1,far:32});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0005;sun.shadow.normalBias=.03;
  const fill=new T.DirectionalLight(0x6b88c4,.38);fill.position.set(-8,6,-5);
  const lantern=new T.PointLight(0xff8b3d,2.2,18,1.3);
  lantern.position.set(0,5.8,6.2);
  scene.add(yard.group,tree.group,hero.group,sun,fill,lantern,fireworks.points,paper.group,new T.HemisphereLight(0x4b4275,0x3b1712,.48));
  studio(renderer,scene,true);scene.environmentIntensity=.42;scene.background=new T.Color(0x100818);
  let nextFirework=.6;
  fireworks.onBurst=(color,x,power)=>{
    if(reducedMotion.matches)return;
    yard.flash.color.copy(color);
    yard.flash.position.x=x*.5;
    yard.flash.intensity=18*power;
    sfx.playFirework(power);
  };
  const hues=['#ff4940','#ffd35c','#ff77ae','#ffe8a1'];
  function updateSky(dt:number){
    yard.flash.intensity*=Math.exp(-3.5*dt);
    if(document.hidden||reducedMotion.matches)return;
    nextFirework-=dt;
    if(nextFirework>0)return;
    nextFirework=1.8+Math.random()*2;
    const x=(Math.random()-.5)*10.5,y=14.2+Math.random()*3.4;
    const hue=hues[Math.floor(Math.random()*hues.length)];
    fireworks.peony(x,y,-22,hue);
    if(Math.random()<.3)fireworks.peony(x+(x>0?-2.4:2.4),13.6+Math.random()*3,-22,'#ffcd65');
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(w,h,false);
    camera.aspect=w/h; camera.position.set(0,4.4,Math.max(15.5,9.9/camera.aspect));camera.lookAt(0,4.4,0);camera.updateProjectionMatrix();
    fireworks.setPixelRatio(canvas.height);paper.setPixelRatio(canvas.height);
  }
  addEventListener('resize',resize);resize();
  type Phase='idle'|'dropping'|'picking'|'zooming'|'inspecting'|'bursting';
  let phase:Phase='idle',time=0,previous=0,start=0,count=0;
  let shakeImpulse=0;
  function shakePulse(intensity=1){
    if(phase!=='idle')return;
    shakeImpulse=Math.min(2.4,shakeImpulse+intensity);
    paper.confetti(new T.Vector3((Math.random()-.5)*4,5.6,1.6),8,.55);
  }
  let onLanding:(count:number)=>void, onInspect:()=>void;
  const {orangePeel,goldPeel}=createCitrusMaterials();
  const fruitGeo=new T.SphereGeometry(1,40,28).scale(.92,1.18,.92);
  const top=calyx(),hitGeo=new T.SphereGeometry(.66,16,12);
  const ringGeo=new T.RingGeometry(.47,.495,48).rotateX(-Math.PI/2);
  const ringMat=new T.MeshBasicMaterial({color:0xffdb76,transparent:true,depthWrite:false,side:T.DoubleSide});
  const glow=document.createElement('canvas');glow.width=glow.height=64;
  const ctx=glow.getContext('2d')!,light=ctx.createRadialGradient(32,32,0,32,32,32);
  light.addColorStop(0,'#ffdb46');light.addColorStop(1,'#ff9f0000');ctx.fillStyle=light;ctx.fillRect(0,0,64,64);
  const haloMat=new T.SpriteMaterial({map:new T.CanvasTexture(glow),depthWrite:false,blending:T.AdditiveBlending});
  const drops=Array.from({length:5},()=>{
    const fruit=new T.Mesh(fruitGeo,orangePeel),hit=new T.Mesh(hitGeo,ringMat),ring=new T.Mesh(ringGeo,ringMat);
    const halo=new T.Sprite(haloMat);halo.scale.setScalar(4.5);fruit.add(top.clone(),halo);fruit.castShadow=true;
    fruit.visible=hit.visible=ring.visible=false;scene.add(fruit,hit,ring);
    return {fruit,hit,ring,halo,landed:false,from:new T.Vector3(),target:new T.Vector3()};
  });
  const ray=new T.Raycaster(),pointer=new T.Vector2(),origin=new T.Vector3(),end=new T.Vector3();
  let down:PointerEvent|undefined;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    down=e;canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(phase==='idle'&&down?.pointerId===e.pointerId){tree.group.rotation.y+=(e.clientX-down.clientX)*.008;down=e}
  };
  canvas.onlostpointercapture=()=>down=undefined;
  canvas.onpointerup=e=>{
    if(phase!=='picking'||down?.pointerId!==e.pointerId||Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>=12)return;
    const rect=canvas.getBoundingClientRect();
    pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
    ray.setFromCamera(pointer,camera);
    const hit=ray.intersectObjects(drops.slice(0,count).map(d=>d.hit),false)[0];
    if(!hit)return;
    sfx.playPick();
    phase='zooming';start=time;canvas.style.cursor='';
    for(const d of drops.slice(0,count)){
      d.ring.visible=false;
      if(d.hit===hit.object){origin.copy(d.target);d.fruit.visible=false}
      else paper.confetti(d.target,10,.45);
    }
    hero.group.visible=true;
  };
  function triggerShakeDrop(wantGolden:boolean,amount:number,landed:typeof onLanding,inspect:typeof onInspect){
    if(phase!=='idle')return;
    count=T.MathUtils.clamp(Math.round(amount),1,5);onLanding=landed;onInspect=inspect;
    phase='dropping';start=time;down=undefined;
    sfx.playShake(1.4);
    hero.setGolden(wantGolden);hero.resetRotation();hero.setOpenProgress(0);
    const picks=tree.pickDropFruits(wantGolden,count).sort((a,b)=>a.pos.x-b.pos.x);
    picks.forEach(({pos,index,isGolden},i)=>{
      tree.hideFruit(isGolden,index);paper.confetti(pos,12,.7);
      const d=drops[i],x=(i-(count-1)/2)*1.2;
      d.landed=false;d.from.copy(pos);d.target.set(x,.035,4.6-.13*x*x);
      d.hit.position.copy(d.target);d.hit.updateMatrixWorld();
      d.ring.position.set(x,-.396,d.target.z);
      d.fruit.material=wantGolden?goldPeel:orangePeel;d.halo.visible=wantGolden;
      d.fruit.visible=true;d.fruit.position.copy(pos);d.fruit.scale.setScalar(.22);
    });
  }
  renderer.setAnimationLoop(ms=>{
    const dt=Math.min(.05,(ms-previous)/1000);previous=ms;time+=dt;uniforms.uTime.value=time;tree.update(time);
    const t=time-start,force=phase==='dropping'?Math.exp(-5*t):0;
    shakeImpulse*=Math.exp(-5*dt);
    uniforms.uWind.value=1+Math.max(force*8,shakeImpulse*9);
    tree.group.rotation.z=force*.14*Math.sin(t*31)+shakeImpulse*.065*Math.sin(time*27);
    tree.group.rotation.x=force*.05*Math.sin(t*18)+shakeImpulse*.03*Math.sin(time*19);
    const fly=phase==='zooming'?smooth(0,.48,t):0;
    const focus=phase==='dropping'?smooth(.1,.94,t):phase==='picking'?1:phase==='zooming'?1-fly:0;
    const far=Math.max(15.5,9.9/camera.aspect),near=4.6+Math.max(6.5,9.25/camera.aspect);
    camera.position.set(0,4.4-.9*focus,T.MathUtils.lerp(far,near,focus));
    camera.lookAt(0,T.MathUtils.lerp(4.4,.62,focus),4.6*focus);
    if(phase==='dropping'){
      for(let i=0;i<count;i++){
        const d=drops[i],age=Math.max(0,t-.035*i),fall=Math.min(1,age/.55),bounce=Math.min(1,(age-.55)/.3);
        d.fruit.position.lerpVectors(d.from,d.target,fall);
        d.fruit.position.y=T.MathUtils.lerp(d.from.y,d.target.y,fall*fall);
        if(bounce>0)d.fruit.position.y+=Math.abs(Math.sin(bounce*2*Math.PI))*.55*(1-bounce);
        d.fruit.rotation.z=Math.sin(fall*Math.PI)*(i%2?1:-1)*.85;
        d.fruit.scale.setScalar(.22+.16*fall);d.ring.visible=age>=.55;
        if(d.ring.visible&&!d.landed){d.landed=true;sfx.playLand()}
      }
      if(t>=.85+.035*(count-1)){phase='picking';canvas.style.cursor='pointer';onLanding(count)}
    }
    if(phase==='picking')ringMat.opacity=.72+.24*Math.sin(time*4);
    if(phase==='zooming'){
      const scale=.38*(1-smooth(0,.28,t));
      for(const d of drops)if(d.fruit.visible){d.fruit.scale.setScalar(scale);if(!scale)d.fruit.visible=false}
      if(t>=.48){phase='inspecting';onInspect()}
    }
    if(hero.group.visible){
      const zoom=phase==='zooming'?fly:1;
      end.set(0,4.4+.055*Math.sin(time*3),far-7);
      hero.group.position.lerpVectors(origin,end,zoom);hero.group.position.y+=.6*Math.sin(zoom*Math.PI);
      const size=Math.min(1.1,1.38*camera.aspect);
      hero.group.scale.setScalar(T.MathUtils.lerp(.38,size,zoom)*(phase==='bursting'?1+t*5:1));
      hero.animate(dt,time,phase!=='zooming');
      if(phase==='bursting'&&t>.25)hero.group.visible=false;
    }
    ambient.group.visible=!reducedMotion.matches;
    if(ambient.group.visible)ambient.update(dt);
    updateSky(dt);fireworks.update(dt);paper.update(dt);renderer.render(scene,camera);
  });
  return {shakePulse,setFruits:tree.setFruits,triggerShakeDrop,setLootboxProgress:hero.setOpenProgress,rotateLootbox:hero.rotateBy,
    burstLootboxOpen(){
      phase='bursting';start=time;hero.setOpenProgress(1);paper.confetti(new T.Vector3(0,5,4),160,1.5);
      for(const x of [-3,3])fireworks.peony(x,8,1);
    },
    closeLootbox(){
      phase='idle';canvas.style.cursor='';down=undefined;
      for(const d of drops)d.fruit.visible=d.ring.visible=false;
      tree.restoreHidden();hero.group.visible=false;paper.sweep();
    }
  };
}
