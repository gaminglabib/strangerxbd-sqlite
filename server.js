const fs0=require('fs');try{for(const l of fs0.readFileSync(__dirname+'/.env','utf8').split('\n')){const m=l.match(/^(\w+)=(.*)$/);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2].trim()}}catch{}
process.chdir(__dirname);
const express=require('express'),http=require('http'),fs=require('fs'),crypto=require('crypto'),filter=require('./filter'),admin=require('./admin'),store=require('./store');
const app=express(),srv=http.createServer(app),io=require('socket.io')(srv,{maxHttpBufferSize:700000});
app.use(express.static(__dirname+'/public'));
const AV=['a1','a2','a3','a4','a5'],RX=['heart','thumbs-up','thumbs-down','laugh','smile','frown','angry','flame','party-popper','star'];
let db={},queue=[];const live=new Map(),bans=new Map();
db=Object.fromEntries(store.all('u:'));if(!Object.keys(db).length)db=store.old('db.json')||{};
const save=()=>{for(const [k,u] of Object.entries(db))store.set('u:'+k,u)};
const cf=(s,h)=>process.env.TRUST_CF&&s.handshake.headers[h];
const fwd=h=>process.env.TRUST_PROXY&&String(h['x-forwarded-for']||'').split(',').pop().trim();
const ip=s=>cf(s,'cf-connecting-ip')||fwd(s.handshake.headers)||s.handshake.address;
const note=(a,id)=>{a.log.push(id);let m=a.log.filter(x=>x.media);if(m.length>6)delete m[0].media,delete m[0].type;if(a.log.length>30)a.log.shift()};
admin.routes(app,{announce:t=>io.emit('announce',t),
 ip:q=>(process.env.TRUST_CF&&q.headers['cf-connecting-ip'])||fwd(q.headers)||q.socket.remoteAddress,
 stats:()=>({online:io.engine.clientsCount,chats:[...io.sockets.sockets.values()].filter(x=>x.peer).length/2,waiting:queue.length,accounts:Object.keys(db).length}),
 kick:(id,hours)=>{const s=live.get(id);if(s){bans.set(ip(s),Date.now()+Math.min(hours||24,24)*36e5);s.emit('banned');leave(s);s.disconnect()}}});
const online=()=>io.emit('online',io.engine.clientsCount);
const blocked=(a,b)=>a.u.blocked[b.u.id]||b.u.blocked[a.u.id];
function leave(s){queue=queue.filter(x=>x!==s);clearTimeout(s.t);const p=s.peer;s.peer=null;if(p){s.last={p,log:s.log};p.last={p:s,log:p.log};p.peer=null;p.emit('left')}}
function pair(a,b){a.peer=b;b.peer=a;a.log=b.log=[];
 for(const [x,y] of [[a,b],[b,a]]){x.since=Date.now();x.voice=x.asked=x.freq=x.pic=x.picAsked=false;x.n=0;x.offer=null;x.together=false;
  x.emit('matched',x.tags.filter(t=>y.tags.includes(t)),{av:y.u.av,id:y.u.id,friend:!!x.u.friends[y.u.id]})}}
function match(a,any){if(a.peer||!a.connected)return;queue=queue.filter(x=>x!==a);
 const i=queue.findIndex(b=>b.mode===a.mode&&b.u!==a.u&&!blocked(a,b)&&(any||b.any||!a.tags.length||!b.tags.length||a.tags.some(t=>b.tags.includes(t))));
 if(i>=0)return pair(a,queue.splice(i,1)[0]);a.any=any;queue.push(a)}
function list(s){const f=Object.entries(s.u.friends).map(([id,v])=>({id,...v,online:live.has(id)}));
 s.emit('list',f,Object.entries(s.u.blocked).map(([id,v])=>({id,...v})))}
const presence=s=>Object.keys(s.u.friends).forEach(id=>live.get(id)?.emit('presence'));
io.on('connection',s=>{
 if(bans.get(ip(s))>Date.now()){s.emit('banned');return s.disconnect()}
 s.times=[];s.tags=[];online();
 const on=(e,f)=>s.on(e,(...a)=>{if(s.u)try{f(...a)}catch(x){console.error(x.message)}});
 s.on('hello',(tok,av)=>{if(s.u)return;
  if(typeof tok!=='string'||!Object.hasOwn(db,tok)){tok=crypto.randomUUID();db[tok]={id:crypto.randomUUID(),av:'a1',friends:{},blocked:{}}}
  if(admin.isBanned(db[tok].id)){s.emit('banned');return s.disconnect()}
  s.u=db[tok];if(AV.includes(av))s.u.av=av;live.set(s.u.id,s);presence(s);save();s.emit('me',{av:s.u.av},tok,AV)});
 on('avatar',av=>{if(AV.includes(av)){s.u.av=av;save();s.emit('me',{av},null,AV)}});
 on('find',(tags,mode)=>{leave(s);s.tags=Array.isArray(tags)?tags.slice(0,8).map(t=>String(t).slice(0,20)):[];
  const c=cf(s,'cf-ipcountry');s.mode=mode==='bd'&&(!c||c==='BD')?'bd':'world';
  if(mode==='bd'&&s.mode!=='bd')s.emit('note','nobd');
  match(s,false);s.t=setTimeout(()=>{if(!s.peer&&queue.includes(s))match(s,true)},6000)});
 on('msg',text=>{const now=Date.now();s.times=s.times.filter(t=>now-t<5000);
  if(!s.peer||typeof text!=='string'||!text.trim())return;
  if(s.times.length>=8)return s.emit('note','slow');
  if(/https?:|www\.|\.(com|net|xyz)\b/i.test(text))return s.emit('note','link');
  const why=filter(text);if(why)return s.emit('note',why);
  s.times.push(now);const m={id:now*100+Math.floor(Math.random()*100),text:text.slice(0,500)};
  note(s,{from:s.u.id,...m});s.peer.emit('msg',m);s.emit('sent',m);s.peer.n=++s.n;
  if(s.n===10&&!s.u.friends[s.peer.u.id]){s.emit('canFriend');s.peer.emit('canFriend')}});
 on('typing',()=>s.peer&&s.peer.emit('typing'));
 on('react',(id,k)=>{if(s.peer&&Number.isInteger(id)&&RX.includes(k)){s.emit('react',id,k,true);s.peer.emit('react',id,k,false)}});
 on('ask',()=>{if(s.peer&&!admin.cfg().voice)return s.emit('note','vdis');if(s.peer&&!s.asked&&!s.voice){s.asked=true;s.peer.emit('ask')}});
 on('answer',ok=>{const p=s.peer;if(!p||!p.asked)return;p.asked=false;s.voice=p.voice=ok===true;p.emit('answer',s.voice);if(s.voice)s.emit('answer',true)});
 on('voice',(buf,type)=>{const now=Date.now();
  if(!s.peer||!s.voice||!Buffer.isBuffer(buf)||buf.length>600000||!/^audio\/(webm|mp4|ogg)/.test(type)||now-(s.lastVoice||0)<3000)return;
  s.lastVoice=now;if(!admin.cfg().voice)return;note(s,{from:s.u.id,text:'[voice]',type:type.split(';')[0],media:buf.toString('base64')});s.peer.emit('voice',buf,type);s.emit('voiceSent',buf,type)});
 on('friendReq',()=>{const p=s.peer;if(!p||s.freq||s.u.friends[p.u.id]||s.n<10)return;s.freq=true;p.emit('friendReq')});
 on('friendAns',ok=>{const p=s.peer;if(!p||!p.freq)return;p.freq=false;if(ok!==true)return p.emit('note','fno');
  const at=Date.now();s.u.friends[p.u.id]={av:p.u.av,at};p.u.friends[s.u.id]={av:s.u.av,at};save();s.emit('note','fyes');p.emit('note','fyes')});
 on('list',()=>list(s));
 on('seen',id=>{if(s.peer&&Number.isInteger(id))s.peer.emit('seen',id)});
 on('songs',()=>s.emit('songs',admin.songs()));
 on('musicAsk',id=>{const x=admin.songs().find(e=>e.id===id),now=Date.now();if(!s.peer||!x||now-(s.lastAsk||0)<5000)return;s.lastAsk=now;s.offer=id;s.peer.emit('musicAsk',x)});
 on('musicAns',ok=>{const p=s.peer;if(!p||!p.offer)return;const x=admin.songs().find(e=>e.id===p.offer);p.offer=null;
  if(ok!==true||!x)return p.emit('note','mno');s.together=p.together=true;s.emit('musicPlay',x);p.emit('musicPlay',x)});
 on('musicCtl',(play,at)=>{if(s.peer&&s.together&&Number.isFinite(at))s.peer.emit('musicCtl',play===true,at)});
 on('musicStop',()=>{if(s.peer&&s.together){s.together=s.peer.together=false;s.peer.emit('note','mend');s.peer.emit('musicEnd')}});
 on('check',(code,cb)=>{if(typeof cb==='function')cb(typeof code==='string'&&Object.hasOwn(db,code))});
 on('unfriend',id=>{if(!s.u.friends[id])return;delete s.u.friends[id];for(const u of Object.values(db))if(u.id===id)delete u.friends[s.u.id];save();list(s)});
 on('unblock',id=>{delete s.u.blocked[id];save();list(s)});
 on('invite',id=>{const f=live.get(id);if(!s.u.friends[id]||!f||blocked(s,f))return s.emit('note','off');
  if(Date.now()-(s.invAt||0)<10000)return;s.invAt=Date.now();s.invited=id;f.emit('invite',s.u.id,s.u.av);s.emit('note','invsent')});
 on('inviteAns',(id,ok)=>{const f=live.get(id);if(!f||f.invited!==s.u.id)return s.emit('note','off');f.invited=null;
  if(ok!==true)return f.emit('note','invno');leave(s);leave(f);pair(f,s)});
 on('stop',()=>leave(s));
 on('picAsk',()=>{if(s.peer&&!admin.cfg().photo)return s.emit('note','pdis');if(s.peer&&!s.picAsked&&!s.pic){s.picAsked=true;s.peer.emit('picAsk')}});
 on('picAns',ok=>{const p=s.peer;if(!p||!p.picAsked)return;p.picAsked=false;s.pic=p.pic=ok===true;p.emit('picAns',s.pic);if(s.pic)s.emit('picAns',true)});
 on('pic',buf=>{const now=Date.now();if(!s.peer||!s.pic||!Buffer.isBuffer(buf)||buf.length>500000||buf[0]!==255||buf[1]!==216||now-(s.lastPic||0)<5000)return;
  s.lastPic=now;if(!admin.cfg().photo)return;note(s,{from:s.u.id,text:'[photo]',type:'image/jpeg',media:buf.toString('base64')});s.peer.emit('pic',buf);s.emit('picSent',buf)});
 on('block',reason=>{const last=s.peer?{p:s.peer,log:s.log}:reason&&s.last;if(!last||!last.p.u)return;const p=last.p;s.last=null;const at=Date.now();
  s.u.blocked[p.u.id]={av:p.u.av,at};delete s.u.friends[p.u.id];delete p.u.friends[s.u.id];save();
  if(reason){admin.report({reason:String(reason).slice(0,40),reported:p.u.id,reporter:s.u.id,log:last.log.map(x=>({...x}))});
   p.reporters=p.reporters||new Set();p.reporters.add(ip(s));
   if(p.reporters.size>=3){bans.set(ip(p),Date.now()+864e5);p.emit('banned');leave(p);return p.disconnect()}}
  if(s.peer===p)leave(s);list(s)});
 s.on('disconnect',()=>{leave(s);if(s.u&&live.get(s.u.id)===s){live.delete(s.u.id);presence(s)}online()});
});
srv.listen(process.env.PORT||3000,()=>console.log('Running'));
