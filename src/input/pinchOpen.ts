export function pinchOpen(area:HTMLElement,progress:(v:number)=>void,opened:()=>void,onRotate:(dx:number,dy:number)=>void){
  const fingers=new Map<number,PointerEvent>();let initial=0,p=0,frame=0,locked=false;
  function distance(){const [a,b]=fingers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
  function finish(){if(locked)return;locked=true;cancelAnimationFrame(frame);fingers.clear();progress(1);opened()}
  area.onpointerdown=e=>{
    if(locked||fingers.size===2)return;
    area.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);
    if(fingers.size===2){cancelAnimationFrame(frame);initial=distance();}
  };
  area.onpointermove=e=>{
    const prev=fingers.get(e.pointerId);if(!prev)return;
    fingers.set(e.pointerId,e);
    if(fingers.size===1&&p===0)onRotate(e.clientX-prev.clientX,e.clientY-prev.clientY);
    if(fingers.size!==2)return;
    p=Math.max(0,(distance()-initial)/Math.min(innerWidth*.3,110));
    if(p>=.85)finish();else progress(p);
  };
  area.onpointerup=area.onpointercancel=area.onlostpointercapture=e=>{
    if(!fingers.delete(e.pointerId))return;
    cancelAnimationFrame(frame);
    function back(){p=p>.004?p*.8:0;progress(p);if(p>0)frame=requestAnimationFrame(back)}back();
  };
  area.addEventListener('touchmove',e=>{if(e.cancelable&&e.touches.length<=2)e.preventDefault()},{passive:false});
  return ()=>{cancelAnimationFrame(frame);fingers.clear();locked=false;p=0;progress(0)};
}
