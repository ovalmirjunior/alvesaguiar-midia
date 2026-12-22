// Wooden table: the plane y = 0. Its textures are drawn by two shaders at start.
import * as THREE from 'three';
import { WOOD, FINE } from '../core/glsl.js';

export function table() {
  return {
    kind: 'table',
    async init({ mat, draw }) {
      const make = (fs, n, wrap) => { const rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap, wrapT: wrap }); draw(mat(fs, { res: { value: new THREE.Vector2(n, n) } }), rt); return rt.texture; };
      return { tWood: make(WOOD, 4096, THREE.RepeatWrapping), tFine: make(FINE, 2048, THREE.MirroredRepeatWrapping) };
    },
    glsl: () => ({
      kind: 'table',
      decl: 'uniform sampler2D tWood, tFine;\n',
      trace: { floor: `  if(rd.y<0.){ t=-ro.y/rd.y; if(t>1e-3){ vec2 q=ro.xz+t*rd.xz; if(q.y>-27.&&q.y<60.&&abs(q.x)<70.){h.t=t;h.n=vec3(0.,1.,0.);h.m=1;h.uv=q;} } }\n` },
      shade: [{ order: 1, code: `if(h.m==1){ vec2 uv=h.uv/56.+.5; float l=clamp(log2(h.t*(abs(rd.y)>.3?1.:2.)/43.*.42),0.,5.)+(diff>0?4.:0.); vec4 w=textureLod(tWood,uv,l);
      float fn=diff>0?.5:textureLod(tFine,h.uv/15.+.21,l+.35).r; w.a=clamp(w.a+(fn-.5)*.55,0.,1.); alb=w.rgb*w.rgb*mix(.40,1.42,fn); if(diff==0){ float e=.025/56.; float hx=textureLod(tWood,uv+vec2(e,0.),l).a-w.a,hz=textureLod(tWood,uv+vec2(0.,e),l).a-w.a; n=normalize(vec3(-hx*.55,1.,-hz*.55)); }
      rough=mix(.52,.27,smoothstep(.35,.75,w.a)); }` }],
    }),
  };
}
