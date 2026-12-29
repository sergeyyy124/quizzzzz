const io_=io(),$=document.getElementById('app'),code=new URLSearchParams(location.search).get('room')||'',L='ABCD';
const esc=t=>String(t).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
let S,joined=false;const key=c=>'fq'+c;
function form(err=''){$.innerHTML=`<div class="phone"><h2 class="logo">FAMILY QUIZ</h2><input id="c" inputmode="numeric" placeholder="Код комнаты" value="${esc(code)}"><input id="n" maxlength="16" placeholder="Ваше имя"><button class="main" onclick="join()">Присоединиться</button><p role="alert">${err}</p></div>`}
function join(c=document.getElementById('c').value.trim(),name=document.getElementById('n')?.value){
 io_.emit('join',{code:c,name,token:localStorage[key(c)]},r=>{if(r.error)return form(r.error);localStorage[key(c)]=r.token;joined=c;history.replaceState(0,'','?room='+c)})}
io_.on('connect',()=>{const c=joined||code;localStorage[key(c)]?join(c):form()});
io_.on('disconnect',()=>{if(S)$.insertAdjacentHTML('afterbegin','<p role="alert">Нет связи, переподключаемся…</p>')});
io_.on('kicked',()=>{localStorage.removeItem(key(joined));joined=false;S=null;form('Ведущий удалил вас из комнаты')});
function answer(i){navigator.vibrate?.(30);document.querySelectorAll('.answers button').forEach(b=>b.disabled=true);io_.emit('answer',{i,n:S.n},()=>{})}
io_.on('state',s=>{S=s;const m=s.me,p=s.phase;
 let status={lobby:'Вы в игре! Смотрите на большой экран',countdown:'Шоу начинается',intro:`Раунд ${s.round}: ${s.roundName}`,suspense:'Проверяем ответы…',board:'Таблица на большом экране',final:`Финиш! Ваше место: ${1+s.players.filter(x=>x.score>m.score).length}`}[p]||'';
 if(p==='question')status=m.ans!=null?'Ответ принят!':'Выбирайте ответ';
 if(p==='reveal')status=m.right?`Верно! +${m.gain}`:m.ans==null?'Время вышло':'Неверно';
 if(s.paused)status='Пауза';
 $.innerHTML=`<div class="phone"><div class="top"><b>${esc(m.name)}</b><b>${m.score}</b></div><div class="glass"><h2>${status}</h2></div>
 ${s.q?`<p>${esc(s.q.text)}</p><div class="answers">${s.q.opts.map((o,i)=>`<button class="${m.ans===i?'sel':''}" ${p!=='question'||m.ans!=null||s.paused?'disabled':''} onclick="answer(${i})">${L[i]}. ${esc(o)}</button>`).join('')}</div>`:''}</div>`});
