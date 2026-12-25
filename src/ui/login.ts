import {app,el,api,type User} from '../api';
import {sfx} from '../audio';
import {requestMotionPermission} from '../input/shake';
export function login(admin:boolean,onUserLogin:(u:User)=>Promise<void>){
  app.innerHTML=`<section class="welcome"><form class="login"><div class="seal" lang="zh">福</div><h1>${admin?'Admin Kumquat':'Kumquat Angpao'}</h1><p>${admin?'Kelola penerima dan tautan THR.':'Masuk dengan akun yang kamu terima.'}</p><label>ID<input required name="id" autocomplete="username" autocapitalize="off"></label><label>Kata sandi<input required type="password" name="password" autocomplete="current-password"></label><p role="alert" id="error"></p><button>Masuk</button><a href="${admin?'/':'/admin'}">${admin?'Masuk sebagai penerima':'Masuk sebagai admin'}</a></form></section>`;
  const form=app.querySelector('form')!;form.onsubmit=async e=>{
    e.preventDefault();const button=form.querySelector('button')!;button.disabled=true;
    // Safari requires the permission request before the first await in the submit gesture.
    if(!admin)sfx.unlock();
    const permission=admin?null:requestMotionPermission();
    let u:User;
    try{u=await api<User>('login',Object.fromEntries(new FormData(form)))}
    catch(err){el('error').textContent=(err as Error).message;button.disabled=false;return}
    await permission;
    if(u.role==='admin'){location.replace('/admin');return}
    history.replaceState(null,'','/');
    await onUserLogin(u);
  };
}
