const fs=require('fs'),DatabaseSync=require('better-sqlite3');
const q=new DatabaseSync('strangerxbd.sqlite'),cache=new Map();
q.pragma('journal_mode = WAL');
q.exec('CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY,v TEXT NOT NULL)');
const put=q.prepare('INSERT INTO kv VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v'),rm=q.prepare('DELETE FROM kv WHERE k=?');
exports.set=(k,o)=>{const v=JSON.stringify(o);if(cache.get(k)!==v){put.run(k,v);cache.set(k,v)}};
exports.del=k=>{rm.run(k);cache.delete(k)};
exports.all=p=>q.prepare('SELECT k,v FROM kv WHERE k LIKE ?').all(p+'%').map(r=>{cache.set(r.k,r.v);return [r.k.slice(p.length),JSON.parse(r.v)]});
exports.old=f=>{try{return JSON.parse(fs.readFileSync(f))}catch{return null}};
