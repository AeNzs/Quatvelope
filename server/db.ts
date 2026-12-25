import {DatabaseSync} from 'node:sqlite';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {hash} from './auth.ts';

export function transaction<T>(db:DatabaseSync,run:()=>T){
  db.exec('BEGIN IMMEDIATE');
  try {const value=run(); db.exec('COMMIT'); return value;}
  catch(error){db.exec('ROLLBACK');throw error;}
}
export function openDb(path=process.env.DB_PATH||'./data/kumquat.db'){
  const password=process.env.ADMIN_PASSWORD||'huat2027';
  if((process.env.NODE_ENV==='production'||process.env.COOKIE_SECURE==='true')&&password==='huat2027') throw Error('Ganti ADMIN_PASSWORD sebelum menjalankan server publik.');
  mkdirSync(dirname(path),{recursive:true});
  const db=new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
  CREATE TABLE IF NOT EXISTS rng_links(id INTEGER PRIMARY KEY AUTOINCREMENT,label TEXT NOT NULL DEFAULT '',url TEXT NOT NULL UNIQUE,max_claims INTEGER NOT NULL DEFAULT 1,used_count INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,CHECK(used_count BETWEEN 0 AND max_claims));
  CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,display_name TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin','user')),mode TEXT NOT NULL DEFAULT 'rng' CHECK(mode IN ('fixed','rng')),fixed_link TEXT,fixed_greeting TEXT,claimed_at TEXT,claimed_link TEXT,claimed_greeting TEXT,claimed_rng_link_id INTEGER REFERENCES rng_links(id) ON DELETE SET NULL,shake_count INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS greetings(id INTEGER PRIMARY KEY AUTOINCREMENT,text TEXT NOT NULL,kind TEXT NOT NULL DEFAULT 'both' CHECK(kind IN ('claim','fortune','both')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,expires_at TEXT NOT NULL);`);
  if(!db.prepare("SELECT 1 FROM users WHERE role='admin'").get()) db.prepare("INSERT INTO users(id,display_name,password_hash,role) VALUES(?,'Admin',?,'admin')").run((process.env.ADMIN_ID||'admin').trim().toLowerCase(),hash(password));
  if(!db.prepare('SELECT 1 FROM greetings').get()){
    const add=db.prepare('INSERT INTO greetings(text,kind) VALUES(?,?)');
    for(const text of ['恭喜发财！Semoga rezekimu tumbuh selebat jeruk di pohon ini.','新年快乐！Semoga rumahmu selalu ramai oleh tawa.','Selamat Imlek! Semoga sehat dan bahagia sepanjang tahun.','万事如意！Semoga yang kamu usahakan berbuah manis.','Semoga selalu ada waktu untuk pulang dan makan bersama.','平安喜乐！Semoga hatimu tenang dan langkahmu ringan.','Semoga tahun ini kamu punya lebih banyak alasan untuk merayakan hal kecil.','大吉大利！Semoga keberuntungan menemanimu dan keluarga.']) add.run(text,'both');
    for(const text of ['Ada kabar baik menunggu di sela pesan kerja.','Hari ini cocok untuk mentraktir diri sendiri.','Seseorang sedang merencanakan kejutan kecil untukmu.','Semoga rapat berikutnya selesai lebih awal.','Coba sapa teman lama. Mungkin dia juga kangen.','Ide bagus bisa datang saat makan siang.','Hoki minggu ini: ketemu uang di saku celana.','Semoga cutimu disetujui sekali ajukan!']) add.run(text,'fortune');
  }
  return db;
}
