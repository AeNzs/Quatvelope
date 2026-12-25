import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GOLDEN, lerp, rng } from './rng';

export type LightTint = 'warm' | 'red' | 'festive';

export const uniforms = { uTime: { value: 0 }, uGrow: { value: 1 }, uWind: { value: 1 }, uNight: { value: 0 } };

const TAU = Math.PI * 2;

/** Adds growth and wind to an instanced material (and to its shadow twin). */
function sway(m: THREE.Material, amount: number, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aSeed; uniform float uTime, uGrow, uWind;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float grown = smoothstep(0., .16, uGrow * 1.18 - aSeed.x);
        transformed *= grown * (1. + .25 * sin(grown * 3.14159));
        { float g = sin(uTime * 1.1 + aSeed.y * 6.28 + aSeed.x * 5.) + .5 * sin(uTime * 2.7 + aSeed.y * 17.);
          float a = g * ${amount.toFixed(3)} * uWind; float c = cos(a), n = sin(a);
          transformed.xz = mat2(c, -n, n, c) * transformed.xz; transformed.y += a * transformed.x * .6; }`);
    extra?.(s);
  };
  m.customProgramCacheKey = () => `sway${amount}${extra ? extra.toString().length : 0}`;
  return m;
}

interface Placed { m: THREE.Matrix4; c?: THREE.Color; t: number }
function instances(geo: THREE.BufferGeometry, mat: THREE.Material, list: Placed[], swayAmount: number, shadows = true) {
  const g = geo.clone();
  const mesh = new THREE.InstancedMesh(g, mat, list.length);
  const seeds = new Float32Array(list.length * 2);
  const r = rng(list.length);
  list.forEach((p, i) => {
    mesh.setMatrixAt(i, p.m);
    if (p.c) mesh.setColorAt(i, p.c);
    seeds[i * 2] = p.t; seeds[i * 2 + 1] = r();
  });
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 2));
  mesh.frustumCulled = false;
  if (shadows) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = sway(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), swayAmount) as THREE.MeshDepthMaterial;
  }
  return mesh;
}

/** A folded, slightly drooping leaf, unit length along +Z. */
function leafGeometry(width = 0.46, droop = 0.22, fold = 0.2, seg = 5) {
  const pos: number[] = [], idx: number[] = [], nor: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, w = width * 0.5 * Math.sin(Math.PI * Math.pow(t, 0.86)) ** 0.62 + (i === 0 ? 0.02 : 0), y = -droop * t * t;
    for (const s of [-1, 0, 1]) {
      pos.push(s * w, y + (s ? fold * w : 0), t);
      nor.push(-s * 0.35, 1, droop * t);
    }
  }
  for (let i = 0; i < seg; i++) for (const k of [0, 1]) { const a = i * 3 + k; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3).clone());
  g.setIndex(idx);
  g.normalizeNormals();
  return g;
}

/** Tapered tube through points. */
function limb(points: THREE.Vector3[], radii: number[], sides = 7) {
  const curve = new THREE.CatmullRomCurve3(points);
  const n = Math.max(3, points.length * 3), frames = curve.computeFrenetFrames(n);
  const pos: number[] = [], idx: number[] = [], uv: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, c = curve.getPoint(u), f = u * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(f)), r = lerp(radii[k], radii[k + 1], f - k);
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * TAU, knob = 1 + 0.12 * Math.sin(a * 3 + i * 1.7) * Math.sin(i * 0.9);
      const v = frames.normals[i].clone().multiplyScalar(Math.cos(a) * r * knob).addScaledVector(frames.binormals[i], Math.sin(a) * r * knob).add(c);
      pos.push(v.x, v.y, v.z);
      uv.push(s / sides, u);
      if (i < n && s < sides) { const q = i * (sides + 1) + s; idx.push(q, q + sides + 1, q + 1, q + 1, q + sides + 1, q + sides + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function goldBarkBump() {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
  const ctx=canvas.getContext('2d')!,random=rng(43);
  ctx.fillStyle='#888';ctx.fillRect(0,0,128,256);
  for(let i=0;i<96;i++) {
    const x=random()*128,phase=random()*TAU;
    ctx.strokeStyle=random()<.5?'#3338':'#eee8';ctx.lineWidth=.4+random()*1.8;
    ctx.beginPath();
    for(let y=0;y<=256;y+=4)ctx.lineTo(x+2*Math.sin(y*.044+phase)+Math.sin(y*.13+phase),y);
    ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.wrapS=THREE.RepeatWrapping;
  return texture;
}

function cloudRelief(body: THREE.BufferGeometry) {
  const surface = new THREE.Mesh(body);
  const ray = new THREE.Raycaster();
  const curls: THREE.BufferGeometry[] = [];
  function stroke(points: number[][]) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x,y]) => new THREE.Vector3(x, y + .78, 0)));
    // Project the curls onto the curved belly so the raised strokes remain attached at the ends.
    const path = curve.getSpacedPoints(96).map(p => {
      ray.set(new THREE.Vector3(p.x,p.y,2), new THREE.Vector3(0,0,-1));
      const hit = ray.intersectObject(surface,false)[0];
      p.z = (hit?.point.z ?? 1.34) + .018;
      return p;
    });
    curls.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),96,.049,10,false));
    for(const p of [path[0],path[path.length-1]]){
      curls.push(new THREE.SphereGeometry(.049,10,8).translate(p.x,p.y,p.z));
    }
  }
  stroke([[-.48,.05],[-.37,.31],[-.16,.46],[.12,.47],[.33,.34],[.36,.14],[.23,.01],[.04,.02],[-.03,.15],[.07,.23],[.16,.18]]);
  stroke([[-.62,-.04],[-.72,.04],[-.83,-.04],[-.8,-.16],[-.6,-.18],[-.47,-.05],[-.53,.13],[-.74,.2],[-.95,.12],[-1.02,-.06],[-.92,-.26],[-.66,-.35],[-.28,-.28],[.13,-.33],[.49,-.36],[.85,-.24],[1.04,-.04],[1,.15],[.8,.24],[.58,.18],[.51,.03],[.62,-.09],[.78,-.06],[.77,.05]]);
  stroke([[-.46,-.04],[-.26,-.09],[.01,-.19],[.32,-.17],[.53,-.04]]);
  return new THREE.Mesh(mergeGeometries(curls),new THREE.MeshPhysicalMaterial({
    color:0xffe26a,metalness:.82,roughness:.2,emissive:0x8a4b00,emissiveIntensity:.34
  }));
}

function yuanbaoPot() {
  const group = new THREE.Group();
  const goldBody = new THREE.MeshPhysicalMaterial({
    color:0xffd24c,metalness:.84,roughness:.24,clearcoat:.6,clearcoatRoughness:.22,
    emissive:0x6b3500,emissiveIntensity:.24
  });
  const profile = new THREE.SplineCurve([
    [.01,0],[1.05,.03],[1.32,.22],[1.54,.75],[1.68,1.38],[1.62,1.62],
    [1.46,1.64],[1.34,1.46],[1.28,1.15],[.88,1.24],[.01,1.26]
  ].map(([radius,y])=>new THREE.Vector2(radius,y)));
  function shapeBoat(geometry:THREE.BufferGeometry){
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)*1.48, y=p.getY(i), u=Math.max(0,y/1.64);
      const wing=Math.min(1,(x/2.25)**2);
      const lift=u**1.5*wing*.72-u*u*(1-wing)*.14;
      p.setXYZ(i,x,y*1.05+lift,p.getZ(i)*.88);
    }
    geometry.computeVertexNormals();
    return geometry;
  }
  const bowl=shapeBoat(new THREE.LatheGeometry(profile.getPoints(80),72));
  const body = new THREE.Mesh(bowl,goldBody);
  const front=cloudRelief(bowl),back=front.clone();back.rotation.y=Math.PI;
  const trim=front.material;
  const rim=new THREE.Mesh(shapeBoat(new THREE.TorusGeometry(1.55,.046,12,96)
    .rotateX(Math.PI/2).translate(0,1.665,0)),trim);
  const stand=new THREE.Mesh(new THREE.CylinderGeometry(1.09,1.18,.38,72),
    new THREE.MeshPhysicalMaterial({color:0x4a0f0e,roughness:.34,clearcoat:.65}));
  stand.scale.set(1.42,1,.86);stand.position.y=-.19;
  const bands=[-.065,-.32].map(y=>{
    const band=new THREE.Mesh(new THREE.TorusGeometry(1.09-.09*y/.38,.028,10,72).rotateX(Math.PI/2),trim);
    band.scale.copy(stand.scale);band.position.y=y;return band;
  });
  const soil=new THREE.Mesh(new THREE.SphereGeometry(1,48,16,0,TAU,0,Math.PI/2),
    new THREE.MeshStandardMaterial({color:0x24150c,roughness:1}));
  soil.scale.set(1.45,.35,.86);soil.position.y=1.38;
  const coins=new THREE.InstancedMesh(new THREE.CylinderGeometry(.285,.285,.095,32),trim,16);
  const nuggets=new THREE.InstancedMesh(new THREE.SphereGeometry(1,18,10),goldBody,8);
  const random=rng(88),piece=new THREE.Object3D();
  for(let i=0;i<24;i++){
    const tier=Math.floor(i/12)+(i>=20?1:0);
    const angle=TAU*(i-[0,12,20][tier])/[12,8,4][tier]+tier*.39;
    const radius=[.76,.48,.25][tier];
    const nugget=i%3===0;
    piece.position.set(1.45*radius*Math.sin(angle),1.62+tier*.16+random()*.045,.86*radius*Math.cos(angle));
    piece.rotation.set((random()-.5)*.65,angle,(random()-.5)*.6);
    if(nugget)piece.scale.set(.32,.19,.25);else piece.scale.setScalar(1);
    piece.updateMatrix();
    if(nugget)nuggets.setMatrixAt(i/3,piece.matrix);
    else coins.setMatrixAt(Math.floor(i/3)*2+(i%3)-1,piece.matrix);
  }
  for(const mesh of [body,rim,front,back,stand,...bands,soil,coins,nuggets]){
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  return group;
}

const Z = new THREE.Vector3(0, 0, 1);
/** Orients +Z along `dir`, spun by `roll`. */
function pose(pos: THREE.Vector3, dir: THREE.Vector3, roll: number, s: number | THREE.Vector3) {
  const q = new THREE.Quaternion().setFromUnitVectors(Z, dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
  return new THREE.Matrix4().compose(pos, q, typeof s === 'number' ? new THREE.Vector3(s, s, s) : s);
}

function lightString(place: (i: number, n: number, r: () => number) => { p: THREE.Vector3; t: number }) {
  const MAX = 1888;
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 aSeed; uniform float uTime, uGrow, uNight; varying float vGlow;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float on = smoothstep(0., .1, uGrow * 1.15 - aSeed.x - .05);
        vGlow = (.62 + .38 * sin(uTime * (1.2 + aSeed.y * 1.7) + aSeed.y * 40.)) * on;
        transformed *= on * mix(.8, 1.1, uNight);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform float uNight; varying float vGlow;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= vGlow * mix(1.25, 3.4, uNight);\n#include <opaque_fragment>');
  };
  const g = new THREE.IcosahedronGeometry(1, 1);
  const seeds = new Float32Array(MAX * 2);
  const mesh = new THREE.InstancedMesh(g, mat, MAX);
  mesh.setColorAt(0, new THREE.Color());
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 2));
  mesh.frustumCulled = false;
  const tints: Record<LightTint, string[]> = { warm: ['#ffc46b', '#ffb552', '#ffd58c'], red: ['#ff4a32', '#ff6a3c', '#ffb552'], festive: ['#ffb552', '#ff4a32', '#ffd23f', '#53e08a', '#ff7bb0'] };
  const set = (n: number, tint: LightTint) => {
    const r = rng(88), m = new THREE.Matrix4(), c = new THREE.Color(), pal = tints[tint];
    mesh.count = Math.min(n, MAX);
    for (let i = 0; i < mesh.count; i++) {
      const { p, t } = place(i, mesh.count, r);
      mesh.setMatrixAt(i, m.makeScale(0.036, 0.036, 0.036).setPosition(p));
      mesh.setColorAt(i, c.set(pal[Math.floor(r() * pal.length)]));
      seeds[i * 2] = t; seeds[i * 2 + 1] = r();
    }
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = g.attributes.aSeed.needsUpdate = true;
  };
  return { mesh, set };
}

const V = THREE.Vector3;
function charmGlow(star:boolean){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d')!;
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,star?'#ffffff':'#fff2b8');
  gradient.addColorStop(.32,star?'#ffd966':'#ff5e1a');
  gradient.addColorStop(1,star?'#ffd96600':'#ff5e1a00');
  ctx.fillStyle=gradient;
  if(star){
    ctx.moveTo(64,0);
    ctx.quadraticCurveTo(68,60,128,64);ctx.quadraticCurveTo(68,68,64,128);
    ctx.quadraticCurveTo(60,68,0,64);ctx.quadraticCurveTo(60,60,64,0);ctx.fill();
  }else ctx.fillRect(0,0,128,128);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({map,blending:THREE.AdditiveBlending,depthWrite:false});
}

function hangCharms(group: THREE.Group, anchors: THREE.Vector3[]) {
  const halo=charmGlow(false),star=charmGlow(true);
  const lanternHalos:THREE.Sprite[]=[];
  const coinTwinkles:{sprite:THREE.Sprite;phase:number;speed:number}[]=[];
  const red = new THREE.MeshStandardMaterial({color:0xd4121b,emissive:0x3b0406,emissiveIntensity:.25,roughness:.46});
  const silk = new THREE.MeshStandardMaterial({color:0xff2226,emissive:0xff3b14,emissiveIntensity:1.35,roughness:.5});
  const gold = new THREE.MeshStandardMaterial({color:0xffd654,metalness:.85,roughness:.18,emissive:0x8a4800,emissiveIntensity:.45});
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  anchors.forEach((anchor,i)=>{
    const length=.42+.28*Math.sin(i*8)**2;
    const origin=anchor.clone().add(new V(0,-length-.23,0));
    const angle=Math.atan2(anchor.x,anchor.z);
    if(i%3===1){
      const sprite=new THREE.Sprite(halo.clone());
      sprite.position.copy(origin);sprite.scale.setScalar(1.15);
      group.add(sprite);lanternHalos.push(sprite);
    }else if(i%3===2){
      const sprite=new THREE.Sprite(star.clone());
      sprite.position.set(.105,.105,.045).applyAxisAngle(new V(0,1,0),angle).add(origin);
      group.add(sprite);coinTwinkles.push({sprite,phase:i*GOLDEN,speed:1.8+(i%7)*.21});
    }
    function part(g:THREE.BufferGeometry,m:THREE.Material,y:number,z=0){
      g.translate(0,y,z).rotateY(angle).translate(origin.x,origin.y,origin.z);
      if(!batches.has(m)) batches.set(m,[]);
      batches.get(m)!.push(g);
    }
    const rod=(r:number,h:number)=>new THREE.CylinderGeometry(r,r,h,12);
    part(rod(.014,length),i%3===2?red:gold,.23+length/2);
    part(new THREE.TorusGeometry(.05,.014,6,16),gold,.23);
    if(i%3===0){
      part(new THREE.BoxGeometry(.32,.43,.055),gold,0);
      part(new THREE.BoxGeometry(.286,.395,.062),red,0);
      part(new THREE.BoxGeometry(.135,.135,.07).rotateZ(Math.PI/4),gold,0);
      part(new THREE.BoxGeometry(.065,.065,.074).rotateZ(Math.PI/4),red,0);
    }else if(i%3===1){
      part(new THREE.SphereGeometry(.212,24,16).scale(1,.91,1),silk,0);
      for(const sign of [-1,1])part(rod(.105,.056),gold,sign*.183);
      for(let k=0;k<5;k++)part(new THREE.TorusGeometry(.213,.006,5,28).scale(1,.91,1).rotateY(k*Math.PI/5),gold,0);
    }else{
      const coin=new THREE.Shape();coin.absarc(0,0,.183,0,TAU,false);
      coin.holes.push(new THREE.Path().moveTo(-.054,-.054).lineTo(-.054,.054).lineTo(.054,.054).lineTo(.054,-.054).closePath());
      part(new THREE.ExtrudeGeometry(coin,{depth:.034,bevelThickness:.008,bevelSize:.008,bevelSegments:2}),gold,0,-.017);
      part(new THREE.TorusGeometry(.155,.009,6,32),gold,0,.024);
      part(new THREE.BoxGeometry(.095,.095,.06).rotateZ(Math.PI/4),red,.21);
    }
    part(new THREE.SphereGeometry(.048,10,8),gold,-.23);
    part(new THREE.CylinderGeometry(.03,.065,.235,10),red,-.38);
    part(rod(.046,.028),gold,-.297);
  });
  for(const [mat,geos] of batches){
    const mesh=new THREE.Mesh(mergeGeometries(geos.map(g=>g.index?g.toNonIndexed():g)),mat);
    mesh.castShadow=true;group.add(mesh);
  }
  return {lanternMat:silk,goldMat:gold,lanternHalos,coinTwinkles};
}

export function kumquat(){
  const group=new THREE.Group(), random=rng(2027);
  group.add(yuanbaoPot());
  const fork=new V(.05,3.95,0);
  const wood=[limb([new V(0,1.55,0),new V(-.085,2.76,.03),new V(.065,3.45,-.04),fork],[.25,.205,.185,.17],12)];
  const leaves:Placed[]=[],tips:THREE.Vector3[]=[],anchors:THREE.Vector3[]=[];
  const deep=new THREE.Color('#0f3d1a'),mid=new THREE.Color('#236e2a'),young=new THREE.Color('#58a632');
  function branch(from:THREE.Vector3,to:THREE.Vector3,width:number){
    const bend=from.clone().lerp(to,.5).add(new V((random()-.5)*.25,.08+random()*.2,(random()-.5)*.25));
    wood.push(limb([from,bend,to],[width,width*.68,width*.34]));
  }
  function tuft(base:THREE.Vector3,tip:THREE.Vector3){
    branch(base,tip,.033);tips.push(tip);
    for(let k=0;k<24;k++){
      const u=.18+.82*random(),a=k*GOLDEN+random()*.45;
      const p=base.clone().lerp(tip,u),dir=new V(Math.cos(a),random()*1.5-.43,Math.sin(a));
      const color=deep.clone().lerp(mid,.25+u*.75);
      if(random()<.22)color.lerp(young,.4+.6*random());
      leaves.push({m:pose(p,dir,(random()-.5)*1.7,.38+random()*.31),c:color,t:p.y/8});
    }
  }
  const radial=(a:number,r:number,y:number)=>new V(Math.sin(a)*r,y,Math.cos(a)*r);
  for(let i=0;i<6;i++){
    const angle=i*TAU/6+.1*(random()-.5);
    const shoulder=radial(angle,.84+random()*.3,4.8+random()*.55);
    branch(fork,shoulder,.14);
    for(let j=0;j<5;j++){
      const outer=j<3,a=angle+(outer?(j-1)*.35:(j-3.5)*.5);
      const radius=outer?2.32+random()*.32:.35+random()*1.25;
      const crown=outer?4.89+random()*.88:6.55-radius*.24+random()*.38;
      const end=radial(a,radius,crown);
      branch(shoulder,end,.073);
      if(outer)anchors.push(end);
      for(let k=0;k<6;k++){
        const tip=end.clone().add(radial(k*GOLDEN+a,.28+random()*.31,random()*.9-.19));
        tuft(end.clone().lerp(shoulder,random()*.36),tip);
      }
    }
  }
  const trunk=new THREE.Mesh(mergeGeometries(wood),new THREE.MeshPhysicalMaterial({
    color:0xffcf48,metalness:.86,roughness:.25,clearcoat:.55,clearcoatRoughness:.2,
    bumpMap:goldBarkBump(),bumpScale:.025,emissive:0x6b3400,emissiveIntensity:.25
  }));
  trunk.castShadow=trunk.receiveShadow=true;group.add(trunk);
  const green=sway(new THREE.MeshPhysicalMaterial({side:THREE.DoubleSide,emissive:0x0a260c,emissiveIntensity:.14,roughness:.34,clearcoat:.5,clearcoatRoughness:.25}),.1);
  group.add(instances(leafGeometry(),green,leaves,.1));
  const charms=hangCharms(group,anchors);
  const innerLight=new THREE.PointLight(0xff6e26,1.5,8.5,1.5);
  innerLight.position.set(0,4.4,.8);group.add(innerLight);
  const lights=lightString(i=>({p:tips[(i*37)%tips.length],t:.6}));
  group.add(lights.mesh);

  const gold=new THREE.MeshPhysicalMaterial({color:0xffd84d,metalness:.72,roughness:.2,emissive:0xff9d00,emissiveIntensity:1.05});
  const orange=new THREE.MeshPhysicalMaterial({color:0xff6a00,roughness:.24,clearcoat:.7,emissive:0x701e00,emissiveIntensity:.22});
  const cv=document.createElement('canvas');cv.width=cv.height=96;
  const ctx=cv.getContext('2d')!,light=ctx.createRadialGradient(48,48,0,48,48,48);
  light.addColorStop(0,'#fff6b5');light.addColorStop(.31,'#ffbd36bd');light.addColorStop(1,'#ff880000');
  ctx.fillStyle=light;ctx.fillRect(0,0,96,96);
  const glow=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),blending:THREE.AdditiveBlending,depthWrite:false});
  const halos:THREE.Sprite[]=[];
  const slots:THREE.Vector3[]=[];
  // Start with the visible side, then spread the next fruit away from occupied tips.
  const candidates=tips.map(t=>t.clone().add(new V(t.x*.055,-.24,t.z*.055)));
  const scores=candidates.map(p=>p.z);
  for(let i=0;i<120;i++){
    const next=candidates[scores.indexOf(Math.max(...scores))];slots.push(next);
    candidates.forEach((v,k)=>{scores[k]=Math.min(i===0?Infinity:scores[k],v.distanceToSquared(next))});
  }
  const body=new THREE.SphereGeometry(1,18,14),cap=new THREE.OctahedronGeometry(1),stem=new THREE.MeshStandardMaterial({color:0x356427});
  function batch(mat:THREE.Material){
    const fruit=new THREE.InstancedMesh(body,mat,120),calyx=new THREE.InstancedMesh(cap,stem,120);
    fruit.count=calyx.count=0;fruit.castShadow=true;fruit.frustumCulled=calyx.frustumCulled=false;
    group.add(fruit,calyx);return {fruit,calyx,positions:[] as THREE.Vector3[]};
  }
  const fixed=batch(gold),regular=batch(orange);
  function place(set:ReturnType<typeof batch>,i:number,visible:boolean){
    const p=set.positions[i],s=visible?.22:0;
    set.fruit.setMatrixAt(i,new THREE.Matrix4().makeScale(s,s*1.24,s).setPosition(p));
    set.calyx.setMatrixAt(i,new THREE.Matrix4().makeScale(.39*s,.18*s,.39*s).setPosition(p.x,p.y+1.21*s,p.z));
    set.fruit.instanceMatrix.needsUpdate=set.calyx.instanceMatrix.needsUpdate=true;
    if(set===fixed){
      if(!halos[i]){const halo=new THREE.Sprite(glow);halo.scale.setScalar(1.27);halos.push(halo);group.add(halo)}
      halos[i].position.copy(p);halos[i].visible=visible;
    }
  }
  const hiddenList:{set:ReturnType<typeof batch>;index:number}[]=[];
  function setFruits(unclaimedRng:number,unclaimedFixed:number){
    hiddenList.length=0;halos.forEach(h=>h.visible=false);
    fixed.positions=slots.slice(0,unclaimedFixed);
    regular.positions=slots.slice(fixed.positions.length,fixed.positions.length+unclaimedRng);
    for(const set of [fixed,regular]){
      set.fruit.count=set.calyx.count=set.positions.length;
      set.positions.forEach((_,i)=>place(set,i,true));
    }
  }
  function pickDropFruits(wantGolden:boolean,count:number){
    const positions=(wantGolden?fixed:regular).positions;
    const choices=positions.map((p,index)=>({pos:group.localToWorld(p.clone()),index,isGolden:wantGolden}));
    const spare=tips.slice();
    return Array.from({length:count},()=>{
      if(choices.length){
        const front=choices.filter(c=>c.pos.z>0);
        const pool=front.length?front:choices;
        const choice=pool[Math.floor(Math.random()*pool.length)];
        choices.splice(choices.indexOf(choice),1);return choice;
      }
      const [tip]=spare.splice(Math.floor(Math.random()*spare.length),1);
      return {pos:group.localToWorld(tip.clone()),index:-1,isGolden:wantGolden};
    });
  }
  return {group,setLights:lights.set,setFruits,pickDropFruits,
    hideFruit(isGolden:boolean,index:number){
      if(index<0)return;
      const set=isGolden?fixed:regular;hiddenList.push({set,index});place(set,index,false);
    },
    restoreHidden(){for(const {set,index} of hiddenList)place(set,index,true);hiddenList.length=0},
    update(time:number){
      const pulse=Math.sin(time*2.4);
      gold.emissiveIntensity=1.05+.18*pulse;glow.opacity=.75+.2*pulse;
      charms.lanternMat.emissiveIntensity=1.25+.22*Math.sin(time*3.1);
      charms.goldMat.emissiveIntensity=.45+.1*pulse;
      charms.lanternHalos.forEach((sprite,i)=>{sprite.material.opacity=.68+.16*Math.sin(time*3.1+i)});
      for(const {sprite,phase,speed} of charms.coinTwinkles){
        const twinkle=(.5+.5*Math.sin(time*speed+phase))**3;
        sprite.scale.setScalar(.25+.75*twinkle);sprite.material.opacity=.2+.8*twinkle;
      }
    }
  };
}
