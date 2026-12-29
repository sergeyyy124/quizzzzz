const io_=io(),$=document.getElementById('app'),L='ABCD';
const esc=t=>String(t).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
let S,key='',endAt=0,ac,music=true,sfx=true,beat=0,lastSec;
const saved=()=>JSON.parse(localStorage.fqHost||'null');
const got=r=>{if(r.error){localStorage.removeItem('fqHost');S=null;home()}else localStorage.fqHost=JSON.stringify(r)};
io_.on('connect',()=>saved()?io_.emit('resume',saved(),got):home());
function home(){$.innerHTML=`<h1 class="logo">FAMILY QUIZ</h1><p>Семейное интеллектуальное шоу до 5 игроков</p><p style="margin-top:6vh"><button class="main" onclick="create()">Создать игру</button></p>`}
function create(){audio();io_.emit('create',0,got)}
function cmd(a,id){audio();io_.emit('host',{a,id})}
function fresh(){localStorage.removeItem('fqHost');location.reload()}
// звук синтезируется в браузере, файлы не нужны
function audio(){ac||=new AudioContext();ac.resume()}
function tone(f,d=.2,v=.15,t=0,type='sine'){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+d)}
setInterval(()=>{if(!music||!S||S.paused||['lobby','final','reveal'].includes(S.phase))return;const fin=S.round===4;
 if(beat++%(fin?1:2)===0)tone((fin?[110,110,131,104]:[131,165,196,165])[beat>>1&3],.4,.05,0,'triangle')},300);
function draw(){
 const s=S,ctl=`<div><button onclick="music=!music;draw()">Музыка: ${music?'вкл':'выкл'}</button> <button onclick="sfx=!sfx;draw()">Звуки: ${sfx?'вкл':'выкл'}</button> ${['lobby','final'].includes(s.phase)?'':`<button onclick="cmd('pause')">${s.paused?'Продолжить':'Пауза'}</button> <button onclick="cmd('end')">Завершить</button>`}</div>`;
 const rank=[...s.players].sort((a,b)=>b.score-a.score),old=[...s.players].sort((a,b)=>b.prev-a.prev);
 const table=rank.map((p,i)=>`<div class="row glass" style="animation-delay:${i*.15}s;--from:${(old.findIndex(x=>x.id===p.id)-i)*80||40}px"><span>${i+1}. ${esc(p.name)}</span><b>${p.score}</b></div>`).join('');
 let h=`<div class="top"><span class="logo">FAMILY QUIZ</span>${ctl}</div>`;
 if(s.paused)h+=`<div class="big">Пауза</div>`;
 if(s.phase==='lobby')h+=`<h2 class="big">Наведите камеру на код</h2><img class="qr" src="${s.qr}" alt="QR-код"><div class="big">${s.code}</div><p>${s.url}</p>
  <div class="players">${s.players.map(p=>`<div class="pl glass">${esc(p.name)} <button onclick="cmd('kick','${p.id}')" aria-label="Удалить">✕</button></div>`).join('')||'Ждём игроков…'}</div><p style="margin-top:3vh"><button class="main" onclick="cmd('start')" ${s.players.length?'':'disabled'}>Начать шоу</button></p>`;
 else if(s.phase==='countdown')h+=`<h1 class="logo">Приготовьтесь</h1><div class="big pulse" id="num"></div>`;
 else if(s.phase==='intro')h+=`<h1 class="logo">Раунд ${s.round}</h1><div class="big">${s.roundName}</div><p>${s.pts} баллов за верный ответ</p>`;
 else if(s.phase==='board')h+=`<h2 class="big">Турнирная таблица</h2>${table}`;
 else if(s.phase==='final'){const w=rank.filter(p=>p.score===rank[0]?.score);
  h+=`<h2 class="big">${w.length>1?'Победители':'Победитель'}</h2><h1 class="logo pulse" style="margin:1vh">${w.map(p=>esc(p.name)).join(' и ')}</h1>${table}<p><button class="main" onclick="cmd('again')">Сыграть ещё раз</button> <button onclick="fresh()">Новая комната</button></p>`+
  Array.from({length:60},(_,i)=>`<i class="confetti" style="left:${i*1.7%100}%;background:hsl(${200+i*37%140},95%,65%);animation-delay:${i*.13%3.5}s"></i>`).join('')}
 else h+=`<div class="top" style="margin-top:2vh"><span>Раунд ${s.round}: ${s.roundName}</span><span>${s.q.cat}</span><span>Вопрос ${s.n+1} из ${s.total}</span></div>
  <div class="bar"><i style="width:${(s.n+1)/s.total*100}%"></i></div><div class="question">${esc(s.q.text)}</div>
  <div class="big ${s.phase==='suspense'?'pulse':''}" id="num"></div><div class="bar"><i id="time"></i></div>
  <div class="opts">${s.q.opts.map((o,i)=>`<div class="opt glass ${s.correct==null?'':s.correct===i?'ok':'dim'}" style="animation-delay:${s.phase==='question'?i*.12:0}s"><b>${L[i]}</b>${esc(o)}</div>`).join('')}</div>
  <div class="players">${s.players.map(p=>`<div class="pl glass">${esc(p.name)}<strong>${p.score}</strong><span class="${p.gain?'gain':''}">${p.gain?'+'+p.gain:!p.online?'нет связи':p.answered?'ответ есть':'думает'}</span></div>`).join('')}</div>`;
 $.innerHTML=h;
}
io_.on('state',s=>{const was=S?.phase;S=s;endAt=Date.now()+s.left;
 if(sfx&&was!==s.phase){if(s.phase==='reveal'){const ok=s.players.some(p=>p.gain);(ok?[523,659,784]:[220,165]).forEach((f,i)=>tone(f,.4,.2,i*.12))}
  if(s.phase==='final')[523,659,784,1047,784,1047].forEach((f,i)=>tone(f,.5,.2,i*.18))}
 const k=JSON.stringify({...s,left:0});if(k!==key){key=k;draw()}tick()});
function tick(){if(!S)return;const ms=S.paused?S.left:Math.max(0,endAt-Date.now()),n=document.getElementById('num'),t=document.getElementById('time'),sec=Math.ceil(ms/1000);
 if(n)n.textContent=S.phase==='suspense'?'А правильный ответ…':S.phase==='reveal'?'':sec;
 if(t)t.style.width=(S.phase==='question'?ms/S.dur*100:0)+'%';
 if(sfx&&S.phase==='question'&&!S.paused&&sec<=5&&sec>0&&sec!==lastSec)tone(880,.12,.2);lastSec=sec}
setInterval(tick,100);
document.addEventListener('click',audio);
