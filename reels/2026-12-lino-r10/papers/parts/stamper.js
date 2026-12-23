// Office stamp: a rubber plate, a wooden block and a turned wooden handle. A distance field walked inside its own box. No word on it.
// pose: t => ({ p: Vector3 (centre of the rubber face), turn (rad, around the vertical), lean (rad, to +x), nod (rad, to +z), on }). size: [w, d] of the plate, cm.
import * as THREE from 'three';
import { fnum } from 'kit3/core/timing.js';

export function stamper({ pose, size = [7.6, 2.7] }) {
  const [w, d] = size, hx = w / 2 + .16, hz = d / 2 + .16;
  return {
    kind: 'stamper',
    async init() { return { stP: new THREE.Vector3(), stX: new THREE.Vector3(), stY: new THREE.Vector3(), stZ: new THREE.Vector3(), stOn: 0 }; },
    sample(t, u) { const b = pose(t); u.stOn.value = b.on === false ? 0 : 1; if (b.on === false) return;
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(b.nod || 0, b.turn || 0, -(b.lean || 0), 'YXZ')).extractBasis(u.stX.value, u.stY.value, u.stZ.value); u.stP.value.copy(b.p); },
    glsl: () => ({
      kind: 'stamper',
      decl: 'uniform vec3 stP, stX, stY, stZ; uniform float stOn;\n',
      funcs: `
float stBox(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return min(max(q.x,max(q.y,q.z)),0.)+length(max(q,0.))-r; }
float stSm(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
// 14 rubber, 15 wood of the block, 23 wood of the handle
float stMap(vec3 p,out int m){
  float d=stBox(p-vec3(0.,.17,0.),vec3(${fnum(w / 2)},.17,${fnum(d / 2)}),.03); m=14;
  float b=stBox(p-vec3(0.,1.02,0.),vec3(${fnum(hx)},.70,${fnum(hz)}),.20); if(b<d){d=b;m=15;}
  float r=length(p.xz), y=p.y;
  float foot=length(max(vec2(r-1.10,abs(y-1.95)-.13),0.))-.16;
  float neck=max((r-mix(.80,.46,smoothstep(2.0,3.7,y)))*.92,abs(y-3.2)-1.6);
  float bulb=(length(vec2(r,(y-5.35)*.80))-1.22)*.90;
  float h=stSm(stSm(foot,neck,.55),bulb,1.1); h+=.030*exp(-sq((y-2.62)/.055)); h*=.95;
  if(h<d){d=h;m=23;}
  return d;
}
float stD(vec3 p){ int m; return stMap(p,m); }
bool stBound(vec3 o,vec3 d,float tmax,out float tn,out float tf){ vec3 k=1./d, bo=o-vec3(0.,3.5,0.), e=abs(k)*vec3(${fnum(hx + .02)},3.55,${fnum(Math.max(hz, 1.36) + .02)}), a=-k*bo-e, b=-k*bo+e; tn=max(max(max(a.x,a.y),a.z),1e-3); tf=min(min(min(b.x,b.y),b.z),tmax); return tn<tf; }
bool stHit(vec3 ro,vec3 rd,float tmax,out float t,out vec3 n,out int m,out vec2 uv){
  if(stOn<.5) return false;
  vec3 o=ro-stP; o=vec3(dot(o,stX),dot(o,stY),dot(o,stZ)); vec3 d=vec3(dot(rd,stX),dot(rd,stY),dot(rd,stZ)); float tf,r=1.;
  if(!stBound(o,d,tmax,t,tf)) return false;
  for(int i=0;i<64;i++){ r=stMap(o+d*t,m); if(r<.0025||t>tf) break; t+=r*.95; }
  if(t>tf||r>.02) return false;
  vec3 p=o+d*t; vec2 h=vec2(1.,-1.)*.005; n=normalize(h.xyy*stD(p+h.xyy)+h.yyx*stD(p+h.yyx)+h.yxy*stD(p+h.yxy)+h.xxx*stD(p+h.xxx));
  uv=m==23?vec2(p.y*.030+.31,(p.x*.8+p.z*.6)*.036+.142):vec2(p.x*.020+.63,(p.y*.7+p.z)*.030+.52);
  n=n.x*stX+n.y*stY+n.z*stZ; return true;
}
bool stShadow(vec3 ro,vec3 rd,float tmax){
  if(stOn<.5) return false;
  vec3 o=ro-stP; o=vec3(dot(o,stX),dot(o,stY),dot(o,stZ)); vec3 d=vec3(dot(rd,stX),dot(rd,stY),dot(rd,stZ)); float t,tf; int m;
  if(!stBound(o,d,tmax,t,tf)) return false;
  for(int i=0;i<36;i++){ float r=stMap(o+d*t,m); if(r<.005) return true; t+=max(r,.015); if(t>tf) return false; }
  return false;
}
`,
      trace: { card: '  if(stHit(ro,rd,h.t,t,n,m,uv)){h.t=t;h.n=n;h.m=m;h.uv=uv;}\n' },
      shadow: { card: '  if(stShadow(ro,rd,tm)) return 0.;\n' },
      shade: [
        { order: 2.5, code: 'if(h.m==14){ alb=vec3(.050,.030,.034); rough=.6; coat=.5; }' },
        { order: 2.6, code: `if(h.m==15||h.m==23){ vec4 w=textureLod(tWood,h.uv,diff>0?5.:.6); vec3 c=w.rgb*w.rgb; float g=dot(c,vec3(.4,.45,.15)); alb=h.m==23?mix(vec3(.050,.012,.007),vec3(.125,.030,.014),smoothstep(.01,.08,g)):mix(vec3(.20,.098,.040),vec3(.56,.36,.18),smoothstep(.006,.060,g))*mix(.80,1.10,textureLod(tFine,h.uv*3.7,diff>0?5.:1.).r); rough=h.m==23?.20:.40; coat=h.m==23?1.:.6; }` },
      ],
    }),
  };
}
