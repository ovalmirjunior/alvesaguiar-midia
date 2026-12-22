// Shared shader text of the path tracer: one stratified sample per pass, analytic surfaces, true refraction.
// Parts add their own text through core/compose.js. No part-specific code lives here.

export const HEAD = `precision highp float; precision highp int; precision highp sampler2D;
out vec4 outC;
uniform vec2 res, jit; uniform int S;
uniform vec3 camP, camR, camU, camF; uniform float tanH, focus, aperture;
uniform sampler2D tEnv, tBN;
uniform vec3 KV, RV, KN, RN; uniform float KA, RA;
#define PI 3.14159265
`;

// random numbers and hit record
export const RND = `
int dim=0; ivec2 px;
vec2 rnd(){
  int d=dim++; uint i=uint(S);
  i=(i*uint(2*((d*5)%16)+1)+uint(d*23))&63u; i^=i>>3; i=(i*uint(2*((d*3)%16)+5)+uint(d*7))&63u;
  if(d==0) i=uint(S);
  float a=texelFetch(tBN,(px+ivec2(d*19,d*37))&63,0).r, b=texelFetch(tBN,(px+ivec2(31+d*11,17+d*43))&63,0).r;
  return fract(vec2(a,b)+float(i)*vec2(.7548776662,.5698402910));
}
struct Hit{float t; vec3 n; int m; vec2 uv;};
float sq(float x){return x*x;}
`;

// environment
export const ENV = `
vec3 envBase(vec3 d){
  vec3 c=mix(vec3(.020,.012,.008),vec3(.060,.033,.018),smoothstep(-.25,.3,d.y));
  c+=vec3(.62,.36,.18)*pow(max(dot(d,normalize(vec3(-.35,.85,-.2))),0.),4.)*.8;
  c+=vec3(.16,.12,.09)*smoothstep(-.1,1.,d.z)*smoothstep(-.3,.3,d.y);
  return c;
}
vec3 env(vec3 d,float lod){
  vec3 c=envBase(d);
  vec2 q=vec2(atan(d.x,-d.z)/1.4+.5, asin(clamp(d.y,-1.,1.))/.7+.5);
  if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) c+=textureLod(tEnv,q,lod).rgb;
  return c;
}
`;

// hit functions, added only when a part asks for them
export const HITS = {
  boxHit: `
bool boxHit(vec3 o,vec3 d,vec3 h,float tmax,out float t,out vec3 n){
  vec3 m=1./d, a=m*o, k=abs(m)*h, t1=-a-k, t2=-a+k;
  float tn=max(max(t1.x,t1.y),t1.z), tf=min(min(t2.x,t2.y),t2.z);
  if(tn>tf||tf<1e-3) return false;
  if(tn>1e-3){t=tn; n=-sign(d)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz);}
  else {t=tf; n=sign(d)*step(t2.xyz,t2.yzx)*step(t2.xyz,t2.zxy);}
  return t<tmax;
}
`,
  bevel: `
vec3 bevel(vec3 p,vec3 h,vec3 n,float b){ vec3 e=clamp((abs(p)-(h-b))/b,0.,1.); return normalize(n+(1.-abs(n))*sign(p)*e*e); }
`,
  cone: `
// cone side: radius a+b*y
bool cone(vec3 o,vec3 d,float a,float b,float y0,float y1,float tmax,out float t,out vec3 n){
  float r=a+b*o.y, A=dot(d.xz,d.xz)-b*b*d.y*d.y, B=dot(o.xz,d.xz)-r*b*d.y, C=dot(o.xz,o.xz)-r*r, D=B*B-A*C;
  if(D<0.) return false; D=sqrt(D);
  for(int i=0;i<2;i++){ t=(-B+(i==0?-D:D))/A; float y=o.y+t*d.y;
    if(t>1e-3&&t<tmax&&y>y0&&y<y1){ vec3 q=o+t*d; n=normalize(vec3(q.x,-b*(a+b*y),q.z)); return true; } }
  return false;
}
`,
  disk: `
bool disk(vec3 o,vec3 d,float y,float r,float tmax,out float t){ t=(y-o.y)/d.y; if(t<1e-3||t>tmax) return false; vec2 q=o.xz+t*d.xz; return dot(q,q)<r*r; }
`,
};

// light rectangles
export const RECT = `
bool rect(vec3 ro,vec3 rd,vec3 c,vec3 u,vec3 v,vec3 n,float tmax,out float t){
  float dn=dot(rd,n); if(dn>-1e-4) return false; t=dot(c-ro,n)/dn; if(t<1e-3||t>tmax) return false;
  vec3 q=ro+t*rd-c; return abs(dot(q,u))<dot(u,u)&&abs(dot(q,v))<dot(v,v);
}
`;

export const traceFn = body => `
bool trace(vec3 ro,vec3 rd,bool lights,bool clr,out Hit h){
  h.t=1e4; h.m=0; float t; vec3 n; vec2 uv; int m;
${body}
  if(lights){
    if(rect(ro,rd,KC,KU,KV,KN,h.t,t)){h.t=t;h.m=7;}
    if(rect(ro,rd,RC,RU,RV,RN,h.t,t)){h.t=t;h.m=8;}
  }
  return h.m>0;
}
`;

// transmittance towards a light, clear objects focus or absorb a part
export const shadowFn = body => `
float shadow(vec3 ro,vec3 rd,float tm){
  float t; vec3 n; vec2 uv; int m; float T=1.;
${body}
  return T;
}
`;

// direct light; `pool` is the lit circle on the table
export const directFn = pool => `
float ggxNEE(vec3 n,vec3 v,vec3 l,float a){ vec3 h=normalize(v+l); float nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.02),vh=max(dot(v,h),0.);
  float a2=a*a,d=a2/(PI*sq(nh*nh*(a2-1.)+1.)),F=.04+.96*pow(1.-vh,5.),k=a*.5; return d*F*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec3 direct(vec3 p,vec3 gn,vec3 n,vec3 v,vec3 alb,float rough,bool spec,float trl,int nl0){
  vec3 L=vec3(0.); float pool=mix(.16,1.,smoothstep(25.,6.5,length((p.xz-${pool})*vec2(1.15,.92))));
  for(int i=0;i<nl0;i++){
    vec2 u=rnd()*2.-1.; vec3 c=i==0?KC+KU*u.x+KV*u.y:RC+RU*u.x+RV*u.y; vec3 l=c-p; float d2=dot(l,l); l/=sqrt(d2);
    float g=dot(gn,l), nl=max(dot(n,l),0.);
    float ln=max(-dot(l,i==0?KN:RN),0.), G=ln*(i==0?KA:RA)/d2; if(G<=0.) continue;
    if(g<=0.){ if(trl>0.) L+=alb*trl*(-g)*G*(i==0?KE:RE)/PI; continue; }
    if(nl<=0.) continue;
    float s=shadow(p+gn*.012,l,sqrt(d2)-.1); if(s<=0.) continue;
    vec3 b=alb/PI; if(spec) b+=ggxNEE(n,v,l,rough*rough);
    L+=b*nl*G*s*(i==0?KE*pool:RE);
  }
  return L;
}
mat3 basis(vec3 n){ vec3 a=abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.); vec3 t=normalize(cross(a,n)); return mat3(t,cross(n,t),n); }
vec3 ggxH(vec3 n,float a,vec2 u){ float c=sqrt((1.-u.x)/(1.+(a*a-1.)*u.x)),s=sqrt(max(0.,1.-c*c)),f=2.*PI*u.y; return basis(n)*vec3(s*cos(f),s*sin(f),c); }
vec3 cosD(vec3 n,vec2 u){ float r=sqrt(u.x),f=2.*PI*u.y; return basis(n)*vec3(r*cos(f),r*sin(f),sqrt(1.-u.x)); }
`;

// refraction block for clear surfaces (material 4); only when a clear part is in the scene
export const clearBlock = ({ absorb, scatter, see }) => `
    if(h.m==4){
      float n1=medium(p-rd*3e-3),n2=medium(p+rd*3e-3);
${absorb}
      if(abs(n1-n2)<1e-3){ ro=p+rd*3e-3; continue; }
${scatter}
      vec3 n=dot(rd,h.n)<0.?h.n:-h.n; float c=max(-dot(rd,n),.001),e=n1/n2,s2=e*e*(1.-c*c);
      if(diff==0&&(s2>=1.${see}||max(abs(h.n.x),max(abs(h.n.y),abs(h.n.z)))<.985)) see=true; if(s2>=1.){ rd=reflect(rd,n); ro=p+rd*3e-3; continue; }
      float ct=sqrt(1.-s2),rs=(n1*c-n2*ct)/(n1*c+n2*ct),rp=(n1*ct-n2*c)/(n1*ct+n2*c),F=.5*(rs*rs+rp*rp);
      float pr=first?clamp(F,.22,.8):clamp(F,.02,.98); first=false;
      if(rnd().x<pr){ T*=F/pr; rd=reflect(rd,n); if(diff==0) see=true; } else { T*=(1.-F)/(1.-pr); rd=normalize(e*rd+(e*c-ct)*n); }
      ro=p+rd*3e-3; continue;
    }
`;

export const pathFn = (clear, shade) => `
vec3 path(vec3 ro,vec3 rd,vec3 chief){
  vec3 L=vec3(0.),T=vec3(1.); bool see=false; float lod=0.; vec3 rd0=rd; int diff=0; bool first=true;
  for(int i=0;i<16;i++){
    Hit h; bool ok=trace(ro,rd,see,diff==0,h);
    if(!ok){ L+=T*env(dot(rd,rd0)>.999995?chief:rd,lod); break; }
    if(h.m==7||h.m==8){ L+=T*(h.m==7?KE*.7:RE*.55); break; }
    vec3 p=ro+rd*h.t, v=-rd;
${clear}
    first=false;
    vec3 gn=dot(rd,h.n)<0.?h.n:-h.n, n=gn, alb=vec3(.5); float rough=.5,coat=1.,trl=0.; bool metal=false; vec3 F0=vec3(.04);
    ${shade}
    if(metal){ vec3 hv=ggxH(n,rough*rough,rnd()); rd=reflect(rd,hv); if(dot(rd,gn)<=0.) rd=reflect(rd,gn); T*=F0+(1.-F0)*pow(1.-max(dot(hv,v),0.),5.); lod=max(lod,2.5); see=see||diff==0; ro=p+gn*.01; continue; }
    bool neeSpec=coat>0.&&rough>.15;
    vec3 D=direct(p,gn,n,v,alb,rough,neeSpec&&diff==0,trl,diff==0?2:1);
    L+=T*min(D,vec3(14.));
    if(diff>=1){ L+=T*alb*vec3(.075,.05,.034); break; }
    float F=coat*(.04+.96*pow(1.-max(dot(n,v),0.),5.)); if(neeSpec) F*=1.-rough*.5;
    float pr=coat>0.?clamp(F*1.6,.16,.75):0.; vec2 u=rnd();
    if(rnd().x<pr){ T*=F/pr; vec3 hv=ggxH(n,rough*rough,u); rd=reflect(rd,hv); if(rd.y*gn.y<0.&&dot(rd,gn)<=0.) rd=reflect(rd,gn); see=!neeSpec; lod=max(lod,neeSpec?3.:0.); }
    else { T*=alb*(1.-F)/(1.-pr); rd=cosD(n,u); if(dot(rd,gn)<=0.) rd=reflect(rd,gn); diff++; see=false; lod=7.; }
    ro=p+gn*.012;
  }
  return L;
}
`;

export const MAIN = `
void main(){
  px=ivec2(gl_FragCoord.xy); vec2 q=(gl_FragCoord.xy-.5+jit-.5*res)/(.5*res.y)*tanH;
  vec3 d=camF+camR*q.x+camU*q.y, fp=camP+d*focus; vec2 u=rnd(); float r=sqrt(u.x)*aperture,f=2.*PI*u.y;
  vec3 o=camP+(camR*cos(f)+camU*sin(f))*r;
  vec3 c=path(o,normalize(fp-o),normalize(d)); if(!(c.r+c.g+c.b<1e5)) c=vec3(0.);
  float mx=max(c.r,max(c.g,c.b)); if(mx>9.) c*=9./mx;
  float lu=dot(c,vec3(.35,.5,.15)); outC=vec4(c,lu*lu);
}`;

export const WOOD = `
precision highp float; out vec4 outC; uniform vec2 res;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+17.1;a*=.5;}return s;}
void main(){
  vec2 p=gl_FragCoord.xy/res*56.;               // cm, planks along x
  float W=12., id=floor(p.y/W), y=fract(p.y/W)*W, sd=h1(vec2(id,3.7)), sx=p.x+sd*90.;
  float cy=y-W*.5+(sd-.5)*5.+2.2*(fb(vec2(sx*.045,id*7.))-.5), dep=1.6+sd*2.2+2.4*(fb(vec2(sx*.03+5.,id*3.))-.3);
  float rr=length(vec2(cy,dep))+.32*(fb(vec2(sx*.10,y*.8+id*9.))-.5)+.05*ns(vec2(sx*.6,y*7.));
  float g=fract(rr*1.35+sd*3.), ring=smoothstep(0.,.72,g)*smoothstep(1.,.88,g);
  float fib=ns(vec2(sx*.9,y*34.))*.6+ns(vec2(sx*2.6,y*80.))*.4;
  float pore=.35*smoothstep(.66,.86,ns(vec2(sx*1.15,y*26.+3.)))*(.35+.65*(1.-ring));
  float mot=fb(vec2(sx*.12,y*.35+id*5.));
  vec3 a=vec3(.270,.140,.068),b=vec3(.105,.046,.021);
  vec3 c=mix(a,b,ring*.62); c*=.74+.40*fib; c*=.72+.58*mot; c*=mix(.86,1.12,sd); c=mix(c,c*vec3(.34,.29,.26),pore*.75);
  float e=min(y,W-y), seam=smoothstep(.045,.012,e); c*=1.-.86*seam; c*=.84+.16*smoothstep(0.,.35,e);
  float ht=.80-.10*ring-.10*fib-.34*pore-.8*seam-.25*smoothstep(.14,.0,e);
  outC=vec4(sqrt(clamp(c,0.,1.)),clamp(ht,0.,1.));
}`;

export const FINE = `
precision highp float; out vec4 outC; uniform vec2 res;
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*91.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
void main(){ vec2 p=gl_FragCoord.xy/res*15.; p.y+=.10*sin(p.x*.8)+.05*sin(p.x*2.1+1.);
  float f=.45*ns(vec2(p.x*1.3,p.y*22.))+.35*ns(vec2(p.x*2.6+9.,p.y*47.))+.20*ns(vec2(p.x*6.,p.y*70.+3.));
  float a=ns(vec2(p.x*1.9+40.,p.y*30.)),b=ns(vec2(p.x*3.3+11.,p.y*48.+7.)); float po=max(smoothstep(.68,.80,a),.8*smoothstep(.70,.82,b));
  outC=vec4(clamp(.12+.95*f-.42*po,0.,1.)); }`;

// variance-guided filter: a neighbour counts only when it differs by less than the pixel's own sampling error
export const DEN = `
precision highp float; out vec4 outC; uniform sampler2D tA; uniform float inv,str; uniform int stp,mode; uniform ivec2 lim;
float lum(vec3 c){return dot(c,vec3(.35,.5,.15));}
vec4 at(ivec2 p){ vec4 a=texelFetch(tA,clamp(p,ivec2(0),lim),0); if(mode==1) return a; a*=inv; float l=lum(a.rgb); return vec4(a.rgb,max(a.a-l*l,0.)*inv); }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=at(p); float l=lum(c.rgb),v=0.,wv=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); v+=w*at(p+ivec2(x,y)).a; wv+=w; } v/=wv;
  float s2=str*v+l*l*1e-5+1e-8; if(mode==0){ float mx=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) if(x!=0||y!=0) mx=max(mx,lum(at(p+ivec2(x,y)).rgb)); if(l>mx*1.05){ c.rgb*=mx/l; l=mx; } }
  vec3 s=vec3(0.); float ws=0.;
  for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){ vec4 n=x==0&&y==0?c:at(p+ivec2(x,y)*stp); float dl=lum(n.rgb)-l; float w=exp(-float(x*x+y*y)/11.-dl*dl/(s2+.15*str*min(n.a,v*2.))); s+=n.rgb*w; ws+=w; }
  outC=vec4(s/ws,v*.16); }`;

export const POST = `
precision highp float; out vec4 outC; uniform sampler2D tA,tB,tB2; uniform vec2 res; uniform float inv,expo;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; v=a/b;
  return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
void main(){ vec2 uv=gl_FragCoord.xy/res; vec3 c=texelFetch(tA,ivec2(gl_FragCoord.xy),0).rgb;
  c=c*.985+texture(tB,uv).rgb*.022+texture(tB2,uv).rgb*.022;
  vec2 q=(uv-.5)*vec2(.62,1.); c*=mix(1.,.62,smoothstep(.22,.72,length(q)));
  c=aces(c*expo); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.04);
  c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  float g=h1(gl_FragCoord.xy*.731+.13)+h1(gl_FragCoord.yx*.517+3.7)-1.; c+=g*(.007+.004*(1.-l));
  outC=vec4(c,1.); }`;

export const BLUR = `
precision highp float; out vec4 outC; uniform sampler2D tA; uniform vec2 dir,res; uniform float inv,sig;
void main(){ vec2 uv=gl_FragCoord.xy/res; vec3 s=vec3(0.); float w=0.; for(int i=-14;i<=14;i++){ float x=float(i)/14.*2.6,g=exp(-.5*x*x); s+=min(texture(tA,uv+dir*x*sig).rgb*inv,vec3(6.))*g; w+=g; } outC=vec4(s/w,1.); }`;

export const COPY = 'precision highp float; out vec4 o; uniform sampler2D tA; uniform float inv; void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*2; o=vec4((texelFetch(tA,p,0)+texelFetch(tA,p+ivec2(1,0),0)+texelFetch(tA,p+ivec2(0,1),0)+texelFetch(tA,p+ivec2(1,1),0)).rgb*.25*inv,1.); }';
