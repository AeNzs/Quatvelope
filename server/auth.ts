import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto';
import type {Request,RequestHandler,Response,CookieOptions} from 'express';
import type {DatabaseSync} from 'node:sqlite';

export function hash(password:string,salt=randomBytes(16).toString('hex')) {
  return salt+':'+scryptSync(password,salt,64).toString('hex');
}
export function matches(password:string,stored:string) {
  return timingSafeEqual(Buffer.from(hash(password,stored.split(':')[0])),Buffer.from(stored));
}
export function cookieOptions(req:Request):CookieOptions {
  return {httpOnly:true,sameSite:'lax',secure:process.env.COOKIE_SECURE==='true'||req.secure};
}
export function session(db:DatabaseSync,res:Response,id:string) {
  const token=randomBytes(32).toString('hex'), maxAge=7*86400000;
  db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(new Date().toISOString());
  db.prepare('INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)').run(token,id,new Date(Date.now()+maxAge).toISOString());
  res.cookie('kumquat',token,{...cookieOptions(res.req),maxAge});
}
export function requireAuth(db:DatabaseSync):RequestHandler {
  return (req,res,next)=>{
    const user=db.prepare('SELECT u.* FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token=? AND s.expires_at>?').get(req.cookies.kumquat||'',new Date().toISOString());
    if(!user) return void res.status(401).json({error:'Silakan masuk lagi.'});
    res.locals.user=user; next();
  };
}
export const requireAdmin:RequestHandler=(_,res,next)=>{
  if(res.locals.user.role!=='admin') return void res.status(403).json({error:'Khusus admin.'});
  next();
};
