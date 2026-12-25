/**
 * The painted look, shared by everything that is not a character: colours are
 * authored as they appear on screen, so none of these go through lighting or
 * tone mapping. `uDay` runs 0 (three in the morning) to 1 (dawn).
 */
export const COMMON = /* glsl */ `
precision highp float;
uniform float uT, uDay;
uniform vec3 c0, c1, c2, uMoon, uP;
uniform vec4 uGlow;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec3 haze(){return mix(mix(c1,c2,.62),vec3(.83,.94,.97),uDay);}
vec3 fogged(vec3 c,vec3 w){float d=distance(w,cameraPosition)*.0125;return mix(c,haze(),1.-exp(-d*d));}
`

export const SKY = {
  vert: /* glsl */ `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w*.99999;}`,
  frag: /* glsl */ `varying vec3 vD;
float bl(vec2 p){float a=.55,s=0.;for(int i=0;i<4;i++){float v=ns(p);s+=a*(1.-abs(v*2.-1.));p=mat2(1.6,1.2,-1.2,1.6)*p+7.7;a*=.45;}return s;}
float rg(float x,float s){float a=.55,v=0.;for(int i=0;i<5;i++){v+=a*(1.-abs(ns(vec2(x,s))*2.-1.));x=x*2.03+3.7;a*=.42;}return v;}
void main(){
  vec3 d=normalize(vD);float az=atan(d.x,-d.z),y=d.y;
  vec3 up=normalize(cross(vec3(1,0,0),uMoon)),rt=normalize(cross(uMoon,up));
  float ang=acos(clamp(dot(d,uMoon),-1.,1.)),R=.135;
  float yy=clamp(y*1.5,0.,1.);
  vec3 nt=mix(c2,c1,smoothstep(0.,.32,yy));nt=mix(nt,c0,smoothstep(.2,.8,yy));
  vec3 dy=mix(vec3(.93,.98,.98),vec3(.72,.89,.95),smoothstep(0.,.45,yy));dy=mix(dy,vec3(.42,.72,.89),smoothstep(.3,1.,yy));
  vec3 c=mix(nt,dy,uDay);
  float night=1.-uDay;
  if(y>-.02){
    // stars, two depths
    for(int i=0;i<2;i++){float k=i==0?34.:70.;vec2 q=vec2(az*cos(y)*k,y*k*1.2),g=floor(q);float a=h21(g+float(i)*17.);if(a>.9){vec2 o=fract(q)-.5-(vec2(h21(g+3.),h21(g+9.))-.5)*.6;c+=vec3(.75,.93,1.)*smoothstep(.13*(a-.88)*9.,0.,length(o))*(.65+.35*sin(uT*(1.+a*2.)+a*90.))*night*smoothstep(.04,.3,y);}}
    // aurora, hung from wandering lines
    if(night>.02){for(int i=0;i<3;i++){float k=float(i),x=az*(1.+k*.3)+k*3.1;float ln=.20+k*.075+.07*sin(x*1.9+uT*.13+k)+.04*sin(x*4.7-uT*.2);float u=y-ln,ray=.45+.55*ns(vec2(x*24.+sin(uT*.3+x*3.)*1.5,uT*.4+k*9.));
      float cu=smoothstep(-.02,.012,u)*exp(-max(u,0.)*(6.2-k*.9))*ray*(.4+.6*ns(vec2(x*2.2-uT*.1,k)));
      c+=mix(vec3(.10,.90,.68),vec3(.22,.46,.95),clamp(u*3.6+k*.12,0.,1.))*cu*.26*night;}}
  }
  // the moon, or the sun it turns into
  float gl=exp(-max(ang-R,0.)*4.4);c+=mix(vec3(.20,.42,.44),vec3(.22,.18,.12),uDay)*gl*.55;
  vec2 q=vec2(dot(d,rt),dot(d,up))/R;
  float mar=fb(q*1.7+4.3),cr=fb(q*5.+1.7);vec3 mc=mix(vec3(.93,.985,.95),vec3(.62,.82,.85),smoothstep(.42,.72,mar)*.75+smoothstep(.55,.75,cr)*.18)*vec3(.86,.96,1.);
  mc*=mix(1.,.8,smoothstep(.3,1.,length(q))*.7-q.y*.18);mc=mix(mc,vec3(1.),uDay);
  c=mix(c,mc,smoothstep(R+.0012,R-.0012,ang));
  // peaks standing out of the cloud, three ranges deep
  float to=clamp(-az*3.,-1.,1.);
  for(int i=0;i<3;i++){float k=float(i),x=az*(2.2+k*.8)+k*5.7+2.3,ht=(.20-.045*k)*pow(rg(x,k*9.+1.),1.8)*(.35+.65*smoothstep(.1,.9,abs(az)))+.012,top=ht-.008*k,in_=smoothstep(top+.0012,top-.0012,y);
    if(in_>0.){float sl=(rg(x+.012,k*9.+1.)-rg(x-.012,k*9.+1.))/.024,dn=top-y,cv=fb(vec2(x*9.+dn*clamp(sl*1.5,-1.,1.)*18.,y*26.+k*3.)),lit=clamp(.46+sl*to*.42+(cv-.5)*1.5,0.,1.);
      vec3 ro=mix(mix(c0*.9,c1*1.25,lit),mix(vec3(.42,.60,.74),vec3(.70,.84,.91),lit),uDay),sw=mix(mix(c1*1.35,vec3(.56,.78,.88),lit),mix(vec3(.70,.84,.93),vec3(1.),lit),uDay);
      vec3 m=mix(ro,sw,smoothstep(.02,-.02,dn-.05+(cv-.5)*.1)*(.9-k*.22));
      c=mix(c,mix(m,haze(),clamp(.40-k*.1+smoothstep(0.,ht+.01,dn)*.55,0.,.95)),in_);}}
  // the sea of cloud underneath, properly in perspective so it slides as you walk
  if(y<.035){
    float e=max(-y,.0008),far=min(26./e,2600.);vec2 w=(cameraPosition.xz+normalize(d.xz)*far)*.0085+vec2(uT*.010,uT*.004);
    float cr=exp(-far*.0035),big=fb(w*.45),v=mix(.30,bl(w)*.62,cr)+big*.5,w2=mix(.30,bl(w+normalize(uMoon.xz)*.16)*.62,cr)+big*.5;
    float li=clamp((v-w2)*2.6+.42+(v-.62)*1.1,0.,1.)*(.45+.7*exp(-abs(az)*1.1));
    vec3 sh=mix(mix(c1*.55,c0,.25),vec3(.70,.84,.92),uDay),hi=mix(c2*1.35+vec3(.06,.10,.11),vec3(1.),uDay);
    vec3 cl=mix(sh,hi,smoothstep(.1,.95,li));cl=mix(cl,haze(),exp(-e*6.)*.92);
    c=mix(c,cl,smoothstep(.03,-.03,y+(ns(vec2(az*26.,uT*.05))-.5)*.022+(ns(vec2(az*9.,3.))-.5)*.03));
  }
  c+=(h21(gl_FragCoord.xy+fract(uT))-.5)*.012;gl_FragColor=vec4(c,1.);
}`,
}

export const GRASS = {
  vert: /* glsl */ `attribute vec3 iPos;attribute vec4 iP;uniform float uWind;varying float vY,vH,vPush;varying vec3 vW;
void main(){
  vec4 b=modelMatrix*vec4(iPos,1.);float y=position.y,h=iP.y;
  vec2 lean=vec2(cos(iP.x),sin(iP.x))*iP.z;
  float g=ns(b.xz*.22+vec2(uT*.55,uT*.2));
  lean+=vec2(.75,-.3)*(.08+g*.42+.05*sin(uT*2.6+iP.w*40.))*uWind;
  vec2 d=b.xz-uP.xz;float l=length(d);vPush=exp(-l*l*2.6)*step(abs(b.y-uP.y),1.4);lean+=d/max(l,.05)*vPush*1.1;h*=1.-vPush*.35;
  float far=distance(b.xyz,cameraPosition);h*=smoothstep(.6,3.4,far);
  vec3 side=normalize(cross(vec3(0,1,0),cameraPosition-b.xyz)+vec3(cos(iP.x),0.,sin(iP.x))*.35);
  vec3 p=b.xyz;p+=side*position.x*(.0085+.008*iP.w)*(1.+far*.045)*(1.-y*y*.8);p.xz+=lean*h*y*y;p.y+=h*(y-.45*min(dot(lean,lean),1.6)*y*y);
  vY=y;vH=iP.w;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`,
  frag: /* glsl */ `varying float vY,vH,vPush;varying vec3 vW;
void main(){
  vec3 lo=mix(mix(c0,vec3(.02,.15,.19),.75),vec3(.12,.46,.46),uDay),mid=mix(mix(c1,vec3(.09,.38,.38),.78),vec3(.22,.60,.55),uDay),hi=mix(mix(c2,vec3(.50,.90,.77),.78),vec3(.66,.95,.83),uDay);
  vec3 c=mix(lo,mid,smoothstep(0.,.65,vY));c=mix(c,hi,smoothstep(.2,.95,vY)*(.10+.9*smoothstep(.80,.97,vH)));
  float patchy=ns(vW.xz*.35)*.6+ns(vW.xz*1.3)*.4;c*=.62+.72*patchy;
  vec3 g=vW-uGlow.xyz;c+=mix(vec3(.30,.62,.62),vec3(.2),uDay)*uGlow.w*exp(-dot(g,g)*.05)*(.25+.75*vY)*.5;
  c*=1.-vPush*.42*(1.-vY*.6);
  gl_FragColor=vec4(fogged(c,vW),1.);
}`,
}

export const EARTH = {
  vert: /* glsl */ `attribute float aTop;varying float vTop,vD;varying vec3 vW,vN;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
vD=-position.y;p=modelMatrix*p;vN=normalize(mat3(modelMatrix)*n);vW=p.xyz;vTop=aTop;gl_Position=projectionMatrix*viewMatrix*p;}`,
  frag: /* glsl */ `varying float vTop,vD;varying vec3 vW,vN;
void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vW);
  float a=atan(n.x,n.z),st=fb(vec2(a*5.+vW.y*.6,vW.y*2.2)),cr=fb(vW.xz*1.4+vW.y*1.9);
  vec3 hi=mix(mix(c1*.95,vec3(.10,.38,.42),.6),vec3(.17,.50,.54),uDay),lo=mix(c0*.9+vec3(.0,.02,.03),vec3(.10,.33,.42),uDay);
  vec3 c=mix(hi,lo,clamp(vD*.22+(st-.5)*1.1,0.,1.));c*=.78+.5*cr;
  // the clods are lit from behind by the moon, so their edges carry the light
  c+=mix(c2,vec3(.7,.9,.9),uDay)*(pow(1.-abs(dot(n,v)),3.)*.42+max(dot(n,uMoon),0.)*.20);
  vec3 tp=mix(mix(c1,vec3(.03,.22,.25),.8),vec3(.17,.53,.50),uDay)*(.8+.4*ns(vW.xz*.35));
  vec3 g=vW-uGlow.xyz;tp+=mix(vec3(.30,.62,.62),vec3(.15),uDay)*uGlow.w*exp(-dot(g,g)*.05)*.25;
  vec2 q=vW.xz-uP.xz;tp*=1.-.45*exp(-dot(q,q)*3.);
  gl_FragColor=vec4(fogged(mix(c,tp,smoothstep(.4,.9,vTop)),vW),1.);
}`,
}

export const PINE = {
  vert: /* glsl */ `attribute float aE;varying float vE,vY;varying vec3 vW,vN;
void main(){vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);vY=position.y;p.x+=sin(uT*.9+p.z)*.035*position.y*position.y*.25;vE=aE;vN=normalize(mat3(instanceMatrix)*normal);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  frag: /* glsl */ `varying float vE,vY;varying vec3 vW,vN;
void main(){
  float n=distance(vW,cameraPosition);if(n<4.5&&h21(floor(gl_FragCoord.xy))>smoothstep(2.4,4.5,n))discard;
  vec3 lo=mix(c0*.7+vec3(0.,.035,.05),vec3(.10,.36,.40),uDay),hi=mix(mix(c1,vec3(.08,.38,.38),.6),vec3(.26,.62,.57),uDay);
  vec3 c=mix(lo,hi,vE*vE*.55+.05*vY);
  c+=mix(c2,vec3(.6,.8,.75),uDay)*max(dot(normalize(vN),uMoon),0.)*vE*.35;
  gl_FragColor=vec4(fogged(c,vW),1.);
}`,
}

/** Lines that draw themselves: one thin prism per segment, grown by uK. */
export const INK = {
  vert: /* glsl */ `attribute vec3 iA,iB;attribute float iO;uniform float uK,uW;varying vec3 vW;
void main(){float g=clamp(uK-iO,0.,1.);vec3 b=mix(iA,iB,g),d=iB-iA,u=normalize(d),s=normalize(abs(u.y)>.9?cross(u,vec3(1,0,0)):cross(u,vec3(0,1,0))),t=cross(u,s);
vec4 p=modelMatrix*vec4(mix(iA-u*uW*.5,b,position.y)+(s*position.x+t*position.z)*uW*step(.001,g),1.);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  frag: /* glsl */ `varying vec3 vW;uniform float uA;void main(){gl_FragColor=vec4(fogged(mix(vec3(.89,.97,1.),vec3(.06,.26,.36),uDay),vW),uA);}`,
}

export const BOARD = {
  vert: /* glsl */ `varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 p=modelMatrix*vec4(position,1.);vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  frag: /* glsl */ `varying vec2 vU;varying vec3 vW;uniform sampler2D map;uniform float uOn,uRatio,uNear;
void main(){vec2 q=abs(vU-.5)*vec2(uRatio,1.)-vec2(uRatio,1.)*.5+.028;float r=length(max(q,0.))-.028;float a=smoothstep(.003,-.003,r)*uNear;if(a<.01)discard;
vec3 t=gl_FrontFacing?texture2D(map,vU).rgb:vec3(.05,.12,.18);t=mix(mix(vec3(.04,.10,.16),haze(),.3),t,gl_FrontFacing?uOn:1.);
gl_FragColor=vec4(mix(t,fogged(t,vW),1.-.45*uOn),a);}`,
}

/** Loose letters, the same ones that fall past them on the home page. */
export const LETTERS = {
  vert: /* glsl */ `attribute float aG;varying float vG,vA;uniform float uPx;
void main(){vec3 b=vec3(46.,20.,46.),p=position*b;p.y+=uT*(.22+.3*fract(aG*7.31));p.x+=sin(uT*.35+aG)*.7;vec3 o=vec3(uP.x,uP.y+5.,uP.z)-b*.5;p=mod(p-o,b)+o;
vec4 v=viewMatrix*vec4(p,1.);vG=mod(aG,16.);vec3 e=abs(p-(o+b*.5))/(b*.5);vA=(1.-smoothstep(.6,1.,max(e.x,max(e.y,e.z))))*smoothstep(4.,9.,-v.z)*(.16+.34*fract(aG*3.7));gl_Position=projectionMatrix*v;gl_PointSize=min(uPx*(.16+.12*fract(aG*5.13))/-v.z,uPx*.022);}`,
  frag: /* glsl */ `varying float vG,vA;uniform sampler2D map;void main(){vec2 g=vec2(mod(vG,4.),floor(vG/4.));float a=texture2D(map,(g+vec2(gl_PointCoord.x,gl_PointCoord.y))/4.).a*vA;if(a<.01)discard;gl_FragColor=vec4(mix(vec3(.80,.97,1.),vec3(.10,.38,.48),uDay),a);}`,
}

export const FLOWERS = {
  vert: /* glsl */ `varying float vF;uniform float uPx;void main(){vec4 w=modelMatrix*vec4(position,1.);w.x+=sin(uT*1.7+w.z*2.)*.05;vec4 v=viewMatrix*w;float d=distance(w.xyz,cameraPosition)*.0125;vF=exp(-d*d);gl_Position=projectionMatrix*v;gl_PointSize=min(uPx*.045/-v.z,uPx*.0075)*smoothstep(4.5,7.5,-v.z);}`,
  frag: /* glsl */ `varying float vF;void main(){vec2 p=gl_PointCoord-.5;float a=atan(p.y,p.x),r=length(p);float s=smoothstep(.02,-.04,r-.34-.1*cos(a*5.));if(s<.02)discard;vec3 c=mix(vec3(.90,.98,1.),vec3(1.,.93,.62),smoothstep(.13,.09,r));gl_FragColor=vec4(c,s*vF);}`,
}
