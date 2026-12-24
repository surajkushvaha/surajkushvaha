// painted sky: stars, moon and a sea of clouds, one fragment shader at reduced resolution
const FS = `precision highp float;uniform vec2 r;uniform float t,d,air,sy,au,mk;uniform vec3 m,c0,c1,c2;uniform vec2 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
// billows: folding the noise gives round cumulus tops instead of smoke
float bl(vec2 p){float a=.55,s=0.;for(int i=0;i<4;i++){float v=n(p);s+=a*(1.-abs(v*2.-1.));p=mat2(1.6,1.2,-1.2,1.6)*p+7.7;a*=.45;}return s;}
// a mountain range seen from the side: folded noise, so ridges are sharp and valleys are wide
float rg(float x,float s){float a=.55,v=0.;for(int i=0;i<5;i++){v+=a*(1.-abs(n(vec2(x,s))*2.-1.));x=x*2.03+3.7;a*=.42;}return v;}
void main(){vec2 p=gl_FragCoord.xy/r.y;p.y=1.-p.y;float asp=r.x/r.y;vec3 M=m/r.y;float y=p.y;
vec3 nt=mix(c0,c1,smoothstep(0.,.5,y));nt=mix(nt,c2,smoothstep(.4,.9,y));
vec3 dy=mix(vec3(.45,.74,.90),vec3(.78,.92,.96),smoothstep(0.,.5,y));dy=mix(dy,vec3(.95,.985,.98),smoothstep(.45,.9,y));
vec3 c=mix(nt,dy,d);
// stars
for(int i=0;i<2;i++){float k=i==0?46.:90.;vec2 q=p*k+vec2(0.,sy*k*.04),g=floor(q);float a=h(g+float(i)*17.);if(a>.9){vec2 o=fract(q)-.5-(vec2(h(g+3.),h(g+9.))-.5)*.6;float tw=.65+.35*sin(t*(1.+a*2.)+a*90.);c+=vec3(.75,.93,1.)*smoothstep(.13*(a-.88)*9.,0.,length(o))*tw*(1.-d)*smoothstep(.75,.1,y);}}
// a faint river of light across the sky
float mw=fb(vec2(p.x*1.6+p.y*1.1,p.y*2.2-p.x*.7)*1.7);float dust=fb(vec2(p.x*1.6+p.y*1.1,p.y*2.2-p.x*.7)*6.);float band=exp(-pow((p.y*1.15+p.x*.42-.62)*2.7,2.));
c+=(vec3(.05,.16,.19)*smoothstep(.45,.8,mw)*smoothstep(.8,.0,y)+vec3(.20,.34,.48)*band*smoothstep(.25,.85,mw*.6+dust*.5)*mk)*(1.-d);
// aurora: vertical curtains hung from a wandering line
if(au>.01){for(int i=0;i<3;i++){float k=float(i),x=p.x*(1.1+k*.35)+k*3.1+o.x*.03;float ln=.30+k*.07+.13*sin(x*1.7+t*.16+k)+.07*sin(x*4.1-t*.23);float up=ln-y;float ray=.45+.55*n(vec2(x*26.+sin(t*.3+x*3.)*1.5,t*.5+k*9.));float cu=smoothstep(-.03,.015,up)*exp(-max(up,0.)*(5.2-k*.9))*ray*(.55+.45*n(vec2(x*2.2-t*.12,k)));
c+=mix(vec3(.10,.95,.68),vec3(.22,.46,.95),clamp(up*3.4+k*.12,0.,1.))*cu*au*.62*(1.-d);}}
// moon
vec2 q=p-M.xy;float l=length(q),e=1.5/r.y;float gl=exp(-max(l-M.z,0.)*4.2);c+=mix(vec3(.20,.42,.44),vec3(.25,.22,.16),d)*gl*mix(.62,.5,d)*(1.-air*.35);
float mar=fb(q/M.z*1.7+4.3),cr=fb(q/M.z*5.+1.7);vec3 mc=mix(vec3(.93,.985,.95),vec3(.62,.82,.85),smoothstep(.42,.72,mar)*.75+smoothstep(.55,.75,cr)*.18);
mc*=mix(1.,.80,smoothstep(.3,1.,l/M.z)*.7+ (q.y/M.z)*.22);mc*=vec3(.86,.96,1.);mc=mix(mc,vec3(1.),d);c=mix(c,mc,smoothstep(M.z+e,M.z-e,l));
// the land: three ranges framing the moon, a lake at their feet
float land=1.-air,hz=.632,sd=abs(p.x/asp-.55)*1.7,mh=0.;
if(land>.01){float to=clamp((M.x-p.x)*3.,-1.,1.);
for(int i=0;i<3;i++){float k=float(i),x=(p.x-asp*.5+o.x*(.004+k*.006))*(1.25+k*.55)+k*5.7+2.3,q0=rg(x,k*9.+1.),ht=(.30-.075*k)*pow(q0,1.7)*(.42+.58*smoothstep(.05,.75,sd)),top=hz-ht,in_=smoothstep(top-.0012,top+.0012,y)*step(y,hz);mh=max(mh,ht);
 if(in_>0.){float sl=(rg(x+.012,k*9.+1.)-rg(x-.012,k*9.+1.))/.024,dn=y-top,cr=fb(vec2(x*11.+dn*clamp(sl*1.5,-1.,1.)*20.,y*26.+k*3.)),lit=clamp(.46-sl*to*.42+(cr-.5)*1.5,0.,1.);
 float sn=smoothstep(.02,-.02,dn-.075*smoothstep(.04,.2,ht)+(cr-.5)*.16);
 vec3 ro=mix(mix(c0*.9,c1*1.25,lit),mix(vec3(.42,.60,.74),vec3(.70,.84,.91),lit),d),sw=mix(mix(c1*1.35,vec3(.56,.78,.88),lit),mix(vec3(.70,.84,.93),vec3(1.),lit),d);
 vec3 mc2=mix(ro,sw,sn*(.92-k*.2));float hz2=clamp((.42-k*.17)+smoothstep(0.,ht+.01,dn)*.5,0.,.86);
 c=mix(c,mix(mc2,mix(c2*.92,vec3(.86,.95,.98),d),hz2),in_*land);}}
// water: the sky upside down, broken by ripples, with a road of moonlight
if(y>hz){float dp=(y-hz)/.11,rp=(n(vec2(p.x*22.+t*.3,(y-hz)*330./(1.+dp*2.)-t*.9))-.5);vec3 wa=mix(mix(c2*.85,c1*.75,clamp(dp,0.,1.)),mix(vec3(.84,.94,.97),vec3(.52,.77,.87),clamp(dp,0.,1.)),d);
 wa=mix(wa,mix(c1*.55,vec3(.60,.76,.85),d),smoothstep(.012,-.012,(y-hz)*1.5-mh+rp*.03)*.6);
 float ro=exp(-abs(p.x-M.x+rp*.10*(1.+dp))*(7.-dp*2.5));wa+=mix(vec3(.45,.72,.74),vec3(.30,.26,.20),d)*ro*(.35+1.1*smoothstep(.05,.32,rp));wa+=vec3(.10,.16,.18)*smoothstep(.36,.46,rp)*(1.-d*.4);
 c=mix(c,wa,land);}}
// clouds, far to near
vec2 L=normalize(M.xy-vec2(p.x,y+.12))*.035;
for(int i=0;i<4;i++){if(i>0&&air<.01)break;float k=float(i),z=1.+k*.55,lev=.60+k*.105,sc=3.1-k*.42;
 vec2 u=vec2((p.x-asp*.5+o.x*.012*z)*sc+t*.012*z+k*13.7,(y+sy*(.10+.16*k))*sc*1.35+k*5.3);
 float big=fb(u*.55+k),v=bl(u*1.25+big*.6)*.62+big*.5;
 float s=v-.60+mix((y-lev)*3.2,-.10,air);float a=smoothstep(.0,.055,s);
 float w=bl((u+L*sc*1.6)*1.25+big*.6)*.62+big*.5;float li=clamp((v-w)*3.6+.42+(.10-s)*.9,0.,1.);
 float near=exp(-length(p-M.xy)*1.35);li*=.45+near*.9;
 vec3 sh=mix(vec3(.05,.20,.31),vec3(.10,.34,.45),1.-k*.3),hi=mix(vec3(.50,.80,.82),vec3(.36,.68,.74),k*.3);
 sh=mix(sh,c1*.62,.55);hi=mix(hi,c2*1.55,.40);sh=mix(sh,vec3(.74,.87,.93),d);hi=mix(hi,vec3(1.),d);
 vec3 cc=mix(sh,hi,smoothstep(.12,.95,li));cc=mix(cc,mix(vec3(.13,.40,.49),vec3(.93,.98,.98),d),smoothstep(.1,.7,s)*.55);
 c=mix(c,cc,a*mix(k<.5?.30:0.,.42,air));}
// pines on the near shore, then the slope they stand on
if(land>.01){float gy=.752-.135*smoothstep(.10,.80,sd)+.012*n(vec2(p.x*5.,2.));vec3 pi=mix(c0*.75+c1*.10,vec3(.50,.71,.77),d);
 float ms=exp(-pow((y-hz-.012)*26.,2.))*(.45+.55*fb(vec2(p.x*3.-t*.03,y*9.)));c=mix(c,mix(c2*1.35,vec3(.97,.99,1.),d),ms*.62*land);
 for(int i=0;i<3;i++){float k=float(i),cw=.022+k*.007,x=p.x+o.x*(.012+k*.006)+k*.37,id=floor(x/cw),u=fract(x/cw)-.5,hh=(.035+.062*h(vec2(id,k)))*(.35+.65*smoothstep(.12,.62,sd))*(.8+k*.18),b=gy+k*.012,v=(b-y)/hh;u+=sin(t*.9+id)*.03*v;
 float wd=(1.-v)*.52*(.62+.38*(1.-fract(v*6.+h(vec2(id,k+4.)))));float tr=step(0.,v)*step(v,1.)*smoothstep(.02,-.02,abs(u)-wd);float gr=smoothstep(b-.002,b+.002,y);
 vec3 tc=mix(pi,mix(c2*.8,vec3(.80,.92,.95),d),(.42-k*.19)+.12*(1.-clamp(v,0.,1.)));tc+=mix(vec3(.10,.22,.24),vec3(.1),d)*smoothstep(.0,.4,u*sign(M.x-p.x))*exp(-abs(p.x-M.x)*1.3)*(1.-k*.25)*tr*(1.-gr);c=mix(c,tc,max(tr,gr)*land);}}
c*=1.-air*(1.-d)*max(.34*smoothstep(.28*asp,.45*asp,p.x+step(asp,1.)*9.),.46*smoothstep(.55,.8,y));
c+=(h(gl_FragCoord.xy+fract(t))-.5)*.012;gl_FragColor=vec4(c,1.);}`
export default function sky(cv) {
  const g = cv.getContext('webgl', { antialias: false, alpha: false }); if (!g) return () => {} // the CSS gradient shows instead
  const p = g.createProgram(); for (const [k, s] of [[g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [g.FRAGMENT_SHADER, FS]]) { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(o)); g.attachShader(p, o) }
  g.linkProgram(p); g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'a'); g.vertexAttribPointer(g.getAttribLocation(p, 'a'), 2, g.FLOAT, false, 0, 0)
  const U = Object.fromEntries(['r', 't', 'd', 'air', 'sy', 'm', 'c0', 'c1', 'c2', 'au', 'mk', 'o'].map((k) => [k, g.getUniformLocation(p, k)]))
  return (W, H, t, d, air, sy, mx, my, mr, C, au, mk, ox, oy) => {
    const q = Math.min(1, 1280 / Math.max(W, H)) // ponytail: fixed 1280px long side, make it adaptive if weak phones stutter
    if (cv.width !== Math.round(W * q)) { cv.width = Math.round(W * q); cv.height = Math.round(H * q); g.viewport(0, 0, cv.width, cv.height) }
    g.uniform2f(U.r, cv.width, cv.height); g.uniform1f(U.t, t); g.uniform1f(U.d, d); g.uniform1f(U.air, air); g.uniform1f(U.sy, sy); C.forEach((c, i) => g.uniform3f(U['c' + i], ...c)); g.uniform1f(U.au, au); g.uniform1f(U.mk, mk); g.uniform2f(U.o, ox, oy); g.uniform3f(U.m, mx * q, my * q, mr * q); g.drawArrays(g.TRIANGLES, 0, 3)
  }
}
