const motion=window.DeviceMotionEvent as typeof DeviceMotionEvent & {requestPermission?:()=>Promise<string>};
let granted=false;

export async function requestMotionPermission():Promise<'granted'|'denied'|'unsupported'>{
  if(!motion||!window.isSecureContext)return 'unsupported';
  if(granted)return 'granted';
  try{
    if(motion.requestPermission&&await motion.requestPermission()!=='granted')return 'denied';
  }catch{return 'denied'}
  granted=true;
  return 'granted';
}

export function shakeDetector(onPulse:(intensity:number,progress:number)=>void,onDrop:()=>void,blocked:()=>boolean){
  const rollTarget=()=>6.5+Math.random()*12;
  let listening=false,energy=0,target=rollTarget(),last=-Infinity,cooldown=0;
  let previous:number[]|undefined;
  function resetShake(){
    energy=0;target=rollTarget();last=-Infinity;previous=undefined;
  }
  function pulse(strength:number){
    const now=performance.now();
    if(blocked()||document.hidden||now<cooldown||now-last<140)return;
    const pause=Math.max(0,now-last-500)/1000;
    energy=Math.max(0,energy-1.4*pause)+strength;
    last=now;
    onPulse(strength,Math.min(1,energy/target));
    if(energy<target){navigator.vibrate?.(30);return}
    cooldown=now+1200;
    resetShake();
    navigator.vibrate?.([60,40,90]);
    onDrop();
  }
  function sample(e:DeviceMotionEvent){
    if(blocked()||document.hidden){previous=undefined;return}
    const gravity=e.accelerationIncludingGravity;
    const withGravity=gravity!=null&&gravity.x!=null;
    const a=withGravity?gravity:e.acceleration;
    if(!a)return;
    const v=[a.x??0,a.y??0,a.z??0];
    const prev=previous;previous=v;
    if(!prev)return;
    const delta=Math.hypot(v[0]-prev[0],v[1]-prev[1],v[2]-prev[2]);
    if(delta>=(withGravity?24:16))pulse(Math.min(2.2,Math.max(.7,(delta-20)/14)));
  }
  async function enable(){
    const state=await requestMotionPermission();
    if(state==='granted'&&!listening){
      window.addEventListener('devicemotion',sample);
      listening=true;
    }
    return state;
  }
  return {needsPermission:!!motion?.requestPermission&&!granted,enable,resetShake};
}
