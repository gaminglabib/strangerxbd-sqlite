const fs=require('fs'),crypto=require('crypto'),express=require('express');
const store=require('./store');
const old=store.old('admin.json')||{};
const data={reports:store.all('r:').map(x=>x[1]).sort((a,b)=>b.at-a.at),bans:{},cfg:{photo:true,voice:true},songs:[]};
if(!data.reports.length)data.reports=old.reports||[];
for(const k of ['bans','cfg','songs'])data[k]=store.all(k).find(x=>x[0]==='')?.[1]??old[k]??data[k];
const save=()=>{for(const k of ['bans','cfg','songs'])store.set(k,data[k]);for(const r of data.reports)store.set('r:'+r.id,r)};
const drop=list=>list.forEach(r=>store.del('r:'+r.id));
const clean=()=>{const keep=data.reports.filter(r=>Date.now()-r.at<30*864e5).slice(0,200);drop(data.reports.filter(r=>!keep.includes(r)));data.reports=keep};
setInterval(()=>{clean();save()},36e5).unref();
const isBanned=id=>data.bans[id]===0||data.bans[id]>Date.now();
function report(r){data.reports.unshift({id:crypto.randomUUID(),at:Date.now(),done:'',...r});clean();save()}
function routes(app,{kick,stats,announce,ip}){
 fs.mkdirSync('songs',{recursive:true});app.use('/songs',express.static('songs'));
 const key=Buffer.from(process.env.ADMIN_KEY||''),fails=new Map();setInterval(()=>fails.clear(),9e5).unref();
 const auth=(q,r,next)=>{const who=ip(q),a=Buffer.from(String(q.headers['x-key']||''));
  if(!key.length)return r.sendStatus(503);if(fails.get(who)>=5)return r.sendStatus(403);
  if(a.length!==key.length||!crypto.timingSafeEqual(a,key)){fails.set(who,(fails.get(who)||0)+1);return r.sendStatus(401)}next()};
 const post=(u,f)=>app.post(u,auth,express.json(),(q,r)=>{if(f(q.body||{})===false)return r.sendStatus(400);save();r.json({ok:true})});
 app.get('/admin',(q,r)=>r.sendFile(__dirname+'/admin.html'));
 app.get('/admin/data',auth,(q,r)=>r.set('Cache-Control','no-store').json({...data,stats:stats()}));
 app.post('/admin/song',auth,express.raw({type:'*/*',limit:'12mb'}),(q,r)=>{const ext={'audio/mpeg':'.mp3','audio/mp3':'.mp3','audio/mp4':'.m4a','audio/x-m4a':'.m4a','audio/ogg':'.ogg'}[q.headers['content-type']];
  if(!ext||!Buffer.isBuffer(q.body)||!q.body.length)return r.sendStatus(400);
  const id=crypto.randomUUID(),title=decodeURIComponent(String(q.headers['x-title']||'Song')).slice(0,80);
  fs.writeFileSync('songs/'+id+ext,q.body);data.songs.push({id,title,file:id+ext});save();r.json({ok:true,id})});
 app.post('/admin/song-cover',auth,express.raw({type:'*/*',limit:'3mb'}),(q,r)=>{
  const ext={'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[q.headers['content-type']];
  const x=data.songs.find(e=>e.id===String(q.headers['x-id']||''));
  if(!x||!ext||!Buffer.isBuffer(q.body)||!q.body.length)return r.sendStatus(400);
  if(x.cover)fs.rmSync('songs/'+x.cover,{force:true});
  x.cover=x.id+'-cover'+ext;fs.writeFileSync('songs/'+x.cover,q.body);save();r.json({ok:true});
 });
 post('/admin/songdel',({id})=>{const x=data.songs.find(e=>e.id===id);if(!x)return false;fs.rmSync('songs/'+x.file,{force:true});if(x.cover)fs.rmSync('songs/'+x.cover,{force:true});data.songs=data.songs.filter(e=>e!==x)});
 post('/admin/ban',({user,hours,report:rid})=>{if(typeof user!=='string'||![-1,1,6,24,168,0].includes(hours))return false;
  if(hours<0)delete data.bans[user];else{data.bans[user]=hours?Date.now()+hours*36e5:0;kick(user,hours)}
  const x=data.reports.find(e=>e.id===rid);if(x)x.done=hours<0?'unbanned':hours?'banned '+hours+'h':'banned permanently'});
 post('/admin/delete',({id})=>{drop(data.reports.filter(r=>r.id===id));data.reports=data.reports.filter(r=>r.id!==id)});
 post('/admin/config',({photo,voice})=>{data.cfg={photo:!!photo,voice:!!voice}});
 post('/admin/announce',({text})=>{if(typeof text!=='string'||!text.trim())return false;announce(text.slice(0,200))})}
module.exports={isBanned,report,routes,cfg:()=>data.cfg,songs:()=>data.songs};
