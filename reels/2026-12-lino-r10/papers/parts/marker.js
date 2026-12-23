// Text marker: a flat yellow barrel, a dark collar, a wide felt chisel. No word on it.
// pose: t => [tip, direction]; the direction is a unit vector from the tip to the back end. The chisel stands across the lines of a sheet (world z).
import * as THREE from 'three';

export function marker({ pose, barrel = [.78, .43, .022], felt = [.86, .50, .02] }) {
  const v3 = a => `vec3(${a.map(x => x.toFixed(4)).join(',')})`;
  return {
    kind: 'marker',
    async init() { return { mkP: new THREE.Vector3(), mkX: new THREE.Vector3(), mkY: new THREE.Vector3(), mkZ: new THREE.Vector3() }; },
    sample(t, u) {
      const [p, d] = pose(t), z = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(), x = d.clone().cross(z).normalize();
      u.mkP.value.copy(p); u.mkX.value.copy(x); u.mkY.value.copy(d); u.mkZ.value.copy(z);
    },
    glsl: () => ({
      kind: 'marker',
      needs: ['boxHit', 'bevel', 'cone', 'disk'],
      decl: 'uniform vec3 mkP, mkX, mkY, mkZ;\n',
      funcs: `
const int MKN=7;
// from, radius, to, radius along the axis; the cross-section is an ellipse: x is .70 of z
const vec4 MKS[7]=vec4[7](vec4(.62,.46,.80,.50),vec4(.80,.50,1.70,.60),vec4(1.70,.70,1.86,.78),vec4(1.86,.78,2.60,.92),vec4(2.60,.92,11.6,.88),vec4(11.6,.80,11.8,.80),vec4(11.8,.86,12.5,.72));
bool mkHit(vec3 ro,vec3 rd,float tmax,out float t,out vec3 n,out int m,out vec2 uv){
  vec3 o=ro-mkP; o=vec3(dot(o,mkX),dot(o,mkY),dot(o,mkZ)); vec3 d=vec3(dot(rd,mkX),dot(rd,mkY),dot(rd,mkZ));
  const vec3 K=vec3(1./.70,1.,1.); vec3 os=o*K, ds=d*K; float A=dot(ds.xz,ds.xz),B=dot(os.xz,ds.xz),C=dot(os.xz,os.xz)-.90; if(B*B-A*C<0.) return false;
  bool h=false; t=tmax; float a; vec3 b;
  for(int i=0;i<MKN;i++){ vec4 s=MKS[i]; float k=(s.w-s.y)/(s.z-s.x);
    if(cone(os,ds,s.y-k*s.x,k,s.x,s.z,t,a,b)){ t=a; n=b*K; h=true; m=(i<2||i==5)?18:19; } }
  if(disk(os,ds,12.5,.72,t,a)){t=a;n=vec3(0.,1.,0.);h=true;m=19;}
  if(disk(os,ds,1.70,.70,t,a)){t=a;n=vec3(0.,-1.,0.);h=true;m=19;}
  if(disk(os,ds,.62,.46,t,a)){t=a;n=vec3(0.,-1.,0.);h=true;m=18;}
  // the chisel: wide across the line, cut at an angle
  vec3 fo=o-vec3(0.,.30,0.); if(boxHit(fo,d,vec3(.15,.38,.40),t,a,b)){t=a;n=bevel(fo+a*d,vec3(.15,.38,.40),b,.08);h=true;m=16;}
  if(h){ uv=vec2(o.y+t*d.y,atan(o.x+t*d.x,o.z+t*d.z)); n=normalize(n); n=normalize(n.x*mkX+n.y*mkY+n.z*mkZ); }
  return h;
}
`,
      trace: { pen: '  if(mkHit(ro,rd,h.t,t,n,m,uv)){h.t=t;h.n=n;h.m=m;h.uv=uv;}\n' },
      shadow: { pen: '  if(mkHit(ro,rd,tm,t,n,m,uv)) return 0.;\n' },
      shade: [
        { order: 5.1, code: `if(h.m==16){ alb=${v3(felt)}*mix(.62,1.,smoothstep(-.1,.4,h.uv.x)); rough=.9; coat=.05; }` },
        { order: 5.2, code: `if(h.m==18){ alb=vec3(.022,.021,.022); rough=.34; coat=.8; }` },
        { order: 5.3, code: `if(h.m==19){ alb=${v3(barrel)}; if(h.uv.x>8.3&&h.uv.x<8.45) alb*=.35; rough=.22; coat=1.; trl=.10; }` },
      ],
    }),
  };
}
