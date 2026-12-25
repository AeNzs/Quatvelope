import './style.css';
import {sfx} from './audio';
import {api,app,el,type User,type Result} from './api';
import {login} from './ui/login';
import {scroll} from './ui/scroll';
import {pinchOpen} from './input/pinchOpen';
import {shakeDetector} from './input/shake';

const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function play(u:User){
  window.addEventListener('pointerdown',sfx.unlock,{once:true});
  window.addEventListener('click',sfx.unlock,{once:true});
  const preview=u.role==='admin';
  app.innerHTML=`<canvas id="tree"></canvas><section id="hud"><header id="chunlian">
    <button id="toggle" aria-controls="drawer" aria-expanded="false"><span lang="zh">恭喜发财</span><span class="pull" aria-hidden="true"></span></button>
    <div id="drawer" inert><div><strong id="name"></strong><button id="mine">🧧 Lihat THR-ku</button>${preview?'<a href="/admin">Admin</a>':''}</div></div>
  </header><footer><p role="status" id="hint">Menyiapkan pohon…</p></footer></section><section hidden id="pick"><p role="status">Pilih 1 jeruk untuk dibuka!</p><button id="cancel">Batal</button></section><section hidden id="split"><p>Putar jeruk dengan 1 jari<br>Tarik 2 jari berlawanan untuk membuka</p><div class="arrows">←　→</div><progress max="1" value="0"></progress></section><dialog id="scroll"></dialog>`;
  el('name').textContent=preview?'Pratinjau admin':'Hai, '+u.displayName;
  const hint=el('hint'),hud=el('hud'),split=el('split');
  let busy=false;
  const banner=el('chunlian'),toggle=el('toggle');
  toggle.onclick=()=>{
    const open=banner.classList.toggle('open');
    toggle.setAttribute('aria-expanded',String(open));el('drawer').inert=!open;
  };
  function update(){
    el('mine').hidden=!u.hasClaimed;
    banner.classList.toggle('claimed',u.hasClaimed);
    toggle.title=u.hasClaimed?'Info akun dan THR-ku':'Info akun';
  }
  update();
  el('mine').onclick=()=>{if(!busy){busy=true;sfx.playScroll();scroll(u,()=>busy=false)}};
  const {stage}=await import('./scene/stage');
  const scene=stage(el('tree') as HTMLCanvasElement);
  const syncTree=()=>scene.setFruits(u.tree.unclaimedRng,u.tree.unclaimedFixed);
  syncTree();
  const pick=el('pick');
  function reset(){busy=false;detector.resetShake();hint.textContent=idleHint;scene.closeLootbox();syncTree();hud.hidden=false;split.hidden=pick.hidden=true;update()}
  el('cancel').onclick=reset;
  const prepare=pinchOpen(split,p=>{scene.setLootboxProgress(p);split.querySelector('progress')!.value=p},async()=>{
    split.hidden=true;scene.burstLootboxOpen();sfx.playReveal();
    if(preview){u.shakeCount++;u.claimedGreeting='Pratinjau saja. Tidak ada kuota yang digunakan.';await wait(750);sfx.playScroll();scroll(u,reset,u.claimedGreeting);el('saved').hidden=true;return}
    try{
      const [r]=await Promise.all([api<Result>('claim',{}),wait(750)]);u.tree=r.tree;u.hasClaimed=true;u.shakeCount=r.shakeCount;
      u.claimedLink=r.firstClaim?r.link:r.claimedLink;u.claimedGreeting=r.firstClaim?r.greeting:r.claimedGreeting;
      sfx.playScroll();scroll(u,reset,r.firstClaim?undefined:r.greeting);
    }catch(err){reset();hint.textContent=(err as Error).message}
  },scene.rotateLootbox);
  function drop(){
    if(busy||document.hidden)return;
    busy=true;hud.hidden=true;
    const golden=!preview&&!u.hasClaimed&&u.isFixed;
    const remaining=u.tree.unclaimedRng+u.tree.unclaimedFixed;
    const count=Math.min(5,Math.max(1,!golden&&!preview&&!u.hasClaimed?u.tree.unclaimedRng:remaining));
    scene.triggerShakeDrop(golden,count,()=>{pick.hidden=false},()=>{
      pick.hidden=true;prepare();split.hidden=false;
    });
  }
  let idleHint='Goyangkan HP-mu kuat-kuat untuk menjatuhkan jeruk! 🍊';
  const detector=shakeDetector((strength,progress)=>{
    scene.shakePulse(strength);sfx.playShake(strength);
    hint.textContent=progress<.45?'Terus goyangkan HP-mu!':progress<.8?'Pohonnya mulai goyah!':'Hampir jatuh! Teruskan!';
  },drop,()=>busy);
  async function enable(){
    if(await detector.enable()!=='granted')idleHint='Buka di HP melalui HTTPS dan izinkan akses sensor gerak.';
    hint.textContent=idleHint;
  }
  if(detector.needsPermission){
    hint.textContent='Sentuh layar untuk mengizinkan sensor gerak.';
    window.addEventListener('pointerdown',enable,{once:true});
  }else await enable();
}
async function playSafely(u:User){
  try{await play(u)}catch{showError()}
}
async function main(){
  const admin=location.pathname.startsWith('/admin');
  const u=await api<User>('me').catch(()=>null);
  if(!u||admin&&u.role!=='admin')return login(admin,playSafely);
  if(admin)return (await import('./ui/admin')).dashboard();
  await playSafely(u);
}
function showError(){const hint=el('hint');if(hint)hint.textContent='Pohon tidak dapat dimuat. Coba browser dengan WebGL aktif.';else app.textContent='Gagal memuat halaman. Muat ulang untuk mencoba lagi.'}
main().catch(showError);
