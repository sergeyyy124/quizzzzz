const express=require('express'),http=require('http'),fs=require('fs'),os=require('os'),crypto=require('crypto'),QR=require('qrcode');
const bank=require('./questions'),app=express(),srv=http.createServer(app),io=new(require('socket.io').Server)(srv);
const PORT=process.env.PORT||3000,FAST=+process.env.FAST||1,FILE=__dirname+'/rooms.json';
const ip=Object.values(os.networkInterfaces()).flat().find(i=>i.family==='IPv4'&&!i.internal)?.address||'localhost';
const BASE=process.env.PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||`http://${ip}:${PORT}`;
for(const f of ['index.html','play.html','style.css','host.js','play.js'])app.get(f==='index.html'?['/','/index.html']:'/'+f,(q,res)=>res.sendFile(__dirname+'/'+f));
const R=[{name:'Разминка',pts:100,sec:25},{name:'Начинаем думать',pts:200,sec:30},{name:'Интеллектуальный вызов',pts:300,sec:35},{name:'Финал',pts:500,sec:20}];
let rooms={};try{rooms=JSON.parse(fs.readFileSync(FILE))}catch{}
const timers={},id=()=>crypto.randomBytes(8).toString('hex'),mix=a=>a.map(v=>[Math.random(),v]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const save=()=>fs.writeFileSync(FILE,JSON.stringify(rooms));
function view(r,p){
 const q=r.q,show=r.phase==='reveal';
 const s={code:r.code,phase:r.phase,paused:r.paused,left:r.paused?r.left:Math.max(0,r.end-Date.now()),dur:r.dur,
  round:r.ri+1,roundName:R[r.ri].name,pts:R[r.ri].pts,n:r.n,total:r.list?.length||40,
  q:q&&['question','suspense','reveal'].includes(r.phase)?{text:q.text,cat:q.cat,opts:q.opts}:null,correct:show?q.c:null,
  players:r.players.map(x=>({id:x.id,name:x.name,score:x.score,prev:x.prev,online:x.online,answered:x.ans!=null,gain:show?x.gain:0}))};
 if(p)s.me={id:p.id,name:p.name,score:p.score,ans:p.ans,right:show?p.ans===q.c:null,gain:show?p.gain:0};
 else{s.url=`${BASE}/play.html?room=${r.code}`;s.qr=r.qr}
 return s;
}
function send(r){
 io.to('h'+r.code).emit('state',view(r));
 r.players.forEach(p=>io.to(p.id).emit('state',view(r,p)));save();
}
function go(r,phase,sec){
 clearTimeout(timers[r.code]);r.phase=phase;r.paused=false;r.dur=sec*1000/FAST;r.end=Date.now()+r.dur;
 if(sec)timers[r.code]=setTimeout(()=>next(r),r.dur);send(r);
}
function ask(r){
 const x=r.list[r.n],o=mix(x.q.slice(2));r.ri=x.ri;r.q={cat:x.q[0],text:x.q[1],opts:o,c:o.indexOf(x.q[2])};
 r.players.forEach(p=>{p.ans=null;p.gain=0});go(r,'question',R[x.ri].sec);
}
function next(r){
 if(r.phase==='intro'||r.phase==='countdown')return r.phase==='countdown'?go(r,'intro',5):ask(r);
 if(r.phase==='question')return go(r,'suspense',3);
 if(r.phase==='suspense'){r.players.forEach(p=>{p.prev=p.score;p.gain=p.ans===r.q.c?R[r.ri].pts:0;p.score+=p.gain});return go(r,'reveal',9)}
 if(r.phase==='reveal'){r.n++;if(!r.list[r.n])return go(r,'final',0);
  if(r.list[r.n].ri!==r.ri)return go(r,'board',20);return ask(r)}
 if(r.phase==='board'){r.ri=r.list[r.n].ri;return go(r,'intro',6)}
}
function start(r){
 r.list=bank.flatMap((b,ri)=>mix(b).map(q=>({q,ri})));r.n=0;r.ri=0;r.q=null;
 r.players.forEach(p=>{p.score=p.prev=p.gain=0;p.ans=null});go(r,'countdown',4);
}
io.on('connection',s=>{
 let code,pid,host=false;
 const room=()=>rooms[code],hostJoin=(r,cb)=>{code=r.code;host=true;s.join('h'+code);cb({code,token:r.token});s.emit('state',view(r))};
 s.on('create',async(_,cb)=>{let c;do c=String(crypto.randomInt(1000,10000));while(rooms[c]);
  const r=rooms[c]={code:c,token:id(),players:[],phase:'lobby',ri:0,n:0,end:0,qr:await QR.toDataURL(`${BASE}/play.html?room=${c}`,{width:600,margin:1})};hostJoin(r,cb);save()});
 s.on('resume',(d,cb)=>{const r=rooms[d?.code];r&&r.token===d.token?hostJoin(r,cb):cb({error:'Комната не найдена'})});
 s.on('join',(d,cb)=>{const r=rooms[d?.code];if(!r)return cb({error:'Нет комнаты с таким кодом'});
  let p=r.players.find(x=>x.token===d.token);
  if(!p){const name=String(d.name||'').trim().slice(0,16);
   if(!name)return cb({error:'Введите имя'});if(r.phase!=='lobby')return cb({error:'Шоу уже началось'});
   if(r.players.length>=5)return cb({error:'В комнате уже 5 игроков'});
   if(r.players.some(x=>x.name.toLowerCase()===name.toLowerCase()))return cb({error:'Это имя занято'});
   p={id:id(),token:id(),name,score:0,prev:0,gain:0,ans:null};r.players.push(p)}
  code=r.code;pid=p.id;p.online=true;s.join(pid);cb({token:p.token});send(r)});
 s.on('answer',(d,cb=()=>{})=>{const r=room(),p=r?.players.find(x=>x.id===pid),i=d?.i;
  if(!p||r.phase!=='question'||r.paused||Date.now()>r.end||d.n!==r.n||p.ans!=null||![0,1,2,3].includes(i))return cb({ok:false});
  p.ans=i;cb({ok:true});r.players.every(x=>x.ans!=null)?next(r):send(r)});
 s.on('host',(d)=>{const r=room();if(!host||!r)return;
  if(d.a==='start'&&r.phase==='lobby'&&r.players.length)start(r);
  if(d.a==='again'&&r.phase==='final')start(r);
  if(d.a==='kick'&&r.phase==='lobby'){io.to(d.id).emit('kicked');r.players=r.players.filter(p=>p.id!==d.id);send(r)}
  if(d.a==='end'&&!['lobby','final'].includes(r.phase))go(r,'final',0);
  if(d.a==='pause'&&!['lobby','final'].includes(r.phase)){
   if(r.paused){r.paused=false;r.end=Date.now()+r.left;timers[code]=setTimeout(()=>next(r),r.left)}
   else{r.paused=true;r.left=Math.max(0,r.end-Date.now());clearTimeout(timers[code])}send(r)}});
 s.on('disconnect',()=>{const r=room(),p=r?.players.find(x=>x.id===pid);if(p){p.online=!!io.sockets.adapter.rooms.get(pid);send(r)}});
});
// восстановление комнат после перезапуска: игра встаёт на паузу
for(const r of Object.values(rooms)){r.players.forEach(p=>p.online=false);if(!['lobby','final'].includes(r.phase)&&!r.paused){r.paused=true;r.left=Math.max(1000,r.end-Date.now())}}
srv.listen(PORT,()=>console.log(`FAMILY QUIZ\nЭкран ведущего: http://localhost:${PORT}\nТелефоны: ${BASE}/play.html`));
