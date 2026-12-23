// Small portable speaker, 9 x 9 x 7 cm: a woven sleeve around a rounded body, a rubber cap with one round button, one small light.
// A distance field walked inside its own box. No text, no logo. The front (the light) faces +z when turn is 0.
import * as THREE from 'three';
import { fnum, fvec3 } from 'kit3/core/timing.js';

const LED = [0, 7.05, 3.55];                      // centre of the light, local cm
const lin = a => `vec3(${a.map(fnum).join(',')})`;

// pos: [x, z] of the centre on the table, cm. turn: degrees, positive turns the front to +x. led: t => 0..1.
// yarn: three linear colours of the sleeve (base, light, dark). ledColor: linear colour of the light. y: height of the surface it stands on.
export function speaker({ name = 'speaker', pos = [0, 0], y = 0, turn = 0, led = () => 0,
  yarn = [[.060, .088, .118], [.170, .205, .228], [.024, .034, .048]], rubber = [.020, .024, .029], ledColor = [.30, 1., .58] } = {}) {
  const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const world = (x, h, z) => new THREE.Vector3(pos[0] + c * x + s * z, y + h, pos[1] - s * x + c * z);
  return {
    kind: 'speaker', name, world, ledPoint: world(...LED),
    async init() { return { spkLed: 0 }; },
    sample(t, u) { u.spkLed.value = Math.min(1, Math.max(0, led(t))); },
    boxes(t, project) {
      const r = .32, p = [[-r, -r], [r, -r], [-r, r], [r, r]].map(([dx, dy]) => project(world(LED[0] + dx, LED[1] + dy, LED[2]))), xs = p.map(q => q[0]), ys = p.map(q => q[1]);
      const body = []; for (const x of [-4.5, 4.5]) for (const h of [0, 9]) for (const z of [-3.5, 3.5]) body.push(project(world(x, h, z)));
      const bx = body.map(q => q[0]), by = body.map(q => q[1]);
      return [{ name: `${name}.led`, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), capPx: Math.max(...ys) - Math.min(...ys) },
        { name: `${name}.body`, x0: Math.min(...bx), y0: Math.min(...by), x1: Math.max(...bx), y1: Math.max(...by), capPx: Math.max(...by) - Math.min(...by) }];
    },
    glsl: () => ({
      kind: 'speaker',
      decl: `uniform float spkLed;
const vec3 SPC=${fvec3([pos[0], y, pos[1]])}; const vec2 SPR=vec2(${fnum(c)},${fnum(s)}); const vec3 SPL=${fvec3(LED)}, SPG=${lin(ledColor)};
`,
      funcs: `
vec3 spIn(vec3 v){ return vec3(SPR.x*v.x-SPR.y*v.z,v.y,SPR.y*v.x+SPR.x*v.z); }
vec3 spOut(vec3 v){ return vec3(SPR.x*v.x+SPR.y*v.z,v.y,-SPR.y*v.x+SPR.x*v.z); }
float spH1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*91.7); }
float spNs(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(spH1(i),spH1(i+vec2(1,0)),f.x),mix(spH1(i+vec2(0,1)),spH1(i+vec2(1,1)),f.x),f.y); }
float spRR(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
float spX(float d,float y,float yc,float hh,float re){ vec2 w=vec2(d+re,abs(y-yc)-hh+re); return min(max(w.x,w.y),0.)+length(max(w,0.))-re; }
float spMin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
// parts: 10 sleeve, 11 rubber, 12 button, 13 light, 17 ring of the light
float spMap(vec3 p,out int m){
  float f=spRR(p.xz,vec2(4.5,3.5),1.95), rr=length(p.xz);
  float d=spX(f-.055*(1.-sq((p.y-4.4)/4.)),p.y,4.42,3.94,.20); m=10;
  // cap: a shallow dish with a raised lip, and the ring groove around the button
  float top=p.y+.075*smoothstep(.45,.95,-f);
  float cap=spX(f+.10,top,8.0,1.0,.34); cap=max(cap,-spX(abs(rr-1.33)-.055,p.y,9.0,.26,.02));
  if(cap<d){d=cap;m=11;}
  float foot=spX(f+.55,p.y,.32,.32,.06); if(foot<d){d=foot;m=11;}
  float bt=spX(rr-1.27,p.y+.055*(1.-smoothstep(.1,1.05,rr)),8.84,.20,.07); if(bt<d){d=bt;m=12;}
  vec3 q=p-SPL; vec2 rq=vec2(length(q.xy)-.265,q.z-.02); float rg=length(rq)-.055; if(rg<d){d=rg;m=17;}
  float ln=max(length(q+vec3(0.,0.,.22))-.33,length(q.xy)-.24); if(ln<d){d=ln;m=13;}
  return d;
}
float spD(vec3 p){ int m; return spMap(p,m); }
bool spHit(vec3 ro,vec3 rd,float tmax,out float t,out vec3 n,out int m){
  vec3 o=spIn(ro-SPC), d=spIn(rd), k=1./d, bo=o-vec3(0.,4.6,0.), e=abs(k)*vec3(4.62,4.6,3.78), a=-k*bo-e, b=-k*bo+e;
  float tn=max(max(max(a.x,a.y),a.z),1e-3), tf=min(min(min(b.x,b.y),b.z),tmax); if(tn>=tf) return false;
  t=tn; float r=1.;
  for(int i=0;i<72;i++){ r=spMap(o+d*t,m); if(r<.0022||t>tf) break; t+=r*.96; }
  if(t>tf||r>.02) return false;
  vec3 p=o+d*t; vec2 h=vec2(1.,-1.)*.004;
  n=normalize(h.xyy*spD(p+h.xyy)+h.yyx*spD(p+h.yyx)+h.yxy*spD(p+h.yxy)+h.xxx*spD(p+h.xxx)); n=spOut(n);
  return true;
}
bool spShadow(vec3 ro,vec3 rd,float tmax){
  vec3 o=spIn(ro-SPC), d=spIn(rd), k=1./d, bo=o-vec3(0.,4.6,0.), e=abs(k)*vec3(4.62,4.6,3.78), a=-k*bo-e, b=-k*bo+e;
  float t=max(max(max(a.x,a.y),a.z),1e-3), tf=min(min(min(b.x,b.y),b.z),tmax); if(t>=tf) return false;
  int m; for(int i=0;i<40;i++){ float r=spMap(o+d*t,m); if(r<.004) return true; t+=max(r,.012); if(t>tf) return false; }
  return false;
}
// arc length around the sleeve, from the middle of the front
float spU(vec3 p){
  const float A=2.55, B=1.55, R=1.95; vec2 q=abs(p.xz); float s;
  if(q.x<=A) s=q.x; else if(q.y<=B) s=A+R*1.5707963+(B-q.y); else s=A+R*atan(q.x-A,q.y-B);
  if(p.z<0.) s=2.*A+2.*B+R*PI-s;
  return p.x<0.?-s:s;
}
// plain weave of round yarn. returns the height; id tells the yarn, al the place along it
float spWeave(vec2 q,out float id,out float al){
  vec2 c=floor(q), f=fract(q)-.5; float ov=mod(c.x+c.y,2.)>.5?1.:-1.;
  float w=sqrt(max(0.,1.-sq(f.x*2.02)))*(.60+.40*ov*cos(f.y*PI)), h=sqrt(max(0.,1.-sq(f.y*2.02)))*(.60-.40*ov*cos(f.x*PI));
  if(w>h){ id=c.x*1.37+3.1; al=q.y; return w; } id=c.y*2.11+517.3; al=q.x; return h;
}
`,
      trace: { card: '  if(spHit(ro,rd,h.t,t,n,m)){h.t=t;h.n=n;h.m=m;h.uv=vec2(0.);}\n' },
      shadow: { card: '  if(spShadow(ro,rd,tm)) return 0.;\n' },
      shade: [
        { order: 1.10, code: `if(h.m==10){ vec3 lp=spIn(p-SPC), ln=spIn(gn); vec2 q=vec2(spU(lp),lp.y); float id,al;
      alb=${lin(yarn[0])}*.9;
      if(diff==0){
        q+=.020*vec2(spNs(q*1.7)-.5,spNs(q*1.7+31.)-.5)+.006*vec2(spNs(q*9.)-.5,spNs(q*9.+7.)-.5); q/=.084;     // yarn is never straight
        float h0=spWeave(q,id,al), i1,a1, hx=spWeave(q+vec2(.10,0.),i1,a1)-spWeave(q-vec2(.10,0.),i1,a1), hy=spWeave(q+vec2(0.,.10),i1,a1)-spWeave(q-vec2(0.,.10),i1,a1);
        float seg=floor(al*.13+spH1(vec2(id,2.))*9.), pick=spH1(vec2(id,seg)), tw=.5+.5*sin(al*7.+id*5.);
        alb=pick<.56?${lin(yarn[0])}:pick<.80?${lin(yarn[1])}:${lin(yarn[2])};
        alb*=(.80+.40*spH1(vec2(id,9.)))*(.84+.26*tw)*mix(.14,1.12,smoothstep(.15,.85,h0));
        float see1=smoothstep(.0,.20,dot(gn,v)); alb=mix(${lin(yarn[0].map((v, i) => +(.75 * (.56 * v + .24 * yarn[1][i] + .20 * yarn[2][i])).toFixed(4)))},alb,.4+.6*smoothstep(.10,.45,dot(gn,v)));     // at a flat angle the yarns are finer than a pixel
        vec3 T0=normalize(cross(vec3(0.,1.,0.),ln)+vec3(1e-5,0.,0.)), B0=cross(ln,T0); n=normalize(gn-spOut(T0*hx+B0*hy)*(1.35-.27*tw)*see1);
        if(dot(n,v)<.05) n=normalize(n+v*(.05-dot(n,v)+.02));
        float fz=pow(1.-max(dot(gn,v),0.),3.); alb+=vec3(.10,.115,.125)*fz;                                        // loose fibres catch light at the rim
        float r2=dot(lp.xy-SPL.xy,lp.xy-SPL.xy)+sq(max(SPL.z-.05-lp.z,0.)), r=sqrt(r2);
        L+=T*spkLed*SPG*(alb*3.0+.035)*(.55+.75*h0)*(5.5*exp(-r2/.10)+1.35*exp(-r/.42)+.16*exp(-r/1.5));            // the light in the yarn around it
      }
      rough=.85; coat=.12; }` },
        { order: 1.11, code: `if(h.m==11||h.m==12||h.m==17){ vec3 lp=spIn(p-SPC); alb=h.m==12?${lin(rubber.map(x => x * 1.55))}:h.m==17?vec3(.016):${lin(rubber)}; rough=h.m==17?.24:.50;
      if(diff==0){ vec2 q=abs(gn.y)>.6?lp.xz:vec2(spU(lp),lp.y); float sm=spNs(q*.9+4.)*.6+spNs(q*2.3)*.4;
        n=normalize(gn+(vec3(spNs(q*46.),spNs(q*46.+19.),spNs(q*46.+41.))-.5)*.10); rough+=.16*(sm-.5);
        float du=step(.985,spNs(q*31.+3.))*smoothstep(.4,.6,sm); alb=mix(alb,vec3(.20,.18,.16),du*.6*step(.6,gn.y)); alb+=vec3(.0035,.0032,.003)*smoothstep(.5,.75,sm)*step(.6,gn.y);
        if(h.m==17) L+=T*spkLed*SPG*.13;
      } }` },
        { order: 1.12, code: `if(h.m==13){ vec2 q=spIn(p-SPC).xy-SPL.xy; alb=vec3(.085,.105,.098); rough=.20; float e=1.-smoothstep(.10,.25,length(q)); L+=T*spkLed*(SPG*mix(3.2,5.,e)+vec3(1.)*3.4*e)*(diff>0?.3:1.); }` },
      ],
    }),
  };
}
