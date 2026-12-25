import {el,type User} from '../api';
import {sfx} from '../audio';
export function scroll(u:User,close:()=>void,fortune?:string){
  const dialog=el('scroll') as HTMLDialogElement;
  const special=!fortune&&u.isFixed;
  const title=fortune?'Ramalan Hoki Imlek':special?'✨ Angpao Spesial Imlek ✨':'Angpao Imlek';
  dialog.innerHTML=`<section class="paper${special?' special':''}"><div class="seal" lang="zh">福</div><h2>${title}</h2><p id="wish"></p>${fortune?'<button id="saved">Lihat THR-ku</button>':'<a class="cta" id="thr" target="_blank" rel="noopener noreferrer">Buka ShopeePay THR ↗</a><button class="minor" id="copy">Salin link</button><small>Link tersimpan di akunmu. Kamu bisa terus bermain.</small>'}<button class="minor" id="again">Goyang lagi</button></section>`;
  el('wish').textContent=fortune||u.claimedGreeting!;
  if(fortune)el('saved').onclick=()=>{sfx.playScroll();scroll(u,close)};
  else{
    (el('thr') as HTMLAnchorElement).href=u.claimedLink!;
    el('copy').onclick=async()=>{try{await navigator.clipboard.writeText(u.claimedLink!);el('copy').textContent='Link tersalin'}catch{prompt('Salin link ini',u.claimedLink)}};
  }
  dialog.onclose=close;el('again').onclick=()=>dialog.close();if(!dialog.open)dialog.showModal();
}
