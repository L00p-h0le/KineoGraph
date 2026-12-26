export const sheet = { width: 0.57, height: 0.745 }

const common = `#version 300 es
  precision highp float; precision highp int;
  uniform vec4 cam;      // focal length, aspect, distance, height
  uniform vec3 light;    // exposure, dim, paper tone
  uniform vec2 look;     // elevation, sway
  const vec3 INK=vec3(.039,.039,.043);
  #define BG mix(vec3(.898,.898,.890),INK,light.z)
  vec3 toView(vec3 p){ float a=look.y; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; float c=cos(look.x),s=sin(look.x); return vec3(p.x,p.y*c-p.z*s+cam.w,p.y*s+p.z*c-cam.z); }
  vec4 project(vec3 v){ return vec4(v.x*cam.x/cam.y,v.y*cam.x,-v.z*1.02532-1.01266,-v.z); }
  float grain(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`

/** The background, with a soft shadow under the book in the light theme. */
export const room = [
  `${common} out vec2 q; void main(){ q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(q,0,1); }`,
  `${common}
  in vec2 q; out vec4 o;
  void main(){
    float c=cos(look.x),s=sin(look.x); vec3 d=vec3(q.x*cam.y/cam.x,q.y/cam.x,-1.), e=vec3(0,-cam.w,cam.z);
    d=vec3(d.x,d.y*c+d.z*s,-d.y*s+d.z*c); e=vec3(e.x,e.y*c+e.z*s,-e.y*s+e.z*c);
    vec3 col=BG; float t=(-.40-e.y)/d.y;
    if(t>0.){ vec3 p=e+d*t; float r=length(p.xz*vec2(1.,1.15)); col-=(1.-light.z)*(vec3(.30,.30,.295)*exp(-r*r*3.4)+.10*exp(-r*r*.9))*light.x*light.y; }
    o=vec4(col+(grain(gl_FragCoord.xy)-.5)/200.,1);
  }`,
] as const

export const page = [
  `${common}
  layout(location=0) in vec2 g; layout(location=1) in vec4 a; layout(location=2) in vec4 b; // a: angle, turning, open, hover. b: cell, clip, wobble, id
  uniform vec4 rect; uniform float depth;
  out vec2 vg; out vec3 vp,vn,vv; flat out vec4 fa,fb;
  vec3 leaf(vec2 g){
    float rest=.20*tanh(a.x*2.2)*(1.-smoothstep(1.9,3.,abs(a.x))); // open sheets fall gently back to either side
    float bend=rest+a.y+b.z*.025+(g.y-.5)*(.05*b.z+.12*a.y);
    vec2 p=vec2(sin(a.x),cos(a.x))*(.235+a.w*.03); float ds=g.x*${sheet.width}/8.;
    for(int i=0;i<8;i++){ float q=1.-g.x*(float(i)+.5)/8., f=a.x+bend*(1.-q*q); p+=vec2(sin(f),cos(f))*ds; }
    return vec3(p.x,(g.y-.5)*${sheet.height}+a.w*.012,p.y);
  }
  void main(){
    vec3 p=leaf(g), dx=leaf(g+vec2(.01,0))-p, dy=leaf(g+vec2(0,.01))-p;
    vp=p; vn=normalize(cross(dx,dy)); vg=g; fa=a; fb=b;
    vec3 v=toView(p); float gx=a.x<0.?1.-g.x:g.x;
    vec3 flat_=vec3(mix(rect.x,rect.z,gx),mix(rect.y,rect.w,g.y),-depth);
    float k=a.z; k=clamp(k*1.25-.25*(1.-g.x)*(1.-k),0.,1.);
    v=mix(v,flat_,k); vv=v; gl_Position=project(v);
  }`,
  `${common}
  in vec2 vg; in vec3 vp,vn,vv; flat in vec4 fa,fb; out vec4 o;
  uniform sampler2D atlas,tall,wide; uniform vec4 rect,pad,shape; uniform vec2 cells; uniform int pick; // shape: of the printed still, the portrait clip and the landscape still, then how much of the last one shows
  vec2 cover(vec2 s,float plate,float picture){ return clamp((s-.5)*min(vec2(1),vec2(plate/picture,picture/plate))+.5,.002,.998); }
  void main(){
    if(pick==1){ o=vec4((fb.w+1.)/255.,0,0,1); return; }
    float k=fa.z, hov=fa.w; vec2 uv=vec2(gl_FrontFacing?vg.x:1.-vg.x,vg.y);
    vec2 size=mix(vec2(${sheet.width},${sheet.height}),rect.zw-rect.xy,k), q=uv*size;
    vec4 m=mix(vec4(.052,.125,.052,.052),pad,k); // left, bottom, right, top
    // corners
    float rad=mix(.012,pad.x*1.6,k); vec2 c=abs(q-size*.5)-size*.5+rad; float sd=length(max(c,0.))-rad;
    float alpha=clamp(.5-sd/max(fwidth(sd),1e-5),0.,1.); if(alpha<.02) discard;
    // printed plate, always filled without stretching the picture
    vec2 inner=size-m.xy-m.zw, w=(q-m.xy)/inner, e=fwidth(w)+1e-5;
    vec2 in2=clamp(w/e+.5,0.,1.)*clamp((1.-w)/e+.5,0.,1.); float plate=in2.x*in2.y;
    vec2 cell=vec2(mod(fb.x,cells.x),floor(fb.x/cells.x));
    vec2 s=vec2(w.x,1.-w.y); float ratio=inner.x/inner.y;
    vec3 print=texture(atlas,(cell+mix(vec2(.012,.010),vec2(.988,.888),cover(s,ratio,shape.x)))/cells,-.35).rgb;
    print=mix(print,texture(tall,cover(s,ratio,shape.y)).rgb,fb.y);
    print=mix(print,texture(wide,cover(s,ratio,shape.z)).rgb,k>0.?shape.w:0.);
    // caption strip below the plate
    vec2 cw=vec2(w.x,(m.y-.012-q.y)/(inner.x*.14)); float cap=step(0.,cw.x)*step(cw.x,1.)*step(0.,cw.y)*step(cw.y,1.);
    float ink=texture(atlas,(cell+vec2(mix(.012,.988,clamp(cw.x,0.,1.)),mix(.905,.995,clamp(cw.y,0.,1.))))/cells,-.35).r*cap*(1.-smoothstep(0.,.5,k));
    vec3 paper=mix(vec3(.185,.185,.192),vec3(.77,.767,.755),light.z);
    float gray=dot(print,vec3(.3,.59,.11));
    vec3 printed=mix(mix(vec3(gray),print,.62),print,max(hov,k))*mix(mix(.92,.96,light.z),1.,k);
    vec3 col=mix(mix(paper,mix(vec3(.62),vec3(.16),light.z),ink*.85),printed,plate);
    col=mix(col,mix(paper,printed,plate),k);
    // one broad soft light, front left and above; no falloff
    vec3 n=normalize(vn), eye=normalize(vec3(0,.4,1)); if(dot(n,eye)<0.) n=-n;
    float lit=.62+.38*clamp(dot(n,normalize(vec3(-.35,.55,.85)))*.9+.1,0.,1.);
    lit*=mix(mix(.62,.86,light.z),1.,smoothstep(0.,.35,vg.x)); // darker toward the spine
    lit*=mix(mix(.86,.66,light.z*smoothstep(.5,1.3,abs(fa.x))),1.,max(smoothstep(.80,1.,vg.x),smoothstep(.86,1.,vg.y))); // each sheet shades the one behind it
    float far=smoothstep(cam.z-.55,cam.z+.85,-vv.z); lit*=mix(1.,.55,far);
    lit=mix(mix(.25+.85*lit,lit*.94,light.z),1.,k);
    col=mix(INK,col,clamp(lit,0.,1.15));
    col+=exp(sd/.003)*mix(.07,-.10,light.z)*(1.-k); // hairline edge so sheets separate
    col=mix(col,BG,far*.20*(1.-light.z)*(1.-k));
    col=mix(BG,col,light.x*(k>0.?1.:light.y));
    o=vec4(col+(grain(gl_FragCoord.xy)-.5)/255.,alpha);
  }`,
] as const
