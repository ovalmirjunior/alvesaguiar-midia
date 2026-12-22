// Pen. pose: t => [tip, direction], two THREE.Vector3; the direction is a unit vector from the tip to the back end.
import * as THREE from 'three';

export function pen({ pose } = {}) {
  if (!pose) throw new Error('pen needs a pose function');
  return {
    kind: 'pen',
    async init() { return { penP: new THREE.Vector3(), penX: new THREE.Vector3(), penY: new THREE.Vector3(), penZ: new THREE.Vector3() }; },
    sample(t, u) {
      const [pp, pd] = pose(t);
      const px = new THREE.Vector3(0, 1, 0).cross(pd); if (px.lengthSq() < 1e-12) px.set(0, 0, -1).cross(pd); px.normalize();   // an upright pen has no side of its own
      const pz = px.clone().cross(pd).normalize(); if (pz.y < 0) { pz.negate(); px.negate(); }
      u.penP.value.copy(pp); u.penX.value.copy(px); u.penY.value.copy(pd); u.penZ.value.copy(pz);
    },
    glsl: () => ({
      kind: 'pen',
      needs: ['boxHit', 'bevel', 'cone', 'disk'],
      decl: 'uniform vec3 penP, penX, penY, penZ;\n',
      funcs: `
const int PN=8;
const vec4 PS[8]=vec4[8](vec4(0.,.035,.10,.05),vec4(.10,.09,1.55,.27),vec4(1.55,.31,1.75,.33),vec4(1.75,.36,4.6,.43),vec4(4.6,.445,4.8,.445),vec4(4.8,.43,12.4,.43),vec4(12.4,.45,12.65,.45),vec4(12.65,.42,13.7,.30));
bool pen(vec3 ro,vec3 rd,float tmax,out float t,out vec3 n,out int m){
  vec3 o=ro-penP; o=vec3(dot(o,penX),dot(o,penY),dot(o,penZ)); vec3 d=vec3(dot(rd,penX),dot(rd,penY),dot(rd,penZ));
  float A=dot(d.xz,d.xz),B=dot(o.xz,d.xz),C=dot(o.xz,o.xz)-.5; if(B*B-A*C<0.) return false;
  bool h=false; t=tmax; float a; vec3 b;
  for(int i=0;i<PN;i++){ vec4 s=PS[i]; float k=(s.w-s.y)/(s.z-s.x);
    if(cone(o,d,s.y-k*s.x,k,s.x,s.z,t,a,b)){ t=a; n=b; h=true; m=(i==3||i==5||i==7)?5:6; } }
  if(disk(o,d,13.7,.30,t,a)){t=a;n=vec3(0.,1.,0.);h=true;m=6;}
  if(boxHit(o-vec3(0.,11.,.54),d,vec3(.13,1.65,.045),t,a,b)){t=a;n=bevel(o+a*d-vec3(0.,11.,.54),vec3(.13,1.65,.045),b,.04);h=true;m=6;}
  if(boxHit(o-vec3(0.,12.52,.45),d,vec3(.13,.12,.12),t,a,b)){t=a;n=b;h=true;m=6;}
  if(h) n=normalize(n.x*penX+n.y*penY+n.z*penZ);
  return h;
}
`,
      trace: { pen: '  if(pen(ro,rd,h.t,t,n,m)){h.t=t;h.n=n;h.m=m;}\n' },
      shadow: { pen: '  if(pen(ro,rd,tm,t,n,m)) return 0.;\n' },
      shade: [{ order: 5, code: 'if(h.m==5){ alb=vec3(.27,.040,.016); rough=.09; coat=.6; }' }, { order: 6, code: '{ metal=true; F0=vec3(.80,.70,.56); rough=.2; }' }],
    }),
  };
}
