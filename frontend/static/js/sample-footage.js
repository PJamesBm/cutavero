// Procedural sample clips (WebGL).
(() => {
  'use strict';
  const GLSL = `
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(.8,.6,-.6,.8)*p*2.03+1.7;a*=.5;}return s;}
float rg(float x){float a=.55,s=0.;for(int i=0;i<5;i++){float n=n1(x);s+=a*(1.-abs(2.*n-1.));x=x*2.07+3.1;a*=.46;}return s;}
vec3 stars(vec2 p,float d){vec2 g=mat2(.88,.47,-.47,.88)*p*d;float s=h2(floor(g));vec2 o=vec2(h2(floor(g)+7.),h2(floor(g)+3.))*.6+.2;return mix(vec3(.7,.8,1.),vec3(1.,.86,.75),h2(floor(g)+1.))*step(.93,s)*(.3+.7*fract(s*91.))*smoothstep(.13,0.,length(fract(g)-o));}
vec4 planet(vec2 p,vec2 c,float r,vec2 l,float sd,float t){vec2 q=(p-c)/r;float d=length(q);if(d>1.)return vec4(0.);float z=sqrt(1.-d*d);vec3 n=vec3(q,z);float li=clamp(dot(n,normalize(vec3(l,.42))),0.,1.);
 float la=q.y/ (z*.35+.65)+.10*fb(vec2(q.x*3.+t*.05+sd,q.y*6.));float b=fb(vec2(la*7.+sd,q.x*.7/(z+.35)+t*.04));return vec4(vec3(b),li);}
vec3 wRing(vec2 u,float A,float t,float T){vec2 p=vec2(u.x*A,u.y);float hz=.30;float w=step(u.y,hz);vec2 q=p;if(w>.5){float dp=(hz-u.y)/hz;q.y=2.*hz-u.y+(n2(vec2(p.x*24.*(1.-.6*dp),u.y*170.-T*1.2))-.5)*.05*(dp+.2);q.x+=(n2(vec2(p.x*18.,u.y*110.-T))-.5)*.02;}
 float y=clamp((q.y-hz)/(1.-hz),0.,1.);vec3 c=mix(vec3(.86,.46,.52),vec3(.20,.16,.46),smoothstep(0.,.42,y));c=mix(c,vec3(.03,.035,.13),smoothstep(.28,1.,y));c+=stars(q,60.)*smoothstep(.25,.7,y);
 vec2 pc=vec2(.60*A,.50+.16*t);float R=.27;vec4 pl=planet(q,pc,R,vec2(-.75,.45),3.,T);float dd=length(q-pc);c+=vec3(.55,.60,1.)*exp(-max(0.,dd-R)*22.)*.55*step(R,dd)*smoothstep(-.6,.7,dot(normalize(q-pc),normalize(vec2(-.75,.45))));
 if(dd<R){vec3 pcx=mix(vec3(.42,.44,.92),vec3(1.,.74,.72),pl.x);c=mix(vec3(.05,.05,.17),pcx*1.15,pl.w)+vec3(.5,.6,1.)*pow(dd/R,6.)*.35*(pl.w+.12);}
 vec2 rr=mat2(.94,.34,-.34,.94)*(q-pc);rr.y*=4.6;float rd=length(rr)/R;float ring=smoothstep(1.32,1.38,rd)*smoothstep(2.25,2.12,rd)*(.35+.65*n1(rd*42.))*(1.-.8*smoothstep(.035,.0,abs(rd-1.82)));float fr=step((mat2(.94,.34,-.34,.94)*(q-pc)).y,0.);if(dd>R||fr>.5)c=mix(c,vec3(1.,.86,.84),ring*.62);
 for(int i=0;i<3;i++){float f=float(i);float h=hz+.02+(.17-.05*f)*rg(p.x*(1.3+f*.8)+f*9.);float m=smoothstep(.002,-.002,q.y-h);vec3 k=mix(vec3(.46,.28,.46),vec3(.05,.045,.13),(f+.7)/2.7);k+=vec3(.9,.5,.5)*.16*smoothstep(.10,0.,q.y-hz);c=mix(c,k,m);}
 if(w>.5){float dp=(hz-u.y)/hz;c=mix(c*.72,vec3(.05,.05,.16),dp*.55);c+=vec3(1.,.72,.68)*smoothstep(.62,.95,n2(vec2(p.x*46.,u.y*330.-T*1.7)))*exp(-abs(p.x-pc.x)*(5.-3.*dp))*.6;}return c;}
vec3 wDune(vec2 u,float A,float t,float T){vec2 p=vec2(u.x*A,u.y);vec3 c=mix(vec3(1.,.78,.55),vec3(.80,.40,.36),smoothstep(.35,.75,u.y));c=mix(c,vec3(.30,.16,.34),smoothstep(.6,1.1,u.y));vec2 s=vec2((.30+.1*t)*A,.70);float d=length(p-s);c+=vec3(1.,.82,.55)*(exp(-d*7.)*.6+exp(-d*2.)*.25);c=max(c,vec3(1.5,1.36,1.12)*smoothstep(.052,.048,d));vec2 s2=s+vec2(.17,-.10);c=max(c,vec3(1.4,1.1,.85)*smoothstep(.022,.019,length(p-s2)));
 for(int i=0;i<6;i++){float f=float(i);float b=.50-.085*f;float x=p.x*(.7+f*.28)+f*3.7+T*.012*(1.+f);float h=b+.085*sin(x*1.7+sin(x*.9)*1.2)+.03*sin(x*4.1+f);float sl=cos(x*1.7+sin(x*.9)*1.2)*(1.+.9*cos(x*.9)*1.2*.5);float m=smoothstep(.0018,-.0018,u.y-h);vec3 lt=mix(vec3(.98,.66,.44),vec3(.84,.40,.26),f/5.);vec3 dk=mix(vec3(.66,.36,.38),vec3(.20,.08,.16),f/5.);float dn=h-u.y;float sh=smoothstep(-.35,.35,sl+dn*3.);vec3 k=mix(lt,dk,sh);k*=.94+.10*sin((u.y+.02*sin(p.x*9.+f))*(300.-22.*f)+x*9.);k=mix(k,vec3(1.,.70,.52),(1.-f/5.)*.42);c=mix(c,k,m);}
 c+=vec3(1.,.72,.5)*.10*fb(vec2(p.x*3.-T*.4,u.y*9.))*smoothstep(.62,.2,u.y);return c;}
vec3 wIce(vec2 u,float A,float t,float T){vec2 p=vec2(u.x*A,u.y);vec3 c=mix(vec3(.08,.26,.36),vec3(.01,.03,.10),smoothstep(.2,1.,u.y));c+=stars(p,66.)*smoothstep(.3,.8,u.y);
 for(int i=0;i<3;i++){float f=float(i);float x=p.x*(1.1+f*.35)+f*4.+t*.8;float y0=.50+.09*f+.10*sin(x*1.3+T*.12+f)+.05*sin(x*3.1-T*.2);float dy=u.y-y0;float cu=smoothstep(0.,.02,dy)*exp(-dy*(6.5-f));float ray=.45+.75*n2(vec2(x*16.+T*.3,f*7.+T*.12));c+=mix(vec3(.18,1.,.66),vec3(.50,.42,1.),smoothstep(0.,.28,dy))*cu*ray*.62;}
 for(int i=0;i<5;i++){float f=float(i);float sg=mod(f,2.)<.5?1.:-1.;float h=.46-.075*f+(.24-.025*f)*rg(p.x*(1.5+f*.5)+f*5.3)-.06;float m=smoothstep(.002,-.002,u.y-h);float dn=h-u.y;float fc=fb(vec2(p.x*(7.+f*2.)+dn*sg*7.,dn*11.));vec3 k=mix(vec3(.16,.42,.52),vec3(.02,.07,.14),f/4.);k+=vec3(.36,.86,.92)*smoothstep(.45,.75,fc)*.42*(1.-f*.13)+vec3(.2,.9,.7)*.12*smoothstep(.10,0.,dn);c=mix(c,k,m);}
 return c;}
vec3 wNeb(vec2 u,float A,float t,float T){vec2 p=vec2(u.x*A-.5*A,u.y-.5);float z=1.35-.5*t;p*=z;p=mat2(cos(t*.5),sin(t*.5),-sin(t*.5),cos(t*.5))*p;vec2 w=vec2(fb(p*2.+T*.015),fb(p*2.+5.2-T*.01));vec2 w2=vec2(fb(p*2.6+w*2.2+1.7),fb(p*2.6+w*2.2+8.3+T*.02));float d=fb(p*2.4+w2*2.4);
 vec3 c=vec3(.012,.012,.045);c+=vec3(.30,.20,.85)*pow(d,2.2)*1.9;c+=vec3(1.,.32,.52)*pow(w2.x,3.)*1.7*d;c+=vec3(1.,.72,.42)*pow(max(0.,d*w2.y*2.1-.30),1.6)*2.4;c+=vec3(.35,.75,1.)*pow(max(0.,w.y-.42),1.4)*1.3;c*=.35+1.2*smoothstep(1.05,.0,length(p*vec2(.8,1.1)));c*=1.-.72*smoothstep(.50,.72,fb(p*4.2+w*3.+3.));
 c+=stars(p,34.)*1.5+stars(p+3.,70.);for(int i=0;i<5;i++){float f=float(i);vec2 q=p-vec2(h1(f*3.1)-.5,h1(f*7.7)-.5)*vec2(1.5,.8);float r=length(q);c+=vec3(.9,.93,1.)*(.0011/(r*r+.0006))*.30+vec3(.7,.8,1.)*(exp(-abs(q.x)*190.)*exp(-abs(q.y)*13.)+exp(-abs(q.y)*190.)*exp(-abs(q.x)*13.))*.55;}return c;}
vec3 wStorm(vec2 u,float A,float t,float T){vec2 p=vec2(u.x*A,u.y)*1.25+vec2(t*.5,0.);vec2 e=vec2(.95*A*.62+t*.5,.60);vec2 q=p-e;float r=length(q*vec2(.72,1.));float a=2.6*exp(-r*5.2);q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;p=mix(p,e+q,smoothstep(.62,.12,r));
 float ly=p.y*8.+.7*fb(p*vec2(3.,7.)+T*.03);vec2 w=vec2(fb(vec2(p.x*2.4+T*.05*sin(floor(ly)*2.),ly*1.3)),fb(vec2(p.x*3.,ly*1.7)+4.));float b=fb(vec2(p.x*2.2+w.x*1.7,ly*.9+w.y*1.6));float bd=n1(ly*.8+3.);
 vec3 c=mix(vec3(.24,.16,.40),vec3(.94,.66,.56),bd);c=mix(c,vec3(1.,.93,.86),smoothstep(.45,.78,b));c=mix(c,vec3(.42,.20,.36),smoothstep(.42,.22,b)*.8);c=mix(c,vec3(.55,.62,.95),smoothstep(.6,.9,w.y)*.42);c=mix(c,vec3(.98,.52,.38),smoothstep(.34,.10,r)*.55*(.5+b));c*=.72+.62*b;return c*1.02;}
vec3 wEcl(vec2 u,float A,float t,float T){vec2 p=vec2(u.x*A,u.y);vec2 c0=vec2(.5*A,.60);vec2 q=p-c0;float r=length(q),an=atan(q.y,q.x);float R=.185;vec3 c=vec3(.010,.012,.040)+stars(p,60.)*smoothstep(.2,.5,r);
 vec2 dv=q/max(r,.001);float st=fb(dv*3.4+4.+r*.9-T*.02)*.7+fb(dv*10.+r*1.6-T*.04)*.5;float co=exp(-(r-R)*(6.2-3.4*st));c+=mix(vec3(1.,.80,.66),vec3(.50,.55,1.),smoothstep(0.,.34,r-R))*co*(.5+st)*step(R,r)*1.05;c+=vec3(1.,.9,.8)*exp(-abs(r-R)*190.)*.9;vec2 b=vec2(cos(.8-t*1.4),sin(.8-t*1.4))*R;float bd=length(q-b);c+=vec3(1.,.95,.88)*(.0016/(bd*bd+.0006)*.5+exp(-abs(q.y-b.y)*130.)*exp(-abs(q.x-b.x)*5.)*.6);if(r<R*.995)c=mix(vec3(.006,.006,.018),c*.25,.12);
 float h=.13+.09*rg(p.x*1.8+2.)+.04*rg(p.x*5.);float m=smoothstep(.002,-.002,u.y-h);c=mix(c,vec3(.02,.018,.05)+vec3(1.,.7,.6)*.10*smoothstep(.035,0.,h-u.y),m);c+=vec3(.6,.55,.9)*.16*fb(vec2(p.x*2.+T*.03,u.y*7.))*smoothstep(.40,.05,u.y);return c;}
vec3 world(float k,vec2 u,float A,float t,float T){vec3 c=k<.5?wRing(u,A,t,T):k<1.5?wDune(u,A,t,T):k<2.5?wIce(u,A,t,T):k<3.5?wNeb(u,A,t,T):k<4.5?wStorm(u,A,t,T):wEcl(u,A,t,T);c=max(c,0.);c=c/(1.+c*.20);return pow(c,vec3(.92));}
`;
  const NAMES = ['Ring rise', 'Two suns', 'Aurora canyon', 'Star nursery', 'Storm giant', 'Eclipse'];
  function create(canvas, opts = {}) {
    const gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: !!opts.keep,
    });
    if (!gl) return null;
    const sh = (t, s) => {
      const o = gl.createShader(t);
      gl.shaderSource(o, s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
      return o;
    };
    const p = gl.createProgram();
    try {
      gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
      gl.attachShader(
        p,
        sh(
          gl.FRAGMENT_SHADER,
          'precision highp float;uniform vec2 R;uniform float K,t,T;' +
            GLSL +
            'void main(){vec2 u=gl_FragCoord.xy/R;vec3 c=world(K,u,R.x/R.y,t,T);c+=(h2(gl_FragCoord.xy+fract(T))-.5)*.014;gl_FragColor=vec4(c,1.);}',
        ),
      );
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    } catch (e) {
      console.warn('Cutavero worlds unavailable:', e.message);
      return null;
    }
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(p, 'a');
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    for (const n of ['R', 'K', 't', 'T']) U[n] = gl.getUniformLocation(p, n);
    return {
      canvas,
      gl,
      draw(k, t, T = t * 24, w = canvas.width, h = canvas.height) {
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(U.R, w, h);
        gl.uniform1f(U.K, k);
        gl.uniform1f(U.t, t);
        gl.uniform1f(U.T, T);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      free() {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  }
  window.CutaveroWorlds = { GLSL, NAMES, create, count: 6, length: 24 };
})();
