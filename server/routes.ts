import express, {type ErrorRequestHandler} from 'express';
import cookieParser from 'cookie-parser';
import {randomInt} from 'node:crypto';
import {resolve} from 'node:path';
import {hash,matches,session,requireAuth,requireAdmin,cookieOptions} from './auth.ts';
import {openDb,transaction} from './db.ts';

function fail(message:string,status=400):never {throw Object.assign(Error(message),{status});}
function text(x:unknown){return typeof x==='string'?x.trim():'';}
function url(x:unknown){
  const s=text(x);
  if(!URL.canParse(s)||new URL(s).protocol!=='https:')fail('Gunakan tautan HTTPS.');
  return s;
}
function quota(n:number){if(!Number.isSafeInteger(n)||n<1)fail('Kuota minimal satu.');return n;}
function treeCounts(db:ReturnType<typeof openDb>){
  const counts=db.prepare(`SELECT count(*) FILTER (WHERE mode='rng') AS unclaimedRng,
    count(*) FILTER (WHERE mode='fixed') AS unclaimedFixed
    FROM users WHERE role='user' AND claimed_at IS NULL`).get()!;
  return {unclaimedRng:Number(counts.unclaimedRng),unclaimedFixed:Number(counts.unclaimedFixed)};
}
function profile(u:Record<string,unknown>,db:ReturnType<typeof openDb>){return {isFixed:u.mode==='fixed',tree:treeCounts(db),id:u.id,displayName:u.display_name,role:u.role,shakeCount:u.shake_count,hasClaimed:!!u.claimed_at,...(u.claimed_at?{claimedAt:u.claimed_at,claimedLink:u.claimed_link,claimedGreeting:u.claimed_greeting}:{})};}
export function createApp(path?:string){
  const app=express(), db=openDb(path), sql=(s:string)=>db.prepare(s);
  app.set('trust proxy', 1);
  app.locals.db=db;
  app.use('/api',cookieParser(),express.json(),(req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(req.method!=='GET'&&!req.is('application/json'))fail('Gunakan JSON.',415);
    next();
  });
  app.post('/api/login',(req,res)=>{
    const u=sql('SELECT * FROM users WHERE id=?').get(text(req.body.id).toLowerCase());
    if(!u||typeof req.body.password!=='string'||!matches(req.body.password,String(u.password_hash)))fail('ID atau kata sandi salah.',401);
    session(db,res,String(u.id));res.json(profile(u,db));
  });
  app.post('/api/logout',(req,res)=>{sql('DELETE FROM sessions WHERE token=?').run(req.cookies.kumquat||'');res.clearCookie('kumquat',cookieOptions(req)).json({});});
  app.use('/api',requireAuth(db));
  app.get('/api/me',(_,res)=>res.json(profile(res.locals.user,db)));
  const wish=(kind:string)=>sql("SELECT text FROM greetings WHERE kind IN (?,'both') ORDER BY random() LIMIT 1").get(kind)?.text||'Selamat Tahun Baru Imlek!';
  app.post('/api/claim',(_,res)=>res.json(transaction(db,()=>{
    const u=sql("UPDATE users SET shake_count=shake_count+1 WHERE id=? AND role='user' RETURNING *").get(res.locals.user.id);
    if(!u)fail('Gunakan akun penerima.',403);
    const shakeCount=u.shake_count;
    if(u.claimed_at)return {tree:treeCounts(db),firstClaim:false,greeting:wish('fortune'),shakeCount,claimedLink:u.claimed_link,claimedGreeting:u.claimed_greeting};
    let link=u.fixed_link, poolId=null;
    if(u.mode==='rng'){
      const pool=sql('SELECT id,url FROM rng_links WHERE active=1 AND used_count<max_claims').all();
      if(!pool.length)fail('Stok THR habis. Hubungi admin, lalu coba lagi.',409);
      const chosen=pool[randomInt(pool.length)];link=chosen.url;poolId=chosen.id;
      sql('UPDATE rng_links SET used_count=used_count+1 WHERE id=?').run(poolId);
    }
    if(!link)fail('Tautan belum disiapkan. Hubungi admin.',409);
    const greeting=u.fixed_greeting||wish('claim');
    sql('UPDATE users SET claimed_at=CURRENT_TIMESTAMP,claimed_link=?,claimed_greeting=?,claimed_rng_link_id=? WHERE id=?').run(link,greeting,poolId,u.id);
    return {tree:treeCounts(db),firstClaim:true,link,greeting,shakeCount};
  })));
  const admin=express.Router();app.use('/api/admin',requireAdmin,admin);
  admin.get('/overview',(_,res)=>{
    const users=sql("SELECT id,display_name,mode,fixed_link,fixed_greeting,claimed_at,claimed_link,shake_count FROM users WHERE role='user'").all();
    const rngLinks=sql('SELECT * FROM rng_links').all();
    res.json({users,rngLinks,greetings:sql('SELECT * FROM greetings ORDER BY id DESC').all(),stats:{total:users.length,claimed:users.filter(u=>u.claimed_at).length,shakes:users.reduce((n,u)=>n+Number(u.shake_count),0),remaining:rngLinks.reduce((n,l)=>n+(l.active?Number(l.max_claims)-Number(l.used_count):0),0)}});
  });
  const find=(id:string)=>sql("SELECT * FROM users WHERE id=? AND role='user'").get(id)??fail('Penerima tidak ditemukan.',404);
  admin.all(['/users','/users/:id'],(req,res,next)=>{
    if(!['POST','PATCH'].includes(req.method))return next();
    const b=req.body,old=req.params.id?find(String(req.params.id)):null;
    const id=String(old?.id??text(b.id).toLowerCase()), name=text(b.displayName??old?.display_name), mode=b.mode??old?.mode??'rng';
    if(!/^[a-z0-9_.-]{1,64}$/.test(id)||!name||!['fixed','rng'].includes(mode))fail('Periksa ID, nama dan mode.');
    const fixed=mode==='fixed'?url(b.fixedLink??old?.fixed_link):null, greeting=text(b.fixedGreeting??old?.fixed_greeting);
    if(fixed&&sql('SELECT 1 FROM rng_links WHERE url=?').get(fixed))fail('Tautan sudah masuk pool RNG.');
    const password=typeof b.password==='string'&&b.password.trim()?hash(b.password):old?.password_hash;
    if(!password)fail('Kata sandi wajib diisi.');
    if(old){
      sql('UPDATE users SET display_name=?,mode=?,fixed_link=?,fixed_greeting=?,password_hash=? WHERE id=?').run(name,mode,fixed,greeting,password,id);
      if(b.password)sql('DELETE FROM sessions WHERE user_id=?').run(id);
    }else sql('INSERT INTO users(display_name,mode,fixed_link,fixed_greeting,password_hash,id) VALUES(?,?,?,?,?,?)').run(name,mode,fixed,greeting,password,id);
    res.json({id});
  });
  admin.post('/users/:id/reset-claim',(req,res)=>{
    transaction(db,()=>{
      const u=find(req.params.id);
      sql('UPDATE rng_links SET used_count=max(0,used_count-1) WHERE id=?').run(u.claimed_rng_link_id);
      sql('UPDATE users SET claimed_at=NULL,claimed_link=NULL,claimed_greeting=NULL,claimed_rng_link_id=NULL WHERE id=?').run(u.id);
    });res.json({});
  });
  admin.delete('/users/:id',(req,res)=>{find(req.params.id);sql('DELETE FROM users WHERE id=?').run(req.params.id);res.json({});});
  function poolUrl(value:unknown){
    const s=url(value);
    if(sql('SELECT 1 FROM users WHERE fixed_link=?').get(s))fail('Tautan sudah dipesan untuk penerima khusus.');
    return s;
  }
  admin.post('/rng-links',(req,res)=>{
    const b=req.body,urls=b.urls??[b.url];
    if(!Array.isArray(urls)||!urls.length)fail('Masukkan tautan.');
    transaction(db,()=>urls.forEach((v,i)=>sql('INSERT INTO rng_links(label,url,max_claims) VALUES(?,?,?)').run(b.labelPrefix?`${b.labelPrefix} ${i+1}`:text(b.label),poolUrl(v),quota(b.maxClaims??1))));res.json({});
  });
  admin.patch('/rng-links/:id',(req,res)=>{
    const l=sql('SELECT * FROM rng_links WHERE id=?').get(req.params.id)??fail('Link tidak tersedia.',404),b=req.body;
    const max=quota(b.maxClaims??l.max_claims);
    if(max<Number(l.used_count))fail('Kuota lebih kecil dari jumlah klaim.');
    sql('UPDATE rng_links SET label=?,url=?,max_claims=?,active=? WHERE id=?').run(text(b.label??l.label),poolUrl(b.url??l.url),max,Number(!!(b.active??l.active)),l.id);res.json({});
  });
  admin.delete('/rng-links/:id',(req,res)=>{sql('DELETE FROM rng_links WHERE id=?').run(req.params.id);res.json({});});
  admin.post('/greetings',(req,res)=>{
    const message=text(req.body.text),kind=req.body.kind??'both';
    if(!message||!['both','claim','fortune'].includes(kind))fail('Periksa ucapan.');
    sql('INSERT INTO greetings(text,kind) VALUES(?,?)').run(message,kind);res.json({});
  });
  admin.delete('/greetings/:id',(req,res)=>{sql('DELETE FROM greetings WHERE id=?').run(req.params.id);res.json({});});
  app.use('/api',(_,res)=>res.status(404).json({error:'Tidak ditemukan.'}));
  app.use(express.static('dist/client'));
  app.get(['/','/admin'],(_,res)=>res.sendFile(resolve('dist/client/index.html')));
  const errors:ErrorRequestHandler=(e,_,res,_next)=>{
    const duplicate=e.message.includes('UNIQUE constraint');
    res.status(duplicate?409:e.status||500).json({error:duplicate?'ID atau tautan sudah terdaftar.':e.status?e.message:'Terjadi kesalahan server.'});
  };
  app.use(errors);return app;
}
