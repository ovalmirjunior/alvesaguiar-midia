// Glass of water with ice and condensation. pos: [x, z] of its axis in cm.
import * as THREE from 'three';
import { rng, fnum, fvec3 } from '../core/timing.js';

function dropTex() { // slopes of condensation drops on the outside of the glass (angle, height)
  const w = 2048, h = 1100, cm = 2 * Math.PI * 3.0, r = rng(913), a = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { a[i * 4] = 128; a[i * 4 + 1] = 128; a[i * 4 + 3] = 255; }
  const sx = w / cm, sy = h / 11.4, put = (u, v, rad, el) => { const cx = u * sx, cy = v * sy; for (let y = -rad * el * sy - 2 | 0; y <= rad * el * sy + 2; y++) for (let x = -rad * sx - 2 | 0; x <= rad * sx + 2; x++) { const X = Math.round(cx) + x, Y = Math.round(cy) + y; if (Y < 0 || Y >= h) continue; const dx = x / sx / rad, dy = y / sy / rad / el, d = Math.hypot(dx, dy); if (d >= 1) continue; const i = (Y * w + ((X % w) + w) % w) * 4, k = Math.min(.95, d) / Math.sqrt(1.12 - d * d) / 2.6; a[i] = 128 + 127 * k * dx / (d + 1e-6); a[i + 1] = 128 + 127 * k * dy / (d + 1e-6); a[i + 2] = 255; } };
  for (let i = 0; i < 330; i++) put(r() * cm, .6 + r() * 8.6, .022 + r() * r() * .05, 1.05);
  for (let i = 0; i < 60; i++) put(r() * cm, 1 + r() * 7.8, .06 + r() * .06, 1.15 + r() * .3);
  for (let i = 0; i < 7; i++) { const u = r() * cm, v = 1.5 + r() * 4; put(u, v, .12, 1.6); for (let k = 1; k < 9; k++) put(u + (r() - .5) * .05, v + .25 + k * .22 + r() * .1, .02 + r() * .025, 1.3); }
  const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

// ice cubes: [x, y, z, rx, ry, rz] relative to the glass axis
const ICE = [[-.95, 8.35, .75, .5, .4, .2], [1.0, 8.55, -.15, -.35, 1.0, .5], [-.35, 6.75, -.9, .9, .2, -.6]];

export function glass({ pos = [8.3, -2.6], ice = true, condensation = true } = {}) {
  const [X, Z] = pos, home = X === 8.3 && Z === -2.6;
  return {
    kind: 'glass',
    async init() {
      const U = {};
      if (condensation) U.tDrops = dropTex();
      if (ice) { U.iceR = ICE.map(i => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(i[3], i[4], i[5])))); U.iceC = ICE.map(i => new THREE.Vector3(i[0], i[1], i[2])); }
      return U;
    },
    glsl() {
      const drops = condensation ? `
        vec2 du=vec2(atan(q.x,q.z)/(2.*PI)+.5,q.y/GH); vec4 dr=textureLod(tDrops,du,0.);
        if(dr.b>.25){ vec2 g=(dr.rg*255.-128.)/127.; vec3 tg=normalize(vec3(n.z,0.,-n.x)); h.n=normalize(n+(tg*g.x+vec3(0.,g.y,0.))*1.25); }` : '';
      const cubes = ice ? `
      for(int i=0;i<3;i++){ vec3 lo=(o-iceC[i])*iceR[i], ld=rd*iceR[i]; float k=float(i);
        float bb=dot(lo,ld), cc=dot(lo,lo)-2.4, dd=bb*bb-cc; if(dd<=0.) continue; dd=sqrt(dd); float te=min(-bb+dd,h.t), tt=max(-bb-dd,2e-3); if(tt>=te) continue;
        float s0=iceD(lo+ld*tt,k)<0.?-1.:1.; bool hit=false;
        for(int j=0;j<22;j++){ float f=iceD(lo+ld*tt,k)*s0; if(f<8e-4){ hit=j>0||tt>3e-3; break; } tt+=max(f*.92,1e-3); if(tt>te) break; }
        if(hit&&tt<h.t){ h.t=tt; h.m=4; vec3 q=lo+tt*ld; float ca=dot(-q,ld); h.uv=vec2(2.,exp(-3.*dot(q+ld*ca,q+ld*ca)));
          vec2 e=vec2(.004,-.004); vec3 gg=e.xyy*iceD(q+e.xyy,k)+e.yyx*iceD(q+e.yyx,k)+e.yxy*iceD(q+e.yxy,k)+e.xxx*iceD(q+e.xxx,k); h.n=iceR[i]*normalize(gg); } }` : '';
      return {
        kind: 'glass',
        needs: ['cone', 'disk'],
        decl: `${condensation ? 'uniform sampler2D tDrops;\n' : ''}${ice ? 'uniform mat3 iceR[3]; uniform vec3 iceC[3];\n' : ''}const vec3 GC=${fvec3([X, 0, Z])}; const float GH=11.4, G0=2.72, G1=.055, GW=.2, GB=1.25, GL=8.9;\n`,
        funcs: `
float Ro(float y){return G0+G1*y;}
${ice ? `float iceD(vec3 q,float k){ vec3 a=abs(q)-vec3(.70,.66,.72); float d=length(max(a,0.))+min(max(a.x,max(a.y,a.z)),0.)-.30;
  return d+.045*sin(q.x*3.1+k*2.)*sin(q.y*2.7+k)*sin(q.z*2.9+1.)+.018*sin(q.y*6.3+k)*sin(q.x*5.1+q.z*4.); }
bool inIce(vec3 p){ for(int i=0;i<3;i++){ vec3 q=(p-iceC[i])*iceR[i]; if(dot(q,q)<2.4&&iceD(q,float(i))<0.) return true; } return false; }
` : ''}`,
        medium: `  vec3 q=p-GC; float r=length(q.xz);
  if(q.y>.02&&q.y<GH&&r<Ro(q.y)){
    if(q.y>GB&&r<Ro(q.y)-GW){ ${ice ? 'if(inIce(q)) return 1.25; ' : ''}return q.y<GL?1.333:1.; }
    return 1.5; }
`,
        trace: { glass: `  if(clr){ // glass of water
    vec3 o=ro-GC; float A=dot(rd.xz,rd.xz),B=dot(o.xz,rd.xz),C=dot(o.xz,o.xz)-11.7;
    if(B*B-A*C>0.||C<0.){
      if(cone(o,rd,G0,G1,.02,GH,h.t,t,n)){ h.t=t; h.m=4; vec3 q=o+t*rd;
        float rim=smoothstep(GH-.12,GH,q.y); h.n=normalize(n+vec3(0.,rim*1.2,0.)); h.uv=vec2(1.,0.);${drops} }
      if(cone(o,rd,G0-GW,G1,GB,GH,h.t,t,n)){ h.t=t; h.m=4; vec3 q=o+t*rd; float rim=smoothstep(GH-.12,GH,q.y);
        float bt=1.-smoothstep(GB,GB+.35,q.y); h.n=normalize(n+vec3(0.,rim*1.2-bt*1.1,0.)); h.uv=vec2(0.); if(rim>0.) h.n=normalize(vec3(n.x,-n.y-rim,n.z)); }
      if(disk(o,rd,.02,Ro(0.),h.t,t)){h.t=t;h.m=4;h.n=vec3(0.,-1.,0.);h.uv=vec2(0.);}
      if(disk(o,rd,GB,Ro(GB)-GW,h.t,t)){h.t=t;h.m=4;h.n=vec3(0.,1.,0.);h.uv=vec2(0.);}
      if(disk(o,rd,GH,Ro(GH),h.t,t)){ vec2 q=o.xz+t*rd.xz; float r=length(q),r0=Ro(GH)-GW; if(r>r0){h.t=t;h.m=4;h.uv=vec2(0.); h.n=normalize(vec3(q.x/r*((r-r0)/GW*2.-1.),.8,q.y/r*((r-r0)/GW*2.-1.)));} }
      if(disk(o,rd,GL,Ro(GL)-GW,h.t,t)){ vec2 q=o.xz+t*rd.xz; float r=length(q), men=smoothstep(.35,0.,Ro(GL)-GW-r); h.t=t;h.m=4;h.uv=vec2(0.);
        h.n=normalize(vec3(-q.x/r*men*.8+.03*sin(q.x*3.+q.y*2.),1.,-q.y/r*men*.8+.03*sin(q.y*3.7-q.x))); }${cubes}
    }
  }
` },
        shadow: { glass: `  vec3 o=ro-GC; float A=dot(rd.xz,rd.xz); t=-dot(o.xz,rd.xz)/A;
  if(t>0.){ vec3 q=o+t*rd; float k=length(q.xz)/3.05; if(k<1.12&&q.y>-3.&&q.y<GH+1.){
     float wat=smoothstep(GL+.4,GL-.4,q.y)*smoothstep(-3.,1.,q.y);
     float cl=mix(.82,.45,smoothstep(.75,1.,k)), cw=mix(1.75,.16,smoothstep(.12,.72,k));
     T*=mix(1.,mix(cl,cw,wat),smoothstep(1.12,1.0,k)*smoothstep(GH+1.,GH,q.y)); } }
` },
        scatter: ice ? `      if(h.uv.x>1.5&&n2<1.29&&n2>1.2){ float kk=h.uv.y; if(rnd().x<.10+.42*kk){ L+=T*vec3(.74,.69,.62)*(.50+.80*smoothstep(6.5,9.8,p.y)); break; } }` : '',
        see: home ? '||p.x>5.2' : `||length(p.xz-${`vec2(${fnum(X)},${fnum(Z)})`})<3.4`,
      };
    },
  };
}
