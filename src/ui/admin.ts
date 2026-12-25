import {app,api,el,logout} from '../api';
const passwords=new Map<string,string>();
type Recipient={id:string;display_name:string;mode:string;fixed_link:string;fixed_greeting:string;claimed_link:string;shake_count:number};
type Pool={id:number;label:string;url:string;max_claims:number;used_count:number;active:number};
type Overview={stats:{total:number;claimed:number;remaining:number;shakes:number};users:Recipient[];rngLinks:Pool[];greetings:{id:number;text:string;kind:string}[]};
export async function dashboard(tab=0){
  const data=await api<Overview>('admin/overview'),s=data.stats;
  app.innerHTML=`<section class="admin"><header><h1>Angpao Imlek</h1><a href="/">Lihat pohon</a><button id="out">Keluar</button></header><div class="stats">${[`${s.total} penerima`,`${s.claimed} sudah klaim`,`${s.remaining} sisa kuota RNG`,`${s.shakes} goyangan`].map(x=>`<strong>${x}</strong>`).join('')}</div><nav></nav><form></form><article></article></section>`;
  el('out').onclick=logout;
  const form=app.querySelector('form')!;
  function button(parent:Element,label:string,action:()=>void){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;parent.append(b);return b}
  function row(...parts:string[]){const line=document.createElement('div');const p=document.createElement('p');p.textContent=parts.filter(Boolean).join(' · ');line.append(p);app.querySelector('article')!.append(line);return line}
  async function save(path:string,body:unknown={},method='POST'){
    try{await api('admin/'+path,body,method);await dashboard(tab)}catch(e){alert((e as Error).message)}
  }
  function remove(line:Element,path:string){button(line,'Hapus',()=>{if(confirm('Hapus data ini?'))void save(path,{},'DELETE')})}
  ;['Penerima','Link RNG','Ucapan'].forEach((label,i)=>button(app.querySelector('nav')!,label,()=>dashboard(i)).disabled=tab===i);
  function editor(html:string,submit:(values:Record<string,string>)=>Promise<void>,values:Record<string,unknown>={}){
    form.innerHTML=html+'<button>Simpan</button>';
    for(const [key,value] of Object.entries(values)){
      const input=form.elements.namedItem(key) as HTMLInputElement;if(input)input.value=String(value??'');
    }
    if(Object.keys(values).length){button(form,'Batal',()=>dashboard(tab));form.scrollIntoView()}
    form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button')!;b.disabled=true;await submit(Object.fromEntries(new FormData(form)) as Record<string,string>);b.disabled=false};
  }
  if(tab===0){
    function user(u?:Recipient){
      editor(`<label>ID<input name="id" required ${u?'readonly':''}></label><label>Nama<input name="displayName" required></label><label>Kata sandi ${u?'baru (opsional)':''}<input name="password" type="password" autocomplete="new-password" ${u?'':'required'}></label><label>Mode<select name="mode" id="mode"><option value="rng">RNG</option><option value="fixed">Fixed</option></select></label><label id="fixed">Link khusus<input name="fixedLink" type="url"></label><label>Ucapan khusus<textarea name="fixedGreeting"></textarea></label>`,v=>{if(v.password)passwords.set((u?.id??v.id).trim().toLowerCase(),v.password);return save(u?'users/'+u.id:'users',v,u?'PATCH':'POST')},u?{id:u.id,displayName:u.display_name,mode:u.mode,fixedLink:u.fixed_link,fixedGreeting:u.fixed_greeting}:{});
      const mode=el('mode') as HTMLSelectElement;const sync=()=>{el('fixed').hidden=mode.value==='rng';el('fixed').querySelector('input')!.required=!el('fixed').hidden};mode.onchange=sync;sync();
    }
    user();for(const u of data.users){const line=row(u.display_name,u.id,u.mode,`${u.shake_count} jeruk`,u.claimed_link||'Belum klaim');const invite=button(line,'Salin Undangan',async()=>{const msg=`🧧 Selamat Imlek, ${u.display_name}!\nBuka pohon angpao & goyang HP-mu untuk klaim THR:\n${location.origin}\n\nID: ${u.id}\nPassword: ${passwords.get(u.id)??'(sesuai password yang diberikan)'}`;try{await navigator.clipboard.writeText(msg);invite.textContent='Tersalin ✓';setTimeout(()=>invite.textContent='Salin Undangan',1500)}catch{prompt('Salin undangan ini',msg)}});button(line,'Edit',()=>user(u));if(u.claimed_link)button(line,'Reset klaim',()=>{if(confirm('Kembalikan kuota? Ini tidak membatalkan pencairan ShopeePay.'))void save(`users/${u.id}/reset-claim`)});remove(line,'users/'+u.id)}
  }else if(tab===1){
    function pool(l?:Pool){
      editor(`<label>Label<input name="label"></label><label>Kuota per link<input name="maxClaims" type="number" min="1" required value="1"></label><label>${l?'Link':'Satu link per baris'}<textarea name="url" required></textarea></label>`,v=>{
        const urls=v.url.trim().split(/\s+/),maxClaims=Number(v.maxClaims);
        return l?save('rng-links/'+l.id,{...v,maxClaims},'PATCH'):save('rng-links',{urls,labelPrefix:urls.length>1?v.label:undefined,label:v.label,maxClaims});
      },l?{label:l.label,url:l.url,maxClaims:l.max_claims}:{});
    }
    pool();for(const l of data.rngLinks){const line=row(l.label,l.url,`${l.used_count}/${l.max_claims}`,l.active?'Aktif':'Nonaktif');button(line,'Edit',()=>pool(l));button(line,l.active?'Nonaktifkan':'Aktifkan',()=>save('rng-links/'+l.id,{active:!l.active},'PATCH'));remove(line,'rng-links/'+l.id)}
  }else{
    editor('<label>Ucapan<textarea name="text" required></textarea></label><label>Tampilkan saat<select name="kind"><option value="both">Semua</option><option value="claim">Klaim pertama</option><option value="fortune">Main lagi</option></select></label>',v=>save('greetings',v));
    for(const g of data.greetings)remove(row(g.text,g.kind),'greetings/'+g.id);
  }
}
