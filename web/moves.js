// Упражнения: каждое — функция времени t (сек), которая возвращает позу скелета
'use strict';
const MOVES=(()=>{
  const{sin,cos,PI,max,min,abs}=Math,TAU=PI*2;
  const ss=(a,b,x)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
  const mix=(a,b,t)=>Array.isArray(a)?a.map((x,i)=>x+(b[i]-x)*t):a+(b-a)*t;
  const fr=x=>x-Math.floor(x);
  const wave=t=>.5-.5*cos(t*TAU);               // 0→1→0 за период
  const X=(v,s)=>[v[0]*s,v[1],v[2]];
  // ключевые кадры: [[время 0..1, поза], ...] с плавным переходом
  const isA=Array.isArray;
  const blend=(a,b,k)=>{const o={};for(const n of new Set([...Object.keys(a),...Object.keys(b)])){const u=a[n],v=b[n];
    if(u===undefined)o[n]=v;else if(v===undefined)o[n]=u;else if(typeof u==='number')o[n]=u+(v-u)*k;else if(isA(u))o[n]=u.map((x,i)=>x+(v[i]-x)*k);else if(typeof u==='object')o[n]=blend(u,v,k);else o[n]=k<.5?u:v}return o};
  const keys=(K,t,smooth=true)=>{t=fr(t);let i=0;while(i<K.length-1&&t>=K[i+1][0])i++;const a=K[i],b=K[(i+1)%K.length],e=i+1<K.length?b[0]:1;let k=(t-a[0])/(e-a[0]||1);const ez=b[2]||'s';
    k=ez==='o'?1-(1-k)*(1-k):ez==='i'?k*k:ez==='l'?k:k*k*(3-2*k);return blend(a[1],b[1],k)};
  const foot=(s,x,z,o={})=>({b:[s*x,.014+(o.h||0),z],y:o.y==null?6*s:o.y*s,p:o.p||0,...(o.t!=null?{t:o.t}:{}),k:o.k||[s*.12,0,1]});
  const mir=p=>{ // зеркальная поза
    const f=v=>[-v[0],v[1],v[2]],g=v=>v&&[v[0],-v[1],-v[2]],h=a=>{const o={...a};for(const k of['h','e','f','n','a','b','k'])if(o[k])o[k]=f(o[k]);if(o.y!=null)o.y=-o.y;return o};
    return{p:f(p.p),r:g(p.r||[0,0,0]),sp:g(p.sp||[0,0,0]),hd:g(p.hd||[0,0,0]),L:h(p.R),R:h(p.L),fl:h(p.fr),fr:h(p.fl)}};
  const H0=.955;
  const arms=(f)=>({L:f(1),R:f(-1)});
  const low=s=>({h:[s*.235,.925,.06],e:[s*.5,0,-1],c:.25});
  const M={};

  // ---------- отдых: стоит и дышит
  M.idle=t=>{const b=sin(t*2.1),w=sin(t*.55);return{p:[w*.018,H0-.006+b*.002,0],r:[1,w*3,w*1.2],sp:[3-b*1.2,-w*2,-w*1.5],hd:[2+b*.8,w*9,0],
    ...arms(s=>({h:[s*(.262+b*.003),.93+b*.006,.035],e:[s*.6,0,-1],c:.3})),fl:foot(1,.13,.075),fr:foot(-1,.13,.075)}};
  // тяжёлое дыхание, руки на поясе
  M.pant=t=>{const b=sin(t*3.6),w=sin(t*.7);return{p:[w*.015,H0-.012,0],r:[3,w*3,w],sp:[6-b*3,0,-w],hd:[1+b*2,w*12,0],
    ...arms(s=>({h:[s*.178,1.045,.035],e:[s*1,.05,-.55],f:[-s*.55,-.25,.75],n:[-s*.75,-.1,-.6],c:.35,up:.05+b*.03})),fl:foot(1,.15,.075,{y:10}),fr:foot(-1,.15,.075,{y:10})}};

  // ---------- 1 марш с высоким коленом
  M.march=t=>{const p=fr(t/1.15),a=max(0,sin(p*TAU)),b=max(0,-sin(p*TAU)),e=x=>x*x*(3-2*x),A=e(a),B=e(b),w=sin(p*TAU);
    const f=(s,k)=>foot(s,.095+.01*k,.075+.27*k,{h:.43*k,p:18*k,t:0,y:3});
    return{p:[-w*.022,H0+.004-.010*abs(cos(p*TAU)),0],r:[1,w*5,w*1.5],sp:[2,-w*9,-w*1.5],hd:[1,w*3,0],
      L:{h:mix([.245,1.10,-.10],[.20,1.28,.24],.5-.5*w),e:[.5,-.5,-1],c:.75,tw:0},R:{h:mix([-.245,1.10,-.10],[-.20,1.28,.24],.5+.5*w),e:[-.5,-.5,-1],c:.75},fl:f(1,A),fr:f(-1,B)}};
  // ---------- 2 прыжки ноги врозь — руки вверх
  M.jack=t=>{const p=fr(t/1.0),k=ss(0,1,.5-.5*cos(p*TAU)),air=abs(sin(p*TAU)),hop=.055*air*air;const a=-62+k*135,ar=a*PI/180,L=.50;
    return{p:[0,H0-.03-.045*k+hop-.012*(1-air),0],r:[1,0,0],sp:[2,0,0],hd:[0,0,0],
      ...arms(s=>({h:[s*(.172+cos(ar)*L),1.435+sin(ar)*L,.06],e:[s*.2,-.5*cos(ar),-1],f:[s*cos(ar),sin(ar),.05],n:[s*sin(ar),-cos(ar),0].map(v=>v),c:.08})),
      fl:foot(1,.09+.25*k,.07,{h:hop*.95,p:10+22*air,y:10}),fr:foot(-1,.09+.25*k,.07,{h:hop*.95,p:10+22*air,y:10})}};
  // ---------- 3 приседания
  const squat=(k,o={})=>({p:[0,H0-.43*k,-.02-.21*k],r:[2+30*k,0,0],sp:[1+5*k,0,0],hd:[1-24*k,0,0],
    ...arms(s=>({s:'w',h:mix([s*.25,.95,.05],[s*.085,1.12,.50],ss(0,.75,k)),e:[s*.9,-.55,-.4],f:mix([s*.02,-1,.1],[-s*.55,.35,.55],ss(0,.75,k)),n:mix([-s*1,0,0],[-s*.35,-.6,-.35],ss(0,.75,k)),c:.3})),
    fl:foot(1,.175,.11,{y:16,k:[.34,0,1]}),fr:foot(-1,.175,.11,{y:16,k:[-.34,0,1]}),...o});
  M.squat=t=>{const p=fr(t/2.6);const k=p<.45?ss(0,.45,p):p<.52?1:1-ss(.52,.95,p);return squat(k)};
  // ---------- 4 бег с высоким подниманием бедра
  M.knees=t=>{const p=fr(t/.66),w=sin(p*TAU),hop=.045*abs(cos(p*TAU+.0));const e=x=>x*x*(3-2*x),A=e(max(0,w)),B=e(max(0,-w));
    const f=(s,k,o)=>foot(s,.085,.07+.25*k,{h:.47*k+hop*(1-k)*.8,p:20+8*k,t:k>.1?0:undefined,y:2});
    return{p:[0,H0-.018+hop*.7,-.02],r:[-1,w*7,w*1.5],sp:[5,-w*14,0],hd:[0,w*6,0],
      L:{h:mix([.23,1.14,-.13],[.16,1.36,.24],.5-.5*w),e:[.45,-.6,-1],c:.8},R:{h:mix([-.23,1.14,-.13],[-.16,1.36,.24],.5+.5*w),e:[-.45,-.6,-1],c:.8},fl:f(1,A),fr:f(-1,B)}};
  // ---------- упор лёжа: голова к +z, ступни сзади
  const plank=(o={})=>{const d=o.d||0,hip=o.hip||0; // d: 0 вверху, 1 внизу
    const sh=.572-.385*d,az=-.89,ay=.127,an=Math.asin((sh-ay)/1.357),ca=cos(an),sa=sin(an),deg=an*180/PI;
    const pv=[0,ay+.884*sa+hip,az+.884*ca-hip*.3];
    const H=(s)=>({s:'w',h:[s*(o.hw||.25),.034,az+1.357*ca+.03+(o.hz||0)],e:[s*(o.eo==null?.75:o.eo),.35,-1],f:[s*.10,-.02,1],n:[0,-1,0],c:0});
    return{p:pv,r:[90-deg,0,0],sp:[o.sp||-2,0,0],hd:[-22+(o.hd||0),0,0],L:H(1),R:H(-1)}};
  // стопа на носке: пятка вверх, подошва назад
  const onToe=(s,x,z,deg=82,h=0)=>({b:[s*x,.020+h,z],p:deg,y:0,t:min(58,deg),k:[s*.05,-1,.25]});
  // ---------- 5 отжимания
  const push=d=>{const q=plank({d,hw:.27});q.fl=onToe(1,.07,-.95);q.fr=onToe(-1,.07,-.95);return q};
  M.pushup=t=>{const p=fr(t/2.3);const d=p<.45?ss(0,.45,p):p<.5?1:1-ss(.5,.92,p);return push(d)};
  // ---------- 6 бой с тенью
  M.box=t=>{const p=fr(t/1.9),K=(a,b,c,d)=>ss(a,b,p)*(1-ss(c,d,p));const j=K(0,.11,.13,.27),c=K(.24,.36,.39,.54),h=K(.58,.72,.74,.92),b=sin(t*TAU/.475);
    const yaw=-22-10*j+52*c-22*h;
    const g=s=>[s*.085,1.50,.21];
    return{p:[.01*b-.02*h,H0-.065+.010*b,.02*(j+c)],r:[5,-20+18*c-8*h,0],sp:[5,(yaw+22)*.8,0],hd:[2,20-(yaw+22)*.9,0],
      L:{h:mix(mix([.10,1.46,.25],[.03,1.50,.585],j),[.01,1.47,.33],h),e:mix([.45,-1,-.1],[1,-.05,-.2],max(j*.8,h)),f:mix([-.05,.75,.6],mix([0,0,1],[-1,.05,.15],h),max(j,h)),n:mix([-.7,-.1,-.3],[0,-1,0],max(j,h)),c:1},
      R:{h:mix([-.10,1.44,.20],[-.01,1.50,.585],c),e:mix([-.45,-1,-.1],[-1,-.05,-.2],c*.8),f:mix([.05,.75,.6],[0,0,1],c),n:mix([.7,-.1,-.3],[0,-1,0],c),c:1},
      fl:foot(1,.13,.25,{y:-8,p:8+4*b,h:0}),fr:foot(-1,.15,-.17,{y:38,p:22+14*c,k:[-.5,0,1]})}};
  // ---------- 7 скалолаз
  M.climb=t=>{const p=fr(t/.95),w=sin(p*TAU),e=x=>ss(0,1,x),A=e(max(0,w)),B=e(max(0,-w));const q=plank({d:0,hw:.20,hip:.055});
    const f=(s,k)=>{const o=onToe(s,.085,mix(-.95,-.06,k),mix(80,62,k),.02+.085*sin(k*PI)+.03*k);o.k=[s*mix(.05,.35,k),mix(-1,-.35,k),mix(.25,1,k)];o.t=mix(56,20,k);return o};
    q.fl=f(1,A);q.fr=f(-1,B);q.p[1]+=.012*abs(w);q.r[2]=w*2;q.sp=[6,0,0];return q};
  // ---------- 8 бег с захлёстом
  M.kicks=t=>{const p=fr(t/.66),w=sin(p*TAU),hop=.045*abs(cos(p*TAU));const e=x=>x*x*(3-2*x),A=e(max(0,w)),B=e(max(0,-w));
    const f=(s,k)=>{const o=foot(s,.09,.07-.42*k,{h:.52*k+hop*.8*(1-k),p:22+92*k,y:2});o.t=mix(20,4,k);o.k=[s*.05,mix(0,-1,k),mix(1,.45,k)];return o};
    return{p:[0,H0-.018+hop*.7,0],r:[6,w*5,-w*1.5],sp:[5,-w*11,0],hd:[-3,w*5,0],
      L:{h:mix([.23,1.14,-.13],[.16,1.34,.24],.5-.5*w),e:[.45,-.6,-1],c:.8},R:{h:mix([-.23,1.14,-.13],[-.16,1.34,.24],.5+.5*w),e:[-.45,-.6,-1],c:.8},fl:f(1,A),fr:f(-1,B)}};
  // ---------- 9 зашагивания на стул (стул впереди, сиденье на 0.44)
  const CZ=.50,SY=.44;
  const stepHalf=p=>{ // ведёт левая: 0..1
    const a=ss(0,.20,p),up=ss(.20,.42,p),b=ss(.26,.46,p),dn=ss(.58,.80,p),c=ss(.56,.78,p),d=ss(.78,.98,p);
    const y=H0-.01+(SY)*(up-dn)-.02*sin(a*PI)*(1-up),z=-.06+.52*(up-dn);
    const lh=SY*(a-d)+.14*sin(PI*a)*(a<1?1:0)+.10*sin(PI*d)*(d>0&&d<1?1:0),rh=SY*(b-c)+.14*sin(PI*b)*(b<1?1:0)+.10*sin(PI*c)*(c>0&&c<1?1:0);
    return{p:[.015*(a-b),y,z],r:[3+16*up*(1-b)+14*sin(PI*dn)*.6,0,0],sp:[3,0,0],hd:[6,0,0],
      L:{h:mix([.235,1.06,-.06],[.20,1.24,.22],max(0,b-c)*.3+.35*(1-a)+(1-up)*0),e:[.5,-.4,-1],c:.5},R:{h:mix([-.235,1.04,-.04],[-.20,1.28,.24],a*(1-b)*.9+.25),e:[-.5,-.4,-1],c:.5},
      fl:foot(1,.095,mix(.03,CZ+.06,a-d),{h:lh,y:3,p:10*sin(PI*a)+14*sin(PI*d)}),fr:foot(-1,.095,mix(.03,CZ+.06,b-c),{h:rh,y:3,p:26*sin(PI*up)*(1-b)+10*sin(PI*c)})}};
  M.step=t=>{const u=t/2.5,p=fr(u);return Math.floor(u)%2?mir(stepHalf(p)):stepHalf(p)};
  // ---------- 10 конькобежец
  const skateHalf=p=>{const m=ss(0,.55,p),x=mix(-.36,.36,m),air=p<.55?sin(PI*p/.55):0,low=ss(.45,.72,p)*(1-.5*ss(.80,1,p));
    // приземляемся на левую, правая уходит назад накрест
    return{p:[x*.92,H0-.07-.17*low+.085*air,-.05],r:[18+16*low,10*low,-5*low],sp:[9,-12*low,0],hd:[-20,6*low,0],
      L:{h:mix([.30,1.15,-.05],[.33,1.22,-.20],low),e:[.5,0,-1],c:.3},R:{h:mix([-.20,1.15,.15],[.04,1.02,.36],low),e:[-.7,-.3,-.3],c:.3},
      fl:{b:[mix(-.08,.40,m),.014+.12*sin(PI*m),.07],y:4,p:14*air,t:0,k:[.12,0,1]},
      fr:{b:[mix(-.40,.10,m),.02+.10*ss(.3,.6,p)+.02*air,mix(.07,-.44,m)],y:-4,p:56*ss(.05,.5,p),t:26*ss(.05,.5,p),k:[-.1,-.35,1]}}};
  M.skate=t=>{const u=fr(t/1.9),p=fr(u*2),q=blend(mir(skateHalf(1)),skateHalf(p),ss(0,.34,p));return u<.5?q:mir(q)};
  // ---------- 11 выпады назад
  const lunge=k=>({p:[.0,H0-.01-.385*k,-.19*k],r:[3+5*k,0,0],sp:[2,0,0],hd:[-3*k,0,0],
    ...arms(s=>({h:[s*.165,1.055,.055],e:[s*1,.05,-.6],f:[-s*.55,-.25,.75],n:[-s*.75,-.1,-.6],c:.35})),
    fl:foot(1,.10,.17*1,{y:3}),fr:{b:[-.11,.018+.10*sin(PI*min(1,k*1.25))*(k<.8?1:0),mix(.17,-.66,ss(0,.8,k))],y:-3,p:mix(0,62,ss(0,.8,k)),t:mix(0,55,ss(0,.8,k)),k:[-.05,-.55,1]}});
  M.lunge=t=>{const u=t/2.3,p=fr(u),k=p<.46?ss(0,.46,p):1-ss(.52,.97,p),q=lunge(k);return Math.floor(u)%2?mir(q):q};
  // ---------- 12 выпрыгивания из приседа
  M.jump=t=>{const p=fr(t/1.75);const dn=ss(0,.34,p)*(1-ss(.38,.52,p))+.55*ss(.80,.88,p)*(1-ss(.88,1,p)),fl=p>.50&&p<.82?(p-.50)/.32:0,air=4*fl*(1-fl);
    const q=squat(dn*.86),e=ss(.40,.54,p)*(1-ss(.80,.98,p));q.p[1]+=.26*air+.03*e*(air>0?1:0);const h=.26*air;
    q.fl=foot(1,.165,.11,{y:14,k:[.3,0,1],h:h*.98,p:50*min(1,air*2)*(fl>0?1:0)+(fl>0?0:30*e)});q.fr=foot(-1,.165,.11,{y:14,k:[-.3,0,1],h:h*.98,p:q.fl.p});
    for(const[k,s]of[['L',1],['R',-1]]){const a=q[k];a.h=mix(a.h,[s*.27,q.p[1]-.06,-.16],e);a.f=mix(a.f,[s*.15,-1,-.2],e);a.n=mix(a.n,[-s*1,0,0],e);a.e=mix(a.e,[s*.4,0,-1],e)}return q};
  // ---------- 13 бёрпи
  const stand=(o={})=>({p:[0,H0-.01,-.02],r:[2,0,0],sp:[1,0,0],hd:[0,0,0],...arms(s=>({s:'w',h:[s*.26,.93,.03],e:[s*.5,0,-1],f:[0,-1,.1],n:[-s,0,0],c:.2})),fl:foot(1,.13,.08),fr:foot(-1,.13,.08),...o});
  const crouch=()=>{const q={p:[0,.42,-.06],r:[62,0,0],sp:[18,0,0],hd:[-38,0,0],...arms(s=>({s:'w',h:[s*.19,.030,.42],e:[s*.5,.3,-1],f:[s*.05,0,1],n:[0,-1,0],c:0})),fl:foot(1,.15,.10,{p:30,y:10,k:[.45,.3,1]}),fr:foot(-1,.15,.10,{p:30,y:10,k:[-.45,.3,1]})};q.fl.t=q.fr.t=30;return q};
  const bplank=()=>{const q=push(0);const dz=.42-q.L.h[2];for(const a of[q.p,q.L.h,q.R.h,q.fl.b,q.fr.b])a[2]+=dz;q.L.h[0]=.19;q.R.h[0]=-.19;return q};
  const jmp=(h)=>stand({p:[0,H0+.01+h,0],r:[-2,0,0],sp:[-4,0,0],hd:[-6,0,0],...arms(s=>({s:'w',h:[s*.19,1.93+h,.06],e:[s*.7,0,.2],f:[-s*.05,1,0],n:[-s*.9,0,.3],c:.1})),fl:foot(1,.12,.07,{p:h>0?52:0,h}),fr:foot(-1,.12,.07,{p:h>0?52:0,h})});
  const hopb=()=>{const q=blend(crouch(),bplank(),.52);q.p[1]+=.13;q.fl.b[1]+=.07;q.fr.b[1]+=.07;return q};
  M.burpee=t=>{const B=bplank();return keys([[0,stand()],[.15,crouch()],[.20,crouch()],[.255,hopb(),'i'],[.32,B,'o'],[.44,B],[.505,hopb(),'i'],[.57,crouch(),'o'],[.61,crouch()],[.74,jmp(0),'i'],[.83,jmp(.24),'o'],[.92,jmp(0),'i']],t/3.6)};
  // ---------- лёжа на спине: голова к -z
  const supine=(o)=>o;
  // ---------- 14 велосипед
  M.bike=t=>{const w=sin(fr(t/1.9)*TAU),L=ss(-1,1,w),R=1-L; // L=1 левое колено к груди
    const f=(s,k)=>({b:[s*.09,0,0],a:mix([s*.10,.27,.84],[s*.11,.47,.16],k),R:M3.axis([1,0,0],mix(-30,-5,k)*PI/180),t:0,k:[s*.1,1,mix(.2,-.5,k)]});
    return{p:[0,.122,0],r:[-86,0,0],sp:[32,w*-28,0],hd:[20,w*-6,0],
      ...arms(s=>({h:[s*.085,1.655,-.075],e:[s*1,.25,.35],f:[-s*.75,.55,-.2],n:[-s*.1,.05,1],c:.25})),fl:f(1,L),fr:f(-1,R)}};
  // ---------- 15 колено к локтю стоя
  M.twist=t=>{const u=t/1.05,p=fr(u),k=ss(0,1,wave(p)),odd=Math.floor(u)%2;
    const q={p:[-.02*k,H0-.012+.012*k,-.01],r:[-2*k,-6*k,0],sp:[6+24*k,-34*k,-6*k],hd:[4,8*k,0],
      L:{h:[.125,1.645,-.045],e:mix([1,.15,-.25],[1,-.35,.6],k),f:[-.6,.75,-.35],n:[-.35,-.1,1],c:.3},R:{h:[-.125,1.645,-.045],e:mix([-1,.15,-.25],[-.45,-1,.95],k),f:[.6,.75,-.35],n:[.35,-.1,1],c:.3},
      fl:foot(1,mix(.13,.02,k),.075+.26*k,{h:.52*k,p:14*k,t:0,y:2}),fr:foot(-1,.10,.06,{y:5})};
    return odd?mir(q):q};
  // ---------- 16 супермен: голова к +z, лицом вниз
  M.super=t=>{const p=fr(t/3.2),k=p<.3?ss(0,.3,p):p<.58?1:1-ss(.58,.88,p),b=k+.02*sin(t*5)*k;
    return{p:[0,.118,0],r:[90-4*b,0,0],sp:[2-30*b,0,0],hd:[-10-8*b,0,0],...arms(s=>({s:'w',h:[s*mix(.20,.24,b),mix(.045,.40,b),mix(1.0,.91,b)],e:[s*1,.2,-.2],f:[0,mix(0,.35,b),1],n:[0,-1,.2*b],c:.05})),
      fl:{a:[.11,mix(.085,.33,b),mix(-.93,-.90,b)],b:[0,0,0],R:M3.axis([1,0,0],mix(150,164,b)*PI/180),t:0,k:[.03,-1,.1]},fr:{a:[-.11,mix(.085,.33,b),mix(-.93,-.90,b)],b:[0,0,0],R:M3.axis([1,0,0],mix(150,164,b)*PI/180),t:0,k:[-.03,-1,.1]}}};
  // ---------- 17 обратные отжимания от стула (стул сзади)
  M.dips=t=>{const p=fr(t/2.3),k=p<.45?ss(0,.45,p):1-ss(.5,.93,p),b=[0,mix(.505,.285,k),mix(.215,.225,k)];
    return{p:b,r:[-4+2*k,0,0],sp:[6,0,0],hd:[4,0,0],...arms(s=>({s:'w',h:[s*.195,.463,-.005],e:[s*.18,.10,-1],f:[s*.05,-.25,1],n:[0,-1,-.25],c:.55})),
      fl:{b:[.10,.03,.86],p:-14,y:4,t:0,k:[.08,1,.35]},fr:{b:[-.10,.03,.86],p:-14,y:-4,t:0,k:[-.08,1,.35]}}};
  // ---------- 18 планка-джек
  M.pjack=t=>{const p=fr(t/.95),k=ss(0,1,wave(p)),air=abs(sin(p*TAU)),q=plank({d:0,hw:.20,hip:.03+.018*air});const h=.055*air*air;
    q.fl=onToe(1,mix(.07,.32,k),-.94,80,h);q.fr=onToe(-1,mix(.07,.32,k),-.94,80,h);return q};
  // ---------- 19 ягодичный мост: голова к -z
  M.bridge=t=>{const p=fr(t/2.6),k=p<.38?ss(0,.38,p):p<.55?1:1-ss(.55,.93,p),ang=mix(0,31,k);
    const P=[0,mix(.118,.395,k),mix(0,-.035,k)];
    return{p:P,r:[-90-ang,0,0],sp:[mix(2,-3,k),0,0],hd:[mix(6,ang+8,k),0,0],...arms(s=>({s:'w',h:[s*.285,.040,.015],e:[s*1,.1,-.4],f:[s*.08,0,1],n:[0,-1,0],c:.05})),
      fl:{b:[.12,.014,.47],p:0,y:4,k:[.05,1,.25]},fr:{b:[-.12,.014,.47],p:0,y:-4,k:[-.05,1,.25]}}};
  // ---------- 20 шаги в стороны с касанием пола
  const touch=p=>{ // 0..1: два приставных шага влево, касание
    const m=ss(0,.52,p),x=mix(-.34,.34,m),d=ss(.48,.68,p)*(1-ss(.80,1,p)),hop=.03*abs(sin(p/.52*TAU))*(p<.52?1:0),d2=0;
    const st=(a,b,c,e)=>{const q=p/.52;return q<.5?mix(a,b,ss(0,.42,q)):mix(b,c,ss(.5,.92,q))};const lft=(o)=>{const q=(p/.52+o)%.5;return p<.52?.07*sin(PI*min(1,q/.42))*(q<.42?1:0):0};
    return{p:[x,H0-.085-.35*d+hop,-.05-.14*d],r:[14+42*d,0,0],sp:[8+14*d,0,-16*d],hd:[-10-22*d,0,0],
      L:{s:'w',h:mix([x+.13,1.17,.36],[x+.27,.10,.22],d),e:[.7,-.8,-.5],f:mix([-.3,.3,1],[.1,-1,.2],d),n:mix([-1,0,0],[-1,0,-.1],d),c:.2},R:{s:'w',h:mix([x-.13,1.17,.36],[x-.34,.85,-.28],d),e:[-.7,-.8,-.5],f:mix([.3,.3,1],[-.2,-1,-.3],d),n:mix([1,0,0],[1,0,0],d),c:.2},
      fl:foot(1,0,.08,{y:10,k:[.25,0,1],h:lft(0)}),fr:foot(-1,0,.08,{y:10,k:[-.25,0,1],h:lft(.25)}),_x:[st(-.34+.19,.0+.19,.34+.19),st(-.34-.19,.0-.19,.34-.19)]}};
  M.shuffle=t=>{const u=t/1.9,q=touch(fr(u));q.fl.b[0]=q._x[0];q.fr.b[0]=q._x[1];delete q._x;return Math.floor(u)%2?mir(q):q};
  // ---------- 21 спринт на месте
  M.sprint=t=>{const q=M.knees(t*1.22);q.r=[9,q.r[1]*1.3,q.r[2]];q.sp=[7,q.sp[1]*1.25,0];q.hd=[-9,q.hd[1],0];q.p[2]-=.03;return q};
  M.mix=blend;
  return M})();
