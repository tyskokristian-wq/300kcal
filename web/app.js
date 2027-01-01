'use strict';
{
// ---------- Программа ----------
const WORK=45, REST=15, LONG=30;          // секунды: упражнение, отдых, отдых каждые 10 минут
const up={t:[0,.93,0],h:2.15,w:1.25,el:6}, dn={t:[0,.36,0],h:1.15,w:1.95,el:13,az:52};
// met — интенсивность по Compendium of Physical Activities 2024 (усреднённо за подход вместе с коротким отдыхом)
const EX={
  march:{n:'Марш с высоким коленом',m:'разминка, бёдра, пресс',c:'Колено до уровня бедра, спина ровная',met:5,cam:{...up,az:35}},
  jack:{n:'Джампинг-джек',m:'всё тело, икры',c:'Приземляйся мягко, на носки',met:7.5,cam:{...up,az:14,t:[0,1.0,0],h:2.35,w:1.5}},
  squat:{n:'Приседания',m:'бёдра, ягодицы',c:'Таз назад, пятки не отрывай',met:6.5,cam:{...up,az:52}},
  knees:{n:'Бег, колени вверх',m:'ноги, пресс, сердце',c:'Колени высоко, работай руками',met:7.5,cam:{...up,az:42}},
  pushup:{n:'Отжимания',m:'грудь, плечи, трицепс',c:'Тело в одну линию. Тяжело — с колен',met:6.5,cam:{...dn}},
  box:{n:'Бой с тенью',m:'плечи, руки, корпус',c:'Бей с поворотом корпуса, руки у лица',met:7.5,cam:{...up,az:32}},
  climb:{n:'Скалолаз',m:'пресс, плечи, ноги',c:'Таз не задирай, колено к груди',met:9,cam:{...dn}},
  kicks:{n:'Бег с захлёстом',m:'задняя часть бедра, икры',c:'Пяткой к ягодице, темп ровный',met:7.5,cam:{...up,az:60}},
  step:{n:'Зашагивания на стул',m:'бёдра, ягодицы',c:'Стул спинкой к стене, ставь всю стопу',met:7.3,cam:{t:[0,1.08,.2],h:2.6,w:1.5,el:7,az:58},chair:{z:.5,dir:-1}},
  skate:{n:'Конькобежец',m:'ягодицы, баланс',c:'Прыжок вбок, мягко на одну ногу',met:7.5,cam:{...up,az:10,w:1.75}},
  lunge:{n:'Выпады назад',m:'бёдра, ягодицы',c:'Колено почти касается пола',met:6.5,cam:{...up,az:58,t:[0,.92,-.15]}},
  jump:{n:'Выпрыгивания',m:'ноги, взрывная сила',c:'Приземляйся сразу в присед',met:9,cam:{...up,az:40,t:[0,1.02,0],h:2.45}},
  burpee:{n:'Бёрпи',m:'всё тело',c:'Присед, упор лёжа, прыжок вверх',met:9,cam:{t:[0,1.08,-.1],h:2.75,w:1.9,el:7,az:58}},
  bike:{n:'Велосипед',m:'пресс, косые мышцы',c:'Локоть к колену, поясница прижата',met:3.8,cam:{...dn,t:[0,.36,.08]}},
  twist:{n:'Колено к локтю',m:'косые мышцы, бёдра',c:'Скручивай корпус, не тяни шею',met:7.5,cam:{...up,az:25}},
  super:{n:'Супермен',m:'спина, поясница',c:'Руки и ноги вверх, взгляд в пол',met:3.8,cam:{...dn,t:[0,.3,.06],w:2.1}},
  dips:{n:'Обратные отжимания',m:'трицепс, плечи',c:'Стул к стене, локти строго назад',met:6.5,cam:{t:[0,.56,.25],h:1.5,w:1.5,el:8,az:58},chair:{z:-.2,dir:1}},
  bridge:{n:'Ягодичный мост',m:'ягодицы, бёдра',c:'Наверху сожми ягодицы',met:3.8,cam:{...dn,t:[0,.3,0]}},
  pjack:{n:'Планка-джек',m:'пресс, плечи, бёдра',c:'Ноги врозь прыжком, таз на месте',met:9,cam:{...dn,az:40}},
  shuffle:{n:'Шаги с касанием пола',m:'ноги, выносливость',c:'Два шага в сторону, рукой к полу',met:7.5,cam:{...up,az:10,w:1.75}},
  sprint:{n:'Спринт на месте',m:'ноги, сердце',c:'Последний рывок, быстрее',met:9,cam:{...up,az:42}}
};
const PLAN=[
  ['Разогрев',[['march',2],['jack',3],['squat',2],['knees',3]]],
  ['Верх тела',[['pushup',3],['box',3],['climb',2],['kicks',2]]],
  ['Ноги',[['step',3],['skate',2],['lunge',2],['jump',3]]],
  ['Корпус',[['burpee',3],['bike',2],['twist',3],['super',2]]],
  ['Финиш',[['dips',2],['bridge',2],['pjack',2],['shuffle',2],['sprint',2]]]];
// расписание: подход → отдых → подход …; kg-независимые «минуты×MET» в e
const SEG=[];{let t=0;const add=s=>{s.t0=t;t+=s.d;s.t1=t;SEG.push(s)};
  const all=PLAN.flatMap(([b,l],bi)=>l.flatMap(([id,n])=>Array.from({length:n},(_,i)=>({id,b:bi,set:i+1,sets:n}))));
  all.forEach((s,i)=>{const cost=EX[s.id].met*(WORK+REST)/60,nx=all[i+1];add({k:'work',d:WORK,...s,e:cost*.85});
    if(nx){const long=nx.b!==s.b;add({k:'rest',d:long?LONG:REST,long,b:s.b,next:nx,prev:s,e:cost*.15+(long?2*(LONG-REST)/60:0)})}})}
const TOTAL=SEG[SEG.length-1].t1, UNITS=SEG.reduce((a,s)=>a+s.e,0);
const KCAL=kg=>3.5*kg/200;                // ккал в минуту на 1 MET
const unitsAt=t=>{let u=0;for(const s of SEG){if(t>=s.t1)u+=s.e;else{if(t>s.t0)u+=s.e*(t-s.t0)/s.d;break}}return u};
const segAt=t=>{for(let i=0;i<SEG.length;i++)if(t<SEG[i].t1)return i;return SEG.length-1};

// ---------- Состояние ----------
const $=id=>document.getElementById(id), root=document.body;
const KEY='cardio50';
const S={mode:'start',t:0,burn:0,kg:50,prep:0,snd:true,tv:false,vids:[]};   // start | prep | run | pause | done
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({t:S.t,burn:S.burn,kg:S.kg,snd:S.snd,tv:S.tv,vids:S.vids,at:Date.now(),on:S.mode!=='start'&&S.mode!=='done'}))}catch{}};
const fmt=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const sets=(a,b)=>`подход ${a} из ${b}`;

// ---------- Звук ----------
let ac=null;
const beep=(f,d=.12,v=.25,w=0)=>{if(!S.snd||!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+w;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d+.02)};
// в приложении для Android голос и яркость экрана даёт сама система (см. MainActivity)
const APP=window.AndroidApp;
const say=x=>{if(!S.snd)return;tvQuiet();if(APP)return APP.say(x);if(!('speechSynthesis'in window))return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(x);u.lang='ru-RU';u.rate=1.05;speechSynthesis.speak(u)}catch{}};
// ---------- Экран не гаснет ----------
let lock=null;
const awake=async()=>{if(APP){APP.awake(true);$('dim').hidden=true;return}let ok=false;try{if('wakeLock'in navigator){lock=await navigator.wakeLock.request('screen');ok=true}}catch{}$('dim').hidden=ok};
const sleep=()=>{if(APP)return APP.awake(false);try{lock&&lock.release()}catch{}lock=null};

// ---------- Управление ----------
function begin(resume){try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}
  if(!resume){S.t=0;S.burn=0}S.mode='prep';S.prep=5;awake();say('Приготовься');cue=-1;paint()}
function toggle(){if(S.mode==='run'){S.mode='pause';tvCall('pause');say('Пауза');sleep()}else if(S.mode==='pause'){S.mode='run';tvCall('play');awake()}else if(S.mode==='prep'){S.prep=0}save();paint()}
function skip(d){if(!['run','pause','prep'].includes(S.mode))return;const i=segAt(S.t),s=SEG[i];
  if(d>0){if(i===SEG.length-1)return finish();S.t=s.t1+.001}else S.t=(S.t-s.t0>3||!i)?s.t0:SEG[i-1].t0;cue=-1;save();paint()}
function finish(){S.mode='done';S.t=Math.min(S.t,TOTAL);sleep();beep(660,.2);beep(880,.2,.25,.18);beep(1320,.5,.25,.36);say(`Тренировка закончена. Сожжено примерно ${Math.round(S.burn)} килокалорий`);save();paint()}
let cue=-1,lastSeg=-1;
function advance(dt){
  if(S.mode==='prep'){const a=Math.ceil(S.prep);S.prep-=dt;if(S.prep<=0){S.mode='run';beep(1046,.35,.3)}else if(Math.ceil(S.prep)!==a&&S.prep<3)beep(523);return}
  if(S.mode!=='run')return;
  const t=Math.min(TOTAL,S.t+dt);S.burn+=(unitsAt(t)-unitsAt(S.t))*KCAL(S.kg);S.t=t;
  if(t>=TOTAL)return finish();
  const i=segAt(t),s=SEG[i],left=s.t1-t;
  if(i!==lastSeg){if(lastSeg>=0){if(s.k==='work')beep(1046,.35,.3);else{beep(784,.15);beep(587,.3,.25,.14);say(s.long?`Отдых тридцать секунд. Сожжено ${Math.round(S.burn)} килокалорий`:'Отдых')}}lastSeg=i;cue=-1;save()}
  const c=Math.ceil(left);
  if(c!==cue){if(c<=3&&c>0)beep(523);if(s.k==='rest'&&c===8&&s.next.set===1)say('Дальше: '+EX[s.next.id].n);cue=c}
}

// ---------- Видео на пол-экрана: случайные ролики VK, ссылки добавляет сам человек ----------
// плеер: https://dev.vk.ru/ru/widgets/video
const TV={f:null,p:null,bag:[],bad:0,api:null,q:0};
const vkApi=()=>TV.api||(TV.api=new Promise((ok,no)=>{const e=document.createElement('script');e.src='https://vk.ru/js/api/videoplayer.js';e.onload=()=>ok(window.VK);e.onerror=()=>{TV.api=null;no()};document.head.append(e)}));
function tvNext(){
  if(!TV.bag.length){TV.bag=[...S.vids];for(let i=TV.bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[TV.bag[i],TV.bag[j]]=[TV.bag[j],TV.bag[i]]}}
  const[o,id]=TV.bag.pop().split('_'),f=document.createElement('iframe');f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';f.title='Видео';
  f.src=`https://vk.ru/video_ext.php?oid=${o}&id=${id}&hd=2&autoplay=1&js_api=1`;TV.f&&TV.f.remove();TV.f=f;TV.p=null;$('scr').append(f);
  vkApi().then(VK=>{if(TV.f!==f)return;const pl=VK.VideoPlayer(f),E=VK.VideoPlayer.Events||{};TV.p=pl;
    pl.on(E.STARTED||'started',()=>{TV.bad=0});pl.on(E.ENDED||'ended',()=>{if(TV.f===f)tvNext()});pl.on(E.ERROR||'error',()=>{if(TV.f===f&&++TV.bad<4)tvNext()})}).catch(()=>{})}
const tvCall=(m,...a)=>{try{TV.p&&TV.p[m]&&TV.p[m](...a)}catch{}};
const tvQuiet=()=>{if(!TV.p)return;tvCall('setVolume',.3);clearTimeout(TV.q);TV.q=setTimeout(()=>tvCall('setVolume',1),3500)};   // голос тренера слышно поверх ролика
function tvSync(){const on=S.tv&&S.vids.length>0&&['prep','run','pause'].includes(S.mode);if(on===!!TV.f)return;root.dataset.tv=on?'on':'off';$('tvb').setAttribute('aria-pressed',on);
  if(on){TV.bad=0;tvNext()}else{TV.f.remove();TV.f=TV.p=null}}
function tvUI(){const n=S.vids.length;$('tvsw').setAttribute('aria-checked',S.tv);$('tvn').textContent=n?`Роликов: ${n}. Нажми, чтобы изменить`:'Нажми и добавь ролики из VK Видео';$('cnt').textContent=n?`Добавлено роликов: ${n}`:'Пока ничего не добавлено';$('clr').hidden=!n}
function addVideos(t){const was=S.vids.length;for(const m of String(t).matchAll(/(?:video|clip)(-?\d+)_(\d+)/g)){const v=m[1]+'_'+m[2];if(!S.vids.includes(v)){S.vids.push(v);TV.bag=[]}}
  const k=S.vids.length-was;if(k)S.tv=true;tvUI();save();paint();return k}
window.addVideos=t=>{const k=addVideos(t);$('res').textContent=k?'Ролик добавлен':'В этой ссылке нет ролика VK или он уже добавлен';if(!$('vids').open)$('vids').showModal()};

// ---------- Отрисовка текста ----------
const tx=(id,v)=>{const e=$(id);if(e.textContent!==v)e.textContent=v};
function paint(){
  const i=segAt(S.t),s=SEG[i],m=S.mode,rest=m==='prep'||(m!=='start'&&m!=='done'&&s.k==='rest');
  root.dataset.mode=m==='pause'||m==='run'||m==='prep'?(rest?'rest':'work'):m;root.dataset.paused=m==='pause';
  const yellow=root.dataset.mode==='rest'||root.dataset.mode==='done';if(APP&&paint.y!==yellow){paint.y=yellow;APP.bars(yellow)}
  const pct=S.t/TOTAL*100;
  PLAN.forEach((_,b)=>{const g=SEG.filter(x=>x.b===b),a=g[0].t0,z=g[g.length-1].t1;$('bar'+b).style.width=Math.max(0,Math.min(1,(S.t-a)/(z-a)))*100+'%'});
  tx('kcal',String(Math.round(S.burn)));tx('past',fmt(S.t));tx('left',fmt(TOTAL-S.t));tx('pct',Math.floor(pct+1e-6)+'%');
  if(m==='start'||m==='done')tvSync();
  if(m==='start'){const k=Math.round(UNITS*KCAL(S.kg));tx('kg',S.kg+' кг');tx('est','≈ '+k+' ккал');return}
  if(m==='done'){tx('fk',String(Math.round(S.burn)));tx('ft',`ккал примерно за ${fmt(S.t)}`);return}
  const e=s.k==='work'?s:s.next;
  if(m==='prep'){tx('ttl','Приготовься');tx('sub',`Первое: ${EX[e.id].n}`);if(S.t>0)tx('sub',`Дальше: ${EX[e.id].n}`);tx('num',String(Math.max(1,Math.ceil(S.prep))));tx('tip',e.id==='step'||e.id==='dips'?'Поставь стул спинкой к стене':'Встань так, чтобы видеть экран')}
  else if(s.k==='work'){tx('ttl',EX[e.id].n);tx('sub',sets(e.set,e.sets)+' · '+EX[e.id].m);tx('num',String(Math.ceil(s.t1-S.t)));tx('tip',EX[e.id].c)}
  else{const ch=EX[e.id].chair&&e.set===1;tx('ttl',s.long?'Большой отдых':'Отдых');tx('sub',`Дальше: ${EX[e.id].n}, ${sets(e.set,e.sets)}`);tx('num',String(Math.ceil(s.t1-S.t)));tx('tip',ch?'Поставь стул спинкой к стене':s.long?'Стой, ходи, пей воду':'Дыши глубоко')}
  $('play').setAttribute('aria-label',m==='pause'?'Продолжить':'Пауза');tvSync();
}

// ---------- 3D ----------
const cv=$('cv');let E=null,spin=0,drag=null,look={wall:[.13,.27,.88],floor:[.10,.22,.76],mat:[.99,.80,.18]},scene='',fade=0,blinkAt=2,box=null;
const PAL={work:{wall:[.13,.27,.88],floor:[.10,.22,.76],mat:[.99,.80,.18]},rest:{wall:[1,.81,.20],floor:[.965,.745,.125],mat:[.13,.27,.88]}};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function measure(){const d=Math.min(devicePixelRatio||1,2),r=cv.getBoundingClientRect(),a=$('stage').getBoundingClientRect();cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);
  box=[(a.left-r.left)/r.width,(a.top-r.top)/r.height,(a.right-r.left)/r.width,(a.bottom-r.top)/r.height]}
const TOUR=['jack','squat','box','burpee','lunge','pushup','skate','climb'];
function pick(now){ // что показывает тренер сейчас
  if(S.mode==='start'){const k=Math.floor(now/5)%TOUR.length;return[TOUR[k],now%5]}
  if(S.mode==='done')return['pant',now];
  const s=SEG[segAt(S.t)];if(S.mode==='prep')return[(s.k==='work'?s:s.next).id,now];
  if(s.k==='work')return[s.id,S.t-s.t0];
  const show=s.next.set===1?(s.long?10:8):0;return s.t1-S.t<show?[s.next.id,show-(s.t1-S.t)]:[s.long&&S.t-s.t0>12?'idle':'pant',S.t-s.t0]}
let last=0,acc=0,slow=0;
function frame(ms){requestAnimationFrame(frame);const now=ms/1000;let dt=last?now-last:0;last=now;
  if(dt>90){if(S.mode==='run'){S.mode='pause';sleep()}dt=0}   // надолго свернул — ставим на паузу
  advance(dt);acc+=dt;if(acc>.1||dt>.5){acc=0;paint()}
  if(now-(frame.sv||0)>5){frame.sv=now;if(S.mode==='run')save()}
  if(!E||!box)return;
  const[id,t]=pick(now),ex=EX[id],cam=ex?ex.cam:{...up,az:16,el:5};
  if(scene!==id){scene=id;fade=1}fade=Math.max(0,fade-dt*4.5);cv.style.opacity=String(1-fade*.85);
  const tgt=root.dataset.mode==='rest'||root.dataset.mode==='done'?PAL.rest:PAL.work,k=1-Math.exp(-dt*9);for(const n in look)look[n]=look[n].map((v,i)=>v+(tgt[n][i]-v)*k);
  if(!drag)spin*=Math.exp(-dt*.8);
  if(now>blinkAt+.16)blinkAt=now+1.8+Math.random()*3;const b=now<blinkAt?1:Math.abs((now-blinkAt)/.08-1);
  const fl=ex&&ex.cam.h<1.3;
  E.draw(MOVES[id](Math.max(0,t)),{cam:{...cam,az:cam.az+spin+(calm?0:Math.sin(now*.35)*6)},...look,view:box,chair:ex&&ex.chair,blink:b,sweat:S.mode==='start'?0:Math.min(1,S.t/TOTAL*1.3),matRect:[0,fl?0:0,.36,1.02]});
}

// ---------- Разметка списка и события ----------
$('bars').innerHTML=PLAN.map((_,i)=>`<i><b id="bar${i}"></b></i>`).join('');
$('plan').innerHTML=PLAN.map(([n,l])=>`<section><h3>${n}</h3><ul>${l.map(([id,c])=>`<li><span>${EX[id].n}<small>${EX[id].m}</small></span><em>${c} × ${WORK} с</em></li>`).join('')}</ul></section>`).join('');
$('go').onclick=()=>begin(false);$('cont').onclick=()=>begin(true);$('again').onclick=()=>{S.mode='start';S.t=0;S.burn=0;$('cont').hidden=true;save();paint()};
$('play').onclick=toggle;$('next').onclick=()=>skip(1);$('prev').onclick=()=>skip(-1);
const snd=()=>{$('snd').setAttribute('aria-pressed',S.snd);$('snd').setAttribute('aria-label',S.snd?'Выключить звук':'Включить звук')};
$('snd').onclick=()=>{S.snd=!S.snd;if(!S.snd)APP?APP.hush():window.speechSynthesis?.cancel();snd();save()};
const kg=d=>{S.kg=Math.max(35,Math.min(150,S.kg+d));save();paint()};$('minus').onclick=()=>kg(-1);$('plus').onclick=()=>kg(1);
const dlg=$('list');for(const b of document.querySelectorAll('[data-list]'))b.onclick=()=>dlg.showModal();$('close').onclick=()=>dlg.close();dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
addEventListener('keydown',e=>{if(dlg.open||vd.open||e.target.closest('button,textarea'))return;if(e.code==='Space'){e.preventDefault();S.mode==='start'?begin(false):toggle()}if(e.code==='ArrowRight')skip(1);if(e.code==='ArrowLeft')skip(-1)});
if(APP)root.classList.add('app');const vd=$('vids'),openV=()=>{$('res').textContent='';tvUI();vd.showModal()};
$('tvrow').onclick=openV;$('vx').onclick=()=>vd.close();vd.onclick=e=>{if(e.target===vd)vd.close()};
const flip=()=>{if(!S.vids.length)return openV();S.tv=!S.tv;tvUI();save();paint()};$('tvsw').onclick=flip;$('tvb').onclick=flip;$('tvx').onclick=flip;$('tvnext').onclick=()=>{TV.bad=0;tvNext()};
$('add').onclick=()=>{const k=addVideos($('links').value);$('res').textContent=k?`Добавлено: ${k}`:'Не нашёл здесь новых ссылок на ролики VK';if(k)$('links').value=''};
$('clr').onclick=()=>{S.vids=[];S.tv=false;TV.bag=[];tvUI();save();paint()};
const st=$('stage');st.onpointerdown=e=>{drag=[e.clientX,spin];st.setPointerCapture(e.pointerId)};st.onpointermove=e=>{if(drag)spin=drag[1]-(e.clientX-drag[0])*.6};st.onpointerup=st.onpointercancel=()=>drag=null;
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.mode==='run')awake();else if(document.hidden){tvCall('pause');save()}});
const ro=new ResizeObserver(measure);ro.observe(cv);ro.observe($('stage'));

function start(d){
  let o=null;try{o=JSON.parse(localStorage.getItem(KEY)||'null')}catch{}
  if(d&&d.t!=null)o={...d,on:d.mode!=='start'&&d.mode!=='done',at:Date.now()};
  if(o){S.kg=+o.kg||50;S.snd=o.snd!==false;S.vids=(Array.isArray(o.vids)?o.vids:[]).filter(v=>/^-?\d+_\d+$/.test(v));S.tv=!!o.tv&&S.vids.length>0;if(o.on&&o.t>5&&Date.now()-o.at<6*36e5){S.t=Math.min(+o.t,TOTAL-1);S.burn=+o.burn||0;$('cont').hidden=false;$('cont').textContent='Продолжить с '+fmt(S.t)}}
  snd();tvUI();paint();
  try{E=ENGINE(cv)}catch(e){console.error(e)}$('load').textContent=E?'':'На этом устройстве не работает 3D. Таймер и калории работают.';measure();requestAnimationFrame(frame)}
window.claude?.hot?.snapshot?.(()=>({...S}));
if(window.claude?.hot?.ready)window.claude.hot.ready(start);else start(window.claude?.hot?.data);
window.__app={S,SEG,TOTAL,UNITS,KCAL,EX,PLAN,advance,paint,segAt,unitsAt,skip,begin};
// кнопка «Назад» на Android: закрыть список, иначе свернуть приложение
window.appBack=()=>{const d=document.querySelector('dialog[open]');if(d)d.close();return!!d};
}
