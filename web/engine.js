// 3D-движок: скелет, инверсная кинематика, скиннинг и рендер (WebGL2, без библиотек)
'use strict';
const M3={ // векторы — массивы из 3, матрицы — 9 чисел по строкам
  add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s], dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
  len:a=>Math.hypot(a[0],a[1],a[2]), norm(a){const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},
  mv:(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]],
  mm(a,b){const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r},
  T:m=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]],
  cols:(a,b,c)=>[a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2]],
  axis(a,t){const[x,y,z]=a,c=Math.cos(t),s=Math.sin(t),k=1-c;return[c+x*x*k,x*y*k-z*s,x*z*k+y*s,y*x*k+z*s,c+y*y*k,y*z*k-x*s,z*x*k-y*s,z*y*k+x*s,c+z*z*k]},
  // углы в градусах: наклон вперёд, поворот, крен
  eul(r){const D=Math.PI/180;return M3.mm(M3.axis([0,1,0],r[1]*D),M3.mm(M3.axis([1,0,0],r[0]*D),M3.axis([0,0,1],r[2]*D)))},
  slerp(A,B,t){ // поворот из A в B на долю t
    const R=M3.mm(B,M3.T(A)),c=Math.max(-1,Math.min(1,(R[0]+R[4]+R[8]-1)/2)),an=Math.acos(c);
    if(an<1e-4)return A;let ax=[R[7]-R[5],R[2]-R[6],R[3]-R[1]];
    if(M3.len(ax)<1e-5)return A;return M3.mm(M3.axis(M3.norm(ax),an*t),A)},
  from(a,b){const c=M3.cross(a,b),l=M3.len(c);if(l<1e-6)return[1,0,0,0,1,0,0,0,1];return M3.axis(M3.mul(c,1/l),Math.atan2(l,M3.dot(a,b)))},
  lerp:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
};
const RIG=(()=>{
  const m=M3,P=MODEL.piv,ad=MODEL.ad,au=MODEL.au,NL=MODEL.side,N=MODEL.bones,Z=[0,0,1];
  const L1=m.len(m.sub(P.el,P.sh)),L2=m.len(m.sub(P.wr,P.el)),K1=m.len(m.sub(P.kn,P.hip)),K2=m.len(m.sub(P.an,P.kn));
  const fr=(d,h)=>m.cols(d,h,m.cross(d,h));
  const hA=m.norm(m.cross(ad,Z)),FA=m.T(fr(ad,hA));
  const t0=m.norm(m.sub(P.kn,P.hip)),s0=m.norm(m.sub(P.an,P.kn));
  const FT=m.T(fr(t0,m.norm(m.cross(Z,t0)))),FS=m.T(fr(s0,m.norm(m.cross(Z,s0))));
  const at=(s,u,v)=>m.add(P.wr,m.add(m.mul(ad,s),m.add(m.mul(au,u),[0,0,v])));
  const pf1=at(.086,0,0),pf2=at(.120,0,0),pth=at(.022,-.003,.026),HF=m.T(m.cols(ad,m.mul(au,-1),Z));
  const ball=[P.an[0],.014,P.an[2]+.098];
  const out=new Float32Array(N*12);
  const S=v=>[-v[0],v[1],v[2]],SM=R=>[R[0],-R[1],-R[2],-R[3],R[4],R[5],-R[6],R[7],R[8]];
  const J={};              // мировые точки суставов — для теней и проверки
  // кость: поворот R вокруг точки pv, которая оказывается в w
  function put(i,R,pv,w){const t=m.sub(w,m.mv(R,pv));for(let r=0;r<3;r++){out[i*12+r*4]=R[r*3];out[i*12+r*4+1]=R[r*3+1];out[i*12+r*4+2]=R[r*3+2];out[i*12+r*4+3]=t[r]}return{R,t,p:v=>m.add(m.mv(R,v),t)}}
  function ik(a,b,l1,l2,pole){let d=m.sub(b,a),L=m.len(d),mx=(l1+l2)*.9985,mn=Math.abs(l1-l2)+.02;const u=m.norm(d);
    if(L>mx){L=mx}else if(L<mn)L=mn;b=m.add(a,m.mul(u,L));
    const x=(L*L+l1*l1-l2*l2)/(2*L),y=Math.sqrt(Math.max(0,l1*l1-x*x));
    let h=m.cross(pole,u);if(m.len(h)<1e-4)h=m.cross([.01,1,.02],u);h=m.norm(h);const o=m.cross(u,h);
    const mid=m.add(a,m.add(m.mul(u,x),m.mul(o,y)));return{mid,end:b,h,d1:m.norm(m.sub(mid,a)),d2:m.norm(m.sub(b,mid))}}
  function side(pel,che,arm,leg,rt){
    const X=rt?S:v=>v,o=rt?NL:0,k=rt?'R':'L';
    const PR=rt?SM(pel.R):pel.R,Pp=v=>X(pel.p(X(v))),CR=rt?SM(che.R):che.R,Cp=v=>X(che.p(X(v)));
    const wr=(i,R,pv,w)=>{ if(rt){put(i+o,SM(R),S(pv),S(w))} else put(i,R,pv,w); return v=>m.add(m.mv(R,m.sub(v,pv)),w)};
    // ---- рука
    const loc=arm.s!=='w',dir=v=>loc?m.mv(CR,X(v)):X(v);
    let W=loc?Cp(X(arm.h)):X(arm.h);
    const S0=Cp(P.sh),e0=m.mv(m.T(CR),m.norm(m.sub(W,S0)));           // ключица идёт за рукой
    const up=Math.max(0,e0[1]+.45),fw=Math.max(-.3,e0[2]);
    const cR=m.mm(CR,m.mm(m.axis([0,0,1],Math.min(.50,up*.36)+(arm.up||0)),m.axis([0,1,0],-fw*.28*(1-Math.min(1,up*.5)))));
    const cp=Cp(P.clav),cf=wr(5,cR,P.clav,cp),sh=cf(P.sh);
    const a=ik(sh,W,L1,L2,dir(arm.e||[.3,-.6,-1]));
    const full=m.mm(fr(a.d1,a.h),FA),sw=m.mm(m.from(m.mv(cR,ad),a.d1),cR),ua=m.slerp(sw,full,.4),fa=m.mm(fr(a.d2,a.h),FA);
    wr(7,ua,P.sh,sh);wr(8,full,P.sh,sh);wr(6,m.slerp(cR,ua,.5),P.sh,sh);wr(9,m.slerp(full,fa,.5),P.el,a.mid);
    let hR;if(arm.f){const f=m.norm(dir(arm.f));let n=dir(arm.n||[0,-1,0]);n=m.norm(m.sub(n,m.mul(f,m.dot(f,n))));hR=m.mm(m.cols(f,n,m.cross(n,f)),HF)}
    else hR=m.mm(m.axis(a.d2,(arm.tw||0)*Math.PI/180),fa);
    let th=m.mv(hR,Z);const z0=m.mv(fa,Z);th=m.sub(th,m.mul(a.d2,m.dot(th,a.d2)));
    const ph=Math.atan2(m.dot(a.d2,m.cross(z0,th)),m.dot(z0,th));
    wr(10,m.mm(m.axis(a.d2,ph*.25),fa),P.el,a.mid);wr(11,m.mm(m.axis(a.d2,ph*.85),fa),P.el,a.mid);
    const hp=wr(12,hR,P.wr,a.end),c=arm.c==null?.18:arm.c;
    const f1=m.mm(hR,m.axis(Z,-c*1.50)),p1=hp(pf1),q1=wr(13,f1,pf1,p1);
    const f2=m.mm(f1,m.axis(Z,-c*1.95));wr(14,f2,pf2,q1(pf2));
    wr(15,m.mm(hR,m.mm(m.axis(ad,c*1.0),m.axis(au,c*.55))),pth,hp(pth));
    J['sh'+k]=X(sh);J['el'+k]=X(a.mid);J['wr'+k]=X(a.end);J['palm'+k]=X(hp(at(.06,0,0)));J['hR'+k]=hR;
    // ---- нога: стопа задаётся точкой носка на полу, подъёмом пятки (град.) и разворотом
    const hipW=Pp(P.hip),fx=X(leg.a||leg.b),ya=(leg.y||0),pi=(leg.p||0);
    const fR=leg.R?(rt?SM(leg.R):leg.R):m.mm(m.axis([0,1,0],ya*Math.PI/180),m.axis([1,0,0],pi*Math.PI/180));
    let A=leg.a?fx:m.add(fx,m.mv(fR,m.sub(P.an,ball)));
    const l=ik(hipW,A,K1,K2,X(leg.k||[Math.sin(ya*Math.PI/180)*(rt?-1:1),0,1]));
    const tR=m.mm(fr(l.d1,l.h),FT),sR=m.mm(fr(l.d2,l.h),FS);
    wr(17,tR,P.hip,hipW);wr(16,m.slerp(PR,tR,.5),P.hip,hipW);wr(18,m.slerp(tR,sR,.5),P.kn,l.mid);wr(19,sR,P.kn,l.mid);
    const ft=wr(20,fR,P.an,l.end),tb=leg.t==null?Math.max(0,Math.min(55,pi)):leg.t;
    wr(21,m.mm(fR,m.axis([1,0,0],-tb*Math.PI/180)),ball,ft(ball));
    J['hip'+k]=X(hipW);J['kn'+k]=X(l.mid);J['an'+k]=X(l.end);J['ball'+k]=X(ft(ball));J['gap'+k]=m.len(m.sub(l.end,A));J['hgap'+k]=m.len(m.sub(a.end,W));
  }
  function solve(q){
    const sp=q.sp||[0,0,0],hd=q.hd||[0,0,0];
    const R0=m.eul(q.r||[0,0,0]),b0=put(0,R0,P.pelvis,q.p);
    const R1=m.mm(R0,m.eul(m.mul(sp,.45))),b1=put(1,R1,P.spine,b0.p(P.spine));
    const R2=m.mm(R1,m.eul(m.mul(sp,.55))),b2=put(2,R2,P.chest,b1.p(P.chest));
    const R3=m.mm(R2,m.eul(m.mul(hd,.45))),b3=put(3,R3,P.neck,b2.p(P.neck));
    const R4=m.mm(R3,m.eul(m.mul(hd,.55))),b4=put(4,R4,P.head,b3.p(P.head));
    J.pelvis=q.p;J.chest=b2.p([0,1.3,0]);J.head=b4.p([0,MODEL.eye,0]);J.nose=b4.p([0,MODEL.eye-.03,.1]);J.top=b4.p([0,1.80,0]);J.back=b2.p([0,1.38,-.10]);
    side(b0,b2,q.L,q.fl,false);side(b0,b2,q.R,q.fr,true);return J}
  return{solve,out,J,N,L1,L2,K1,K2}
})();

const ENGINE=(cv)=>{
  const gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});if(!gl)return null;
  const VS=`#version 300 es
  precision highp float;uniform vec4 B[${RIG.N*3}];uniform mat4 VP,LP;uniform vec3 lo,hi;
  layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec4 I;layout(location=3)in vec4 W;layout(location=4)in vec2 A;
  out vec3 wp,wn,rp,rn;out vec4 sp;flat out int mt;out float ao;
  void main(){vec4 p=vec4(lo+(hi-lo)*P,1.);p.x*=sign(A.x-.5);rp=p.xyz;rn=N;vec3 q=vec3(0),n=vec3(0);
    for(int k=0;k<4;k++){int b=int(I[k]+.5)*3;float w=W[k];vec4 a=B[b],c=B[b+1],d=B[b+2];
      q+=w*vec3(dot(a,p),dot(c,p),dot(d,p));n+=w*vec3(dot(a.xyz,N),dot(c.xyz,N),dot(d.xyz,N));}
    wp=q;wn=n;mt=int(abs(A.x-.5)-1.4);ao=A.y;sp=LP*vec4(q+normalize(n)*.006,1.);gl_Position=VP*vec4(q,1.);}`;
  const LIGHT=`uniform highp sampler2DShadow SH;uniform vec3 eye,kd,wall,flr;uniform float seed;
  float shade(vec4 s,float r){vec3 c=s.xyz/s.w*.5+.5;if(any(greaterThan(abs(c-.5),vec3(.5))))return 1.;float t=0.;
    for(int i=0;i<12;i++){float a=float(i)*2.39996+seed*0.+fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)*6.28,l=sqrt((float(i)+.5)/12.)*r;t+=texture(SH,vec3(c.xy+vec2(cos(a),sin(a))*l,c.z-.0016));}return t/12.;}
  vec3 tone(vec3 c){c=max(c,0.);c*=.62;c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);return pow(c,vec3(1./2.2));}`;
  const FS=`#version 300 es
  precision highp float;in vec3 wp,wn,rp,rn;in vec4 sp;flat in int mt;in float ao;out vec4 O;uniform float blink,sweat;uniform vec2 gaze;${LIGHT}
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
  float aa(float d){float w=fwidth(d)*.8+1e-6;return smoothstep(w,-w,d);}
  void main(){vec3 n=normalize(wn),v=normalize(eye-wp);vec3 c;float sk=0.,sp1=.12,gl1=24.;float a=ao;
    vec3 skin=vec3(.680,.345,.205),hairC=vec3(.040,.022,.013);
    if(mt==0||mt==4){c=skin;sk=1.;sp1=.20;gl1=18.;
      if(mt==4&&rp.y<.199){c=vec3(.86);sk=0.;sp1=.02;c*=.93+.07*step(.5,fract(rp.y*190.));if(abs(rp.y-.184)<.004)c=vec3(.95,.20,.12);}
      if(mt==0&&abs(rp.x)<.12&&rp.y>1.5){ // лицо рисуется по координатам головы
        vec3 q=rp-vec3(0,${MODEL.eye},0);float x=abs(q.x),y=q.y,f=step(.02,q.z);
        float warm=exp(-dot(vec2(x-.043,y+.030),vec2(x-.043,y+.030))*1900.)*.55+exp(-dot(vec2(x,y+.036),vec2(x,y+.036))*5200.)*.5;
        warm+=smoothstep(.074,.080,x)*.6;c=mix(c,vec3(.80,.33,.22),warm*(.34+.25*sweat));
        c=mix(c,c*vec3(.80,.78,.82),f*smoothstep(-.040,-.066,y)*smoothstep(-.125,-.105,y)*.42*smoothstep(.0,.012,abs(y+.0705)+x*.2)*.0);
        c*=1.-.10*f*exp(-pow((y-.002)/.016,2.))*exp(-pow((x-.030)/.020,2.));
        float fe=mix(.008,.037,smoothstep(-.035,.030,y)),er=length(vec2((y+.012)/.034,(q.z+.012)/.022));
        float fade=smoothstep(-.042,.022,y)*smoothstep(fe+.007,fe-.007,q.z)*(1.-smoothstep(1.12,.95,er)*smoothstep(.066,.070,x));
        float st=.75+.5*ns(vec2(atan(q.x,q.z)*260.,y*900.));c=mix(c,hairC*1.5,clamp(fade*.92*st,0.,.95));
        if(f>.5){
          // брови
          float bx=(x-.0115)/.041,by=.0158+.0062*sin(clamp(bx,0.,1.)*2.25)-.0012*bx;float th=mix(.0046,.0016,smoothstep(.1,1.,bx));
          float br=max(abs(y-by)-th,max(.0115-x,x-.0525));br+=(ns(vec2(x*1500.+y*900.,y*420.))-.5)*.0016;c=mix(c,hairC*1.4,smoothstep(.0009,-.0009,br)*.92);
          // глаза
          float dx=(x-.0320)/.0152,tl=(x-.032)*.10,k=max(0.,1.-dx*dx),lw=-.0050*k+tl-.0012,uo=.0066*pow(k,.72)+tl-.0012,up=mix(lw+.0004,uo,blink);
          float ey=max(max(y-up,lw-y),abs(dx)*.0152-.0152);float e=aa(ey);
          vec2 g=vec2(q.x-sign(q.x)*.0316,y-.0002)-gaze*.0035;float r=length(g);
          vec3 ec=vec3(.95,.93,.91)*(1.-.30*smoothstep(.0045,-.001,up-y))*(1.-.25*smoothstep(.6,1.,abs(dx)));
          vec3 ir=mix(vec3(.20,.085,.030),vec3(.42,.20,.075),smoothstep(.0055,.0022,r)*(.7+.6*ns(vec2(atan(g.y,g.x)*7.,2.))));
          ec=mix(ec,ir,aa(r-.0062));ec=mix(ec,vec3(.02,.012,.01),aa(abs(r-.0060)-.0005)*.8);ec=mix(ec,vec3(.006),aa(r-.0028));
          ec+=vec3(1.3)*aa(length(g-vec2(-.0018,.0024))-.0011);
          c=mix(c,ec,e);sk=mix(sk,0.,e);a=mix(a,1.,e*.8);sp1=mix(sp1,.05,e);
          float la=abs(y-up-.0006)-.0011*(1.-.4*abs(dx));c=mix(c,vec3(.018,.010,.008),aa(max(la,abs(dx)*.0152-.0158))*.95);
          float cr=abs(y-uo-.0042)-.0004;c=mix(c,c*.55,aa(max(cr,abs(dx)*.0152-.0135))*.6*blink);
          float ll=abs(y-lw+.0004)-.0004;c=mix(c,c*.55,aa(max(ll,abs(dx)*.0152-.014))*.5);
          // губы
          float ml=-.0710+.0046*pow(x/.0235,2.),kx=clamp(1.-pow(x/.0240,2.),0.,1.);
          float lu=ml+.0070*pow(kx,.8)*(1.-.20*exp(-pow(x/.0045,2.))),ld=ml-.0088*pow(clamp(1.-pow(x/.0215,2.),0.,1.),.75);
          float lp=max(max(y-lu,ld-y),x-.0238);c=mix(c,y>ml?vec3(.53,.20,.155):vec3(.66,.27,.21),smoothstep(.0009,-.0009,lp)*.85);
          c=mix(c,vec3(.13,.030,.022),smoothstep(.0008,.0001,abs(y-ml))*smoothstep(.0245,.0215,x)*.85);
          c=mix(c,vec3(.10,.03,.02),aa(length((vec2(x,y)-vec2(.0062,-.0468))*vec2(1.,1.7))-.0030)*.8*step(.08,q.z));
        }}
    }else if(mt==1){vec3 q=rp;float s=ns(vec2(q.x*420.+q.z*120.,q.z*60.+q.y*60.))*.6+ns(vec2(q.x*1000.+q.z*240.,q.z*70.))*.4;
      c=hairC*(.55+1.25*s);sp1=.34*s;gl1=14.;n=normalize(n+vec3((s-.5)*.5,0,(s-.5)*.25));
    }else if(mt==2){c=vec3(.76,.77,.79);sp1=.01;a=mix(1.,a,.45);float w=abs(rp.x)-.17;
      float s=dot(vec3(abs(rp.x),rp.y,rp.z)-vec3(${MODEL.piv.sh}),vec3(${MODEL.ad}));
      c*=.97+.03*ns(rp.xy*900.);
    }else if(mt==6){c=vec3(.90,.16,.09);sp1=.02;
    }else if(mt==3){c=vec3(.022,.030,.075);sp1=.05;if(abs(rp.x)>.10&&abs(rp.z+.004+.02*(rp.y-.8))<.017&&rp.y<.985)c=vec3(.95,.20,.12);
      if(rp.y>.992)c=vec3(.014,.018,.045);
    }else{c=vec3(.95,.20,.12);sp1=.10;float z=rp.z+.012,x=abs(rp.x)-.14;float so=.031+.006*smoothstep(.02,-.05,z)+.010*smoothstep(.13,.19,z);
      if(rp.y<so){c=vec3(.88);if(rp.y<.007)c=vec3(.10);if(abs(rp.y-so*.62)<.0016)c=vec3(.55);}
      else if(z>.020&&z<.092&&abs(x)<.021&&rn.y>.25&&fract(z*82.)<.42)c=vec3(.92);
      else if(rp.y>.098)c=vec3(.03,.035,.06);
      else if(z<-.050)c=vec3(.03,.035,.06);
      else if(rn.y<.75&&abs(z-.022-(rp.y-.05)*.6)<.010&&rp.y<.085)c=vec3(.92);}
    float sh=shade(sp,.0042),nl=dot(n,kd),wr=sk*.28;float d=max(0.,(nl+wr)/(1.+wr));
    float ss=mix(sh,1.,smoothstep(.1,-.2,nl)*.0);vec3 key=vec3(1.0,.955,.89)*2.05*d*ss;
    if(sk>.5)key+=vec3(.42,.10,.04)*smoothstep(-.28,.10,nl)*smoothstep(.42,.05,nl)*.55*mix(.5,1.,sh);
    float up=n.y*.5+.5;vec3 amb=mix(flr*.62+.10,mix(wall,vec3(1),.72)*.80,up)*a*(.55+.45*a);
    vec3 rd=normalize(vec3(.75,.45,-.75));float rim=pow(clamp(1.-dot(n,v),0.,1.),3.)*clamp(dot(n,rd)*.7+.4,0.,1.);
    vec3 h=normalize(kd+v);float s1=pow(max(dot(n,h),0.),gl1)*sp1*sh*(1.+sk*sweat*1.6);
    vec3 col=c*(key+amb)+s1*2.2+rim*mix(vec3(1.),wall,.35)*.55*a;O=vec4(tone(col),1.);}`;
  // пол, коврик, стул
  const VG=`#version 300 es
  precision highp float;uniform mat4 VP,LP;layout(location=0)in vec3 P;layout(location=1)in vec3 N;layout(location=2)in vec3 C;out vec3 wp,wn,co;out vec4 sp;
  void main(){wp=P;wn=N;co=C;sp=LP*vec4(P+N*.006,1.);gl_Position=VP*vec4(P,1.);}`;
  const FG=`#version 300 es
  precision highp float;in vec3 wp,wn,co;in vec4 sp;out vec4 O;uniform vec4 oc[14];uniform vec4 mat;uniform vec3 matC;uniform int kind;${LIGHT}
  void main(){vec3 n=normalize(wn),c=co;float ao=1.;
    for(int i=0;i<14;i++){vec3 d=oc[i].xyz-wp;float l=length(d);if(oc[i].w>0.)ao*=1.-clamp(max(dot(n,d)/l,0.)*pow(oc[i].w/max(l,oc[i].w*.8),2.),0.,.75)*.85;}
    float sh=shade(sp,kind==0?.0075:.004),nl=max(dot(n,kd),0.);
    if(kind==0){float r=length(wp.xz*vec2(1.,.8));c=flr;vec2 q=abs(wp.xz-mat.xy)-mat.zw+.05;float m=length(max(q,0.))+min(max(q.x,q.y),0.)-.05;float w=fwidth(m);
      c=mix(c,matC,smoothstep(w,-w,m));c=mix(c,c*.86,smoothstep(w,-w,abs(m+.035)-.004));
      float lit=mix(.60,1.,sh)*mix(.45,1.,ao);vec3 f=pow(c,vec3(1./2.2))*lit;f=mix(f,pow(wall,vec3(1./2.2)),smoothstep(1.5,3.4,r));O=vec4(f,1.);return;}
    vec3 col=c*(vec3(1.,.955,.89)*1.9*nl*sh+mix(flr*.5+.1,mix(wall,vec3(1),.7)*.8,n.y*.5+.5)*ao);O=vec4(tone(col),1.);}`;
  const VD=VS.replace('gl_Position=VP*vec4(q,1.)','gl_Position=LP*vec4(q,1.)'),VH=VG.replace('gl_Position=VP*vec4(P,1.)','gl_Position=LP*vec4(P,1.)');
  const FD=`#version 300 es
  precision mediump float;void main(){}`;
  const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name.replace('[0]','')]=gl.getUniformLocation(p,a.name)}return{p,u}};
  const pB=prog(VS,FS),pG=prog(VG,FG),pBd=prog(VD,FD),pGd=prog(VH,FD);
  // ---- распаковка модели, правая половина — зеркало левой
  const raw=Uint8Array.from(atob(MODEL.data),c=>c.charCodeAt(0)).buffer,n=MODEL.n,t=MODEL.t;let o=0;
  const take=(T,k)=>{const r=new T(raw.slice(o,o+k*T.BYTES_PER_ELEMENT));o+=k*T.BYTES_PER_ELEMENT;return r};
  const pos=take(Uint16Array,n*3),ind=take(Uint16Array,t*3),nor=take(Int8Array,n*3),bi=take(Uint8Array,n*4),bw=take(Uint8Array,n*4),mat=take(Uint8Array,n),ao=take(Uint8Array,n);
  const mir=MODEL.parts.filter(p=>p[6]),n2=n+mir.reduce((s,p)=>s+p[3],0),t2=t+mir.reduce((s,p)=>s+p[5],0);
  const stride=24,vb=new ArrayBuffer(n2*stride),dv=new DataView(vb),ib=new Uint32Array(t2*3);ib.set(ind);
  const wv=(j,i,r)=>{const b=j*stride;for(let k=0;k<3;k++)dv.setUint16(b+k*2,pos[i*3+k],true);
    // знак стороны и материал в одном байте: >0 — обычная, <0 — зеркальная
    for(let k=0;k<3;k++)dv.setInt8(b+8+k,(r&&k==0?-1:1)*nor[i*3+k]);
    for(let k=0;k<4;k++){dv.setUint8(b+12+k,bi[i*4+k]+(r?MODEL.side:0));dv.setUint8(b+16+k,bw[i*4+k])}
    dv.setInt8(b+20,r?-(mat[i]+1):mat[i]+2);dv.setUint8(b+21,ao[i])};
  for(let i=0;i<n;i++)wv(i,i,0);let vn=n,tn=t;
  for(const p of mir){for(let i=0;i<p[3];i++)wv(vn+i,p[2]+i,1);for(let i=0;i<p[5];i++){const s=(p[4]+i)*3;ib[(tn+i)*3]=ind[s]-p[2]+vn;ib[(tn+i)*3+1]=ind[s+2]-p[2]+vn;ib[(tn+i)*3+2]=ind[s+1]-p[2]+vn}vn+=p[3];tn+=p[5]}
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vb,gl.STATIC_DRAW);
  const at=(i,s,T,nm,of)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,s,T,nm,stride,of)};
  at(0,3,gl.UNSIGNED_SHORT,true,0);at(1,3,gl.BYTE,true,8);at(2,4,gl.UNSIGNED_BYTE,false,12);at(3,4,gl.UNSIGNED_BYTE,true,16);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());{const f=new Float32Array(n2*2);for(let i=0;i<n2;i++){f[i*2]=dv.getInt8(i*stride+20);f[i*2+1]=dv.getUint8(i*stride+21)/255}gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW)}
  gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,2,gl.FLOAT,false,8,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ib,gl.STATIC_DRAW);
  // ---- простая геометрия
  const geo=()=>({v:[],i:[]});
  const box=(g,c,s,col,r=.008,ry=0)=>{const F=[[0,1,2],[1,2,0],[2,0,1]];const cs=Math.cos(ry),sn=Math.sin(ry);
    for(const[a,b,d]of F)for(const sg of[1,-1]){const K=[-1,-.999,.999,1],b0=g.v.length/9;
      for(const u of K)for(const w of K){const p=[0,0,0];p[a]=u*s[a];p[b]=w*s[b];p[d]=sg*s[d];const q=p.map((x,i)=>Math.max(-s[i]+r,Math.min(s[i]-r,x)));
        // скруглённые рёбра: внутренняя коробка + нормаль
        const pu=Math.abs(u)<1?Math.sign(u)*(s[a]-r):u*s[a],pw=Math.abs(w)<1?Math.sign(w)*(s[b]-r):w*s[b];p[a]=pu;p[b]=pw;let nn=[0,0,0];nn[d]=sg;if(Math.abs(u)==1)nn[a]=u;if(Math.abs(w)==1)nn[b]=w;nn=M3.norm(nn);
        const e=p.map((x,i)=>Math.max(-s[i]+r,Math.min(s[i]-r,x))+nn[i]*r);
        g.v.push(c[0]+e[0]*cs+e[2]*sn,c[1]+e[1],c[2]-e[0]*sn+e[2]*cs,nn[0]*cs+nn[2]*sn,nn[1],-nn[0]*sn+nn[2]*cs,...col)}
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){const q=b0+i*4+j,A=[q,q+4,q+1,q+1,q+4,q+5];if(sg<0)A.reverse();g.i.push(...A)}}};
  const up=g=>{const a=gl.createVertexArray();gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(g.v),gl.STATIC_DRAW);
    for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,36,i*12)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(g.i),gl.STATIC_DRAW);return{a,n:g.i.length}};
  const fl=geo();fl.v.push(-9,0,-9,0,1,0,0,0,0,9,0,-9,0,1,0,0,0,0,9,0,9,0,1,0,0,0,0,-9,0,9,0,1,0,0,0,0);fl.i.push(0,2,1,0,3,2);const gF=up(fl);
  const chair=(z,dir)=>{const g=geo(),w=[.55,.31,.15],d=[.46,.245,.11],H=.44;box(g,[0,H-.018,z],[.215,.018,.205],w,.012);
    for(const x of[-.18,.18]){box(g,[x,(H-.036)/2,z+.165*dir],[.018,(H-.036)/2,.018],d,.006);box(g,[x,.45,z-.185*dir],[.018,.45,.018],d,.006);box(g,[x,.20,z],[.010,.012,.16],d,.004)}
    for(const y of[.62,.74,.86])box(g,[0,y,z-.185*dir],[.175,.030,.010],w,.006);return up(g)};
  const chairs={};
  // ---- карта теней
  const SZ=1536,tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SZ,SZ);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tx,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  // ---- матрицы 4x4 (по столбцам)
  const m4=(a,b)=>{const r=new Float32Array(16);for(let c=0;c<4;c++)for(let i=0;i<4;i++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+i]*b[c*4+k];r[c*4+i]=s}return r};
  const look=(e,c,u)=>{const z=M3.norm(M3.sub(e,c)),x=M3.norm(M3.cross(u,z)),y=M3.cross(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-M3.dot(x,e),-M3.dot(y,e),-M3.dot(z,e),1]};
  const persp=(f,a,n,r,ox,oy)=>{const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,-ox,-oy,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0]};
  const ortho=(s,n,f)=>[1/s,0,0,0,0,1/s,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1];
  const lin=c=>c.map(x=>Math.pow(x,2.2));
  /* s: {cam:{az,el,d,t:[x,y,z]}, wall, floor, mat, matRect, chair:{z,dir}, blink, gaze, sweat} */
  function draw(pose,s){
    const J=RIG.solve(pose),w=cv.width,h=cv.height,asp=w/h;const c=s.cam,az=c.az*Math.PI/180,el=c.el*Math.PI/180;
    const V=s.view||[0,0,1,1],fov=.46,need=Math.max(c.h/(2*Math.tan(fov/2)*(V[3]-V[1])),c.w/(2*Math.tan(fov/2)*asp*(V[2]-V[0]))),e=M3.add(c.t,[Math.sin(az)*Math.cos(el)*need,Math.sin(el)*need,Math.cos(az)*Math.cos(el)*need]);
    const VP=m4(persp(fov,asp,.2,40,V[0]+V[2]-1,1-V[1]-V[3]),look(e,c.t,[0,1,0]));
    const la=az-.62,kd=M3.norm([Math.sin(la)*.72,1.02,Math.cos(la)*.72]),lc=[c.t[0],.75,c.t[2]*.6],LP=m4(ortho(1.55,.5,7),look(M3.add(lc,M3.mul(kd,3.6)),lc,[0,0,1]));
    let ch=null;if(s.chair){const k=s.chair.z+'_'+s.chair.dir;ch=chairs[k]||(chairs[k]=chair(s.chair.z,s.chair.dir))}
    const wall=lin(s.wall),flr=lin(s.floor);
    const body=(P,main)=>{gl.useProgram(P.p);const u=P.u;gl.uniform4fv(u.B,RIG.out);gl.uniformMatrix4fv(u.LP,false,LP);gl.uniform3fv(u.lo,MODEL.lo);gl.uniform3fv(u.hi,MODEL.hi);
      if(main){gl.uniformMatrix4fv(u.VP,false,VP);gl.uniform3fv(u.eye,e);gl.uniform3fv(u.kd,kd);gl.uniform3fv(u.wall,wall);gl.uniform3fv(u.flr,flr);gl.uniform1i(u.SH,0);gl.uniform1f(u.blink,s.blink==null?1:s.blink);gl.uniform1f(u.sweat,s.sweat||0);gl.uniform2fv(u.gaze,s.gaze||[0,0])}
      gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,tn*3,gl.UNSIGNED_INT,0)};
    gl.enable(gl.DEPTH_TEST);gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,SZ,SZ);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);
    body(pBd,0);if(ch){gl.useProgram(pGd.p);gl.uniformMatrix4fv(pGd.u.LP,false,LP);gl.bindVertexArray(ch.a);gl.drawElements(gl.TRIANGLES,ch.n,gl.UNSIGNED_SHORT,0)}
    gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.clearColor(...s.wall,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx);
    body(pB,1);
    gl.useProgram(pG.p);const u=pG.u;gl.uniformMatrix4fv(u.VP,false,VP);gl.uniformMatrix4fv(u.LP,false,LP);gl.uniform3fv(u.eye,e);gl.uniform3fv(u.kd,kd);gl.uniform3fv(u.wall,wall);gl.uniform3fv(u.flr,flr);gl.uniform1i(u.SH,0);
    const oc=new Float32Array(56),O=[[J.ballL,.055],[J.ballR,.055],[J.anL,.05],[J.anR,.05],[J.knL,.055],[J.knR,.055],[J.pelvis,.15],[J.chest,.15],[J.palmL,.045],[J.palmR,.045],[J.elL,.04],[J.elR,.04],[J.head,.10],[M3.lerp(J.pelvis,J.chest,.5),.13]];
    O.forEach(([p,r],i)=>oc.set([p[0],Math.max(p[1],r*.7),p[2],r],i*4));gl.uniform4fv(u.oc,oc);gl.uniform4fv(u.mat,s.matRect||[0,0,.33,.95]);gl.uniform3fv(u.matC,lin(s.mat));
    gl.uniform1i(u.kind,0);gl.bindVertexArray(gF.a);gl.drawElements(gl.TRIANGLES,gF.n,gl.UNSIGNED_SHORT,0);
    if(ch){gl.uniform1i(u.kind,1);gl.bindVertexArray(ch.a);gl.drawElements(gl.TRIANGLES,ch.n,gl.UNSIGNED_SHORT,0)}
    return J}
  return{draw,gl,tris:tn}
};
