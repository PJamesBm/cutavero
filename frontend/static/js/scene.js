// Landing scene: astronaut, orbiting cards and visor reflections (WebGL2).
// create() returns null when WebGL2 is missing, and callers show a still image.
(() => {
  'use strict';
  const DEG = Math.PI / 180,
    YAW0 = -50,
    STEP = 6,
    N = 11,
    D = 9,
    CZ = -0.34,
    HH = 1.62,
    CELL = 8,
    CW = 640,
    CH = 420,
    COLS = 3,
    AW = 2048,
    AH = 2048;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, t) => a + (b - a) * t,
    sm = (a, b, x) => {
      x = clamp((x - a) / (b - a), 0, 1);
      return x * x * (3 - 2 * x);
    };

  // Card artwork
  const F = (g, w, s) => {
      g.font = `${w} ${s}px "Mona Sans",system-ui,sans-serif`;
      g.letterSpacing = (-s * 0.025).toFixed(2) + 'px';
    },
    rr = (g, x, y, w, h, r) => {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    },
    INK = '#f4f4f6',
    SUB = '#a9a9b2',
    DIM = '#ffffff1f',
    BLUE = '#93a3ff';
  const txt = (g, s, x, y, w = 480, size = 26, c = INK, al = 'left') => {
    F(g, w, size);
    g.fillStyle = c;
    g.textAlign = al;
    g.fillText(s, x, y);
    g.textAlign = 'left';
  };
  const pic = (g, im, x, y, w, h, r = 16, filter = '') => {
    g.save();
    rr(g, x, y, w, h, r);
    g.clip();
    g.filter = filter || 'none';
    if (im?.naturalWidth) {
      const s = Math.max(w / im.naturalWidth, h / im.naturalHeight),
        a = im.naturalWidth * s,
        b = im.naturalHeight * s;
      g.drawImage(im, x + (w - a) / 2, y + (h - b) / 2, a, b);
    } else {
      g.fillStyle = '#1b1c26';
      g.fillRect(x, y, w, h);
    }
    g.restore();
  };
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`,
    h1 = (n) => {
      n = Math.sin(n * 127.1) * 43758.5453;
      return n - Math.floor(n);
    };
  const wave = (g, x, y, w, h, at, c, seed = 1) => {
    const n = Math.floor(w / 9);
    for (let i = 0; i < n; i++) {
      const v =
          0.16 +
          0.56 * Math.abs(Math.sin(i * 0.31 + seed) * Math.sin(i * 0.083 + seed * 2)) +
          0.24 * h1(i + seed * 9),
        b = Math.max(4, v * h);
      g.globalAlpha = i / n <= at ? 1 : 0.3;
      g.fillStyle = c;
      g.fillRect(x + i * 9, y + (h - b) / 2, 4.6, b);
    }
    g.globalAlpha = 1;
  };
  const CARDS = [
    (g, W, t) => {
      pic(g, W[1], 18, 18, 604, 310);
      const p = (t / 24) % 1;
      txt(g, 'Two suns, day one', 24, 376, 540, 27);
      txt(g, clock(p * 96), 616, 376, 440, 24, SUB, 'right');
      g.fillStyle = DIM;
      g.fillRect(18, 398, 604, 5);
      g.fillStyle = INK;
      g.fillRect(18, 398, 604 * p, 5);
    },
    (g, W, t) => {
      const p = Math.min(1, (t % 11) / 9);
      txt(g, 'Ridge walk', 34, 62, 540, 30);
      txt(g, '2160p', 606, 62, 460, 26, SUB, 'right');
      F(g, 420, 148);
      g.fillStyle = INK;
      g.fillText(p >= 1 ? 'Saved' : Math.round(p * 100) + '%', 26, 244);
      const n = 36,
        on = Math.round(p * n * 4);
      for (let i = 0; i < n * 4; i++) {
        const c = Math.floor(i / 4),
          r = i % 4;
        g.fillStyle = i < on ? (c === Math.floor(on / 4) ? '#fff' : BLUE) : DIM;
        g.fillRect(34 + c * 16, 300 + r * 20, 12, 15);
      }
    },
    (g, W, t) => {
      const p = (t / 18) % 1;
      txt(g, 'First light', 34, 62, 540, 30);
      txt(g, 'MP3', 606, 62, 460, 26, SUB, 'right');
      wave(g, 34, 104, 572, 210, p, INK, 1.3);
      txt(g, clock(p * 192), 34, 378, 460, 26, SUB);
      txt(g, '3:12', 606, 378, 460, 26, SUB, 'right');
    },
    (g, W, t) => {
      const x = 320 + Math.sin(t * 0.5) * 190,
        im = W[2];
      pic(g, im, 18, 18, 604, 384);
      if (im?.naturalWidth) {
        const c = (CARDS.low ||= Object.assign(document.createElement('canvas'), { width: 34, height: 22 })),
          q = c.getContext('2d');
        q.drawImage(im, 0, 0, 34, 22);
        g.save();
        rr(g, 18, 18, 604, 384, 16);
        g.clip();
        g.beginPath();
        g.rect(18, 18, x - 18, 384);
        g.clip();
        g.imageSmoothingEnabled = false;
        g.drawImage(c, 18, 18, 604, 384);
        g.restore();
        g.imageSmoothingEnabled = true;
      }
      g.fillStyle = '#fff';
      g.fillRect(x - 2, 18, 4, 384);
      g.beginPath();
      g.arc(x, 210, 22, 0, 7);
      g.fill();
    },
    (g, W, t) => {
      const p = (t / 14) % 1,
        x0 = 34,
        w = 572;
      txt(g, 'Golden hour', 34, 60, 540, 30);
      txt(g, clock(p * 16), 606, 60, 460, 26, SUB, 'right');
      const row = (y, h, list) =>
        list.forEach(([a, b, k, c]) => {
          if (k >= 0) {
            for (let x = a; x < b; x += 0.125)
              pic(g, W[k], x0 + x * w, y, (Math.min(b, x + 0.125) - x) * w, h, 0);
            rr(g, x0 + a * w, y, (b - a) * w - 5, h, 9);
            g.lineWidth = 2;
            g.strokeStyle = '#ffffff40';
            g.stroke();
          } else {
            rr(g, x0 + a * w, y, (b - a) * w - 5, h, 9);
            g.fillStyle = c;
            g.fill();
          }
        });
      row(96, 48, [
        [0.06, 0.32, -1, '#5b5c6e'],
        [0.4, 0.6, -1, '#5b5c6e'],
      ]);
      row(156, 100, [
        [0, 0.33, 1],
        [0.33, 0.63, 2],
        [0.63, 0.81, 4],
        [0.81, 1, 1],
      ]);
      wave(g, x0, 272, w, 70, 1, '#8fb5b0', 2.4);
      g.fillStyle = '#fff';
      g.fillRect(x0 + p * w - 1.5, 84, 3, 280);
      rr(g, x0 + p * w - 9, 76, 18, 18, 6);
      g.fill();
    },
    (g, W) => {
      pic(g, W[0], 18, 18, 604, 384);
      txt(g, 'Beyond the frame', 320, 226, 560, 62, '#fff', 'center');
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.strokeRect(66, 160, 508, 96);
      for (const [x, y] of [
        [66, 160],
        [574, 160],
        [66, 256],
        [574, 256],
      ]) {
        g.fillStyle = '#fff';
        g.fillRect(x - 6, y - 6, 12, 12);
      }
    },
    (g, W, t) => {
      const L = [
          ['4K', 572, 352],
          ['1440p', 440, 272],
          ['1080p', 330, 200],
          ['720p', 226, 132],
        ],
        on = Math.floor(t / 1.6) % 4;
      L.forEach(([n, w, h], i) => {
        rr(g, 34, 386 - h, w, h, 12);
        if (i === 3 - on) {
          g.fillStyle = '#93a3ff38';
          g.fill();
        }
        g.lineWidth = i === 3 - on ? 4 : 2;
        g.strokeStyle = i === 3 - on ? BLUE : '#ffffff4d';
        g.stroke();
        txt(g, n, 34 + w - 16, 386 - h + 36, 520, 25, i === 3 - on ? INK : SUB, 'right');
      });
    },
    (g, W) => {
      const f = [
        'none',
        'sepia(.5) saturate(1.3)',
        'hue-rotate(-28deg) saturate(1.4)',
        'grayscale(1) contrast(1.1)',
        'hue-rotate(40deg)',
        'brightness(1.2) saturate(.6)',
      ];
      f.forEach((q, i) => pic(g, W[4], 22 + (i % 3) * 200, 22 + Math.floor(i / 3) * 190, 190, 180, 14, q));
      g.lineWidth = 4;
      g.strokeStyle = '#fff';
      rr(g, 222, 22, 190, 180, 14);
      g.stroke();
    },
    (g, W, t) => {
      txt(g, 'Colour', 34, 60, 540, 30);
      for (let c = 0; c < 3; c++) {
        g.fillStyle = ['#ff7d72', '#79e0a4', '#8aa2ff'][c];
        g.globalAlpha = 0.75;
        for (let i = 0; i < 190; i++) {
          const u = i / 190,
            v = 0.5 + 0.3 * Math.sin(u * 7 + c * 0.7 + t * 0.25) * Math.cos(u * 3.1 - c),
            n = h1(i * 3 + c * 77) * 0.22;
          g.fillRect(34 + i * 3, 380 - (v - n) * 280, 2.4, 5);
          g.fillRect(34 + i * 3, 380 - (v - n * 0.4) * 280, 2.4, 9);
        }
      }
      g.globalAlpha = 1;
    },
    (g, W, t) => {
      const p = (t / 9) % 1;
      g.fillStyle = '#ff8d80';
      g.beginPath();
      g.arc(50, 52, 12 + 2 * Math.sin(t * 4), 0, 7);
      g.fill();
      txt(g, 'Your voice', 80, 62, 540, 30);
      txt(g, clock(p * 41), 606, 62, 460, 26, SUB, 'right');
      wave(g, 34, 120, 572, 230, p, '#ffb3a8', 4.7);
    },
    (g, W) => {
      [
        ['Two suns, day one', 1, 'Saved'],
        ['family-2009.avi', 2, 'Restored'],
        ['Storm giant', 4, 'Saved'],
      ].forEach(([n, k, s], i) => {
        const y = 24 + i * 128;
        pic(g, W[k], 24, y, 176, 112, 13);
        txt(g, n, 224, y + 50, 540, 28);
        txt(g, s, 224, y + 86, 440, 24, SUB);
      });
    },
  ];
  const HOLD = new Set([5, 7, 10]); // these never change, so they are drawn once

  const QUAD = `#version 300 es
in vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  const CAM = `uniform vec4 V;/*w,h,scale,-*/uniform vec2 O;
vec4 proj(vec3 p){float w=(${D}.+p.y)/${D}.;vec2 s=O+vec2(p.x,-(p.z-(${CZ})))*V.z/w;return vec4((s/V.xy*vec2(2.,-2.)+vec2(-1.,1.))*w,0.,w);}`;
  const CARD_V = `#version 300 es
in vec2 p;uniform vec3 C,U,T;uniform vec2 S;${CAM}out vec2 v;void main(){v=p*.5+.5;gl_Position=proj(C+U*p.x*S.x+T*p.y*S.y);}`;
  const ATLAS = `uniform sampler2D A;vec4 card(float i,vec2 q){vec2 c=vec2(mod(i,${COLS}.),floor(i/${COLS}.));return texture(A,(vec2(c.x*${CW}.+q.x*${CW}.,c.y*${CH}.+(1.-q.y)*${CH}.))/vec2(${AW}.,${AH}.));}
float plate(vec2 q,float r){vec2 a=abs(q-.5)*vec2(${CW}.,${CH}.)-vec2(${CW / 2}.,${CH / 2}.)+r;return length(max(a,0.))-r;}`;
  const CARD_F = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform float I,G,X,LT;uniform vec2 L;${ATLAS}
void main(){float d=plate(v,34.),e=fwidth(d),m=1.-smoothstep(-e,e,d);if(m<=0.)discard;
#ifdef MASK
o=vec4(X,0.,0.,G);
#else
vec4 c=card(I,v);float sheen=.10+.10*v.y+.16*pow(max(0.,1.-abs(v.x*.8+v.y*.6-L.x)),6.);vec3 g=vec3(.125,.127,.14)+sheen*.42;float ga=mix(.56,.90,LT);
float rim=smoothstep(-3.4,-1.6,d)*(.30+.5*v.y);vec3 col=mix(g*ga,vec3(0.),c.a)+c.rgb;float a=ga+(1.-ga)*c.a;col+=rim*.55;a=max(a,rim*.55);o=vec4(col,a)*m*G;
#endif
}`;
  const FIG_F = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D P,Q;uniform float K,Y,E,TT;uniform vec2 YF;uniform vec3 cC[${N}],cU[${N}],cT[${N}];uniform vec2 S;uniform float cI[${N}],cG[${N}];uniform float RF;uniform vec4 V;uniform vec2 O;
#ifndef MASK
${ATLAS}
#endif
const vec3 R=vec3(1.,1.07,1.045);vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
vec2 uv(vec3 w){float k=${D}./(${D}.+w.y);return vec2(w.x*k/${(HH * 1.5).toFixed(3)},(w.z-(${CZ}))*k/${HH})*.5+.5;}
vec4 tx(sampler2D t,vec2 u){if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);return texture(t,vec2(u.x,1.-u.y));}
float field(float a,float e){e+=.02;float E2=e>0.?.60:.62;return pow(pow(abs(a/1.06),2.7)+pow(abs(e/E2),2.7),1./2.7)-1.;}
void main(){vec2 px=vec2(v.x,1.-v.y)*V.xy;vec3 w=vec3((px.x-O.x)/V.z,0.,${CZ}-(px.y-O.y)/V.z);vec2 u0=uv(w);if(u0.x<0.||u0.x>1.||u0.y>1.||u0.y<0.)discard;
vec3 ro=vec3(0.,-${D}.,${CZ}),rd=normalize(w-ro),a=rz(ro,-Y)/R,b=rz(rd,-Y)/R;float A2=dot(b,b),B=dot(a,b),C2=dot(a,a)-1.,q=B*B-A2*C2;vec4 c;float vis=0.;vec3 refl=vec3(0.);
if(q>0.){float t=(-B-sqrt(q))/A2;vec3 h=rz(ro+rd*t,-Y),n=normalize(h/(R*R));vec3 nw=rz(n,Y);float f=dot(nw,-rd),k=smoothstep(.10,.5,f)*smoothstep(-.86,-.70,h.z);
c=mix(tx(P,mix(u0,uv(rz(h,YF.x)),k)),tx(Q,mix(u0,uv(rz(h,YF.y)),k)),K);
#ifndef MASK
vec3 e=h/R;float d=field(atan(e.x,-e.y),asin(clamp(e.z,-1.,1.)));vis=smoothstep(-.075,-.11,d);
if(vis>0.){vec3 r=reflect(rd,nw),p0=ro+rd*t;float fr=.52+.48*pow(1.-f,2.4);
vec3 sky=mix(vec3(.030,.034,.085),vec3(.20,.105,.115),smoothstep(-.34,.02,r.z))*smoothstep(.55,.0,abs(r.z+.02))*.9;sky+=vec3(.55,.33,.27)*exp(-abs(r.z+.03)*58.)*.30*smoothstep(.2,-.9,r.y);refl=sky;float best=1e9;
for(int i=0;i<${N};i++){vec3 nn=normalize(cross(cU[i],cT[i]));float den=dot(r,nn);if(abs(den)<.02)continue;float t2=dot(cC[i]-p0,nn)/den;if(t2<.05||t2>best)continue;vec3 g=p0+r*t2-cC[i];vec2 z=vec2(dot(g,cU[i])/S.x,dot(g,cT[i])/S.y)*.60;if(abs(z.x)>1.||abs(z.y)>1.)continue;vec2 cq=z*.5+.5;float m=1.-smoothstep(-2.,2.,plate(cq,34.));if(m<=0.)continue;vec4 k2=card(cI[i],cq);vec3 cc=vec3(.10,.10,.115)*(1.-k2.a)+k2.rgb;refl=mix(refl,cc*1.9,m*cG[i]);best=t2;}
refl*=fr*RF;}
#endif
}else c=mix(tx(P,u0),tx(Q,u0),K);
#ifdef MASK
float right=smoothstep(.52,.80,u0.x+(u0.y-.5)*.22),low=smoothstep(.24,.015,u0.y)*1.5,top=smoothstep(.80,1.02,u0.y+(u0.x-.5)*.7);float x=max(max(right*.86,low*1.15),top*.62);o=vec4(max(x,E),0.,0.,smoothstep(.2,.6,c.a));
#else
c.rgb=c.rgb*(1.+.08*RF)+refl*vis*c.a;o=c;
#endif
}`;
  const FIN = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D Sc,M;uniform vec4 V;uniform float T,Z,FL,LT;uniform vec3 BG;uniform vec4 Tr[8];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
vec3 back(vec2 px){vec2 q=px/V.y;float s=n2(vec2(q.x*1.1+q.y*1.5+T*.018,q.y*.35-T*.012)*1.7);s=smoothstep(.45,1.,s);float r=length((px-V.xy*vec2(.5,.55))/V.y);vec3 c=vec3(.044,.044,.048)+vec3(.050,.050,.056)*s+vec3(.018,.019,.026)*smoothstep(.9,.1,r);vec2 g=mod(px,Z*2.)-Z;float dt=(1.-smoothstep(.6,1.3,length(g)))*smoothstep(1.25,.3,r);c+=.034*dt;return mix(c,vec3(.952,.952,.945)-vec3(.075,.072,.060)*s-.10*dt+.03*smoothstep(.9,.1,r),LT);}
void main(){vec2 px=vec2(v.x,1.-v.y)*V.xy,cell=floor(px/Z),ce=(cell+.5)*Z,q=fract(px/Z);float hs=h(cell+7.),hn=mix(hs,n2(cell*.16+vec2(T*.10,-T*.07)),.52);
float m=texelFetch(M,ivec2(cell.x,textureSize(M,0).y-1-int(cell.y)),0).r;for(int i=0;i<8;i++){float d=length(ce-Tr[i].xy)/Tr[i].z;m=max(m,Tr[i].w*smoothstep(1.,.25,d));}
vec3 bg=back(px);vec2 uvc=vec2(ce.x,V.y-ce.y)/V.xy;vec4 s;float on=step(hn+.03,m);
if(on>.5){vec2 k=vec2(Z*.28)/V.xy;s=(texture(Sc,uvc)*2.+texture(Sc,uvc+k)+texture(Sc,uvc-k)+texture(Sc,uvc+vec2(k.x,-k.y))+texture(Sc,uvc+vec2(-k.x,k.y)))/6.;
float gone=step(hn+.44+.25*hs,m),b=max(abs(q.x-.5),abs(q.y-.5)),lum=dot(s.rgb,vec3(.3,.5,.2)),pop=step(.90,h(cell+floor(T*1.5+hs*9.)*3.1))*step(.10,lum);
float body=step(b,.43),ring=body-step(b,.29);vec3 c=s.rgb*(body*.62+ring*(.75+1.5*pop))+ring*.030*s.a;s=vec4(c+s.rgb*(1.-body)*.22,s.a*(.45+.5*body));s*=1.-gone;s.rgb+=gone*(1.-step(.09,length(q-.5)))*.10*s.a;}
else s=texture(Sc,v);
vec3 c=bg*(1.-s.a)+s.rgb;c+=(h(px+T)-.5)*.012;float fl=step(n2(cell*.085)*.80+hs*.14+.02,FL);c=mix(c,BG,fl);o=vec4(c,1.);}`;

  function create(canvas, opt = {}) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: !!opt.manual,
    });
    if (!gl) return null;
    const small = Math.min(innerWidth, innerHeight) < 560,
      make = (vs, fs, def = '') => {
        const p = gl.createProgram();
        for (const [t, s] of [
          [gl.VERTEX_SHADER, vs],
          [gl.FRAGMENT_SHADER, fs.replace('precision highp', def + 'precision highp')],
        ]) {
          const h = gl.createShader(t);
          gl.shaderSource(h, s);
          gl.compileShader(h);
          gl.attachShader(p, h);
          if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) {
            console.error(gl.getShaderInfoLog(h));
            return null;
          }
        }
        gl.bindAttribLocation(p, 0, 'p');
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
        const u = {};
        for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
          const a = gl.getActiveUniform(p, i).name.replace('[0]', '');
          u[a] = gl.getUniformLocation(p, a);
        }
        return { p, u };
      };
    const MASK = '#define MASK\n',
      prog = {
        card: make(CARD_V, CARD_F),
        cardM: make(CARD_V, CARD_F, MASK),
        fig: make(QUAD, FIG_F),
        figM: make(QUAD, FIG_F, MASK),
        fin: make(QUAD, FIN),
      };
    if (Object.values(prog).some((p) => !p)) return null;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (f = gl.LINEAR) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [
        [gl.TEXTURE_MIN_FILTER, f],
        [gl.TEXTURE_MAG_FILTER, f],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const atlas = tex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, AW, AH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const target = (f) => {
        const t = tex(f),
          b = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, b);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        return { t, b, w: 0, h: 0 };
      },
      scene = target(gl.LINEAR),
      mask = target(gl.NEAREST),
      size = (f, w, h) => {
        if (f.w === w && f.h === h) return;
        f.w = w;
        f.h = h;
        gl.bindTexture(gl.TEXTURE_2D, f.t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      };

    // Load the middle pose first so the scene can start early
    const pose = Array(9).fill(null),
      worlds = [],
      got = { n: 0, all: 9 },
      tick = () => {
        got.n++;
        opt.progress?.(got.n / got.all);
      },
      img = (src) =>
        new Promise((ok) => {
          const i = new Image();
          i.decoding = 'async';
          i.onload = () => ok(i);
          i.onerror = () => ok(null);
          i.src = src;
        });
    const fig = async (k) => {
      if (pose[k]) return;
      const i = await img(`/static/img/astro-${k}.webp`);
      if (!i || !alive) return;
      try {
        await i.decode?.();
      } catch (_) {}
      const t = tex();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i);
      pose[k] = t;
    };
    let alive = true,
      art = null;
    const ready = Promise.all([
      fig(4).then(tick),
      ...[0, 1, 2, 3, 4].map((k) =>
        img(`/static/img/world-${k}.webp`).then((i) => {
          worlds[k] = i;
          tick();
        }),
      ),
      Promise.race([
        document.fonts?.load('540 30px "Mona Sans"') || 0,
        new Promise((r) => setTimeout(r, 1500)),
      ]).then(tick, tick),
    ]).then(() => {
      art = Object.assign(document.createElement('canvas'), { width: CW, height: CH }).getContext('2d', {
        willReadFrequently: false,
      });
      for (let i = 0; i < N; i++) paint(i, 4 + i * 2.3);
      tick();
      return true;
    });
    const rest = async () => {
      for (const k of small ? [2, 6, 0, 8] : [5, 3, 6, 2, 7, 1, 8, 0]) await fig(k);
    };
    function paint(i, t) {
      art.clearRect(0, 0, CW, CH);
      art.save();
      CARDS[i](art, worlds, t);
      art.restore();
      gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        (i % COLS) * CW,
        Math.floor(i / COLS) * CH,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        art.canvas,
      );
    }

    // Animated state
    const st = {
        yaw: -26,
        mx: 0,
        my: 0,
        tx: 0,
        ty: 0,
        spin: opt.spin ?? 0.55,
        vel: 0,
        e: 0,
        te: 0,
        intro: 0,
        flood: 0,
        light: opt.light ? 1 : 0,
        look: null,
      },
      trail = Array.from({ length: 8 }, () => [0, 0, 1, 0]);
    let ease_ = 1,
      slow = 0,
      bg = [0.043, 0.043, 0.047],
      raf = 0,
      last = 0,
      t = 6,
      born = 0,
      turn = 0,
      lastPaint = 0,
      W = 0,
      H = 0,
      r = 1;
    const cards = Array.from({ length: N }, (_, i) => ({
      a: (i / N) * Math.PI * 2 + (h1(i + 3) - 0.5) * 0.2,
      z: [0.74, -0.62, 0.42, 1.02, -0.86, 0.66, -0.48, 0.94, -0.98, 0.52, -0.7][i],
      s: [1.06, 0.84, 0.92, 1, 1.12, 0.86, 0.92, 0.82, 0.86, 0.8, 0.92][i],
      r: 1.93 + (h1(i + 11) - 0.5) * 0.4,
      ph: h1(i) * 7,
    }));
    function layout() {
      W = canvas.clientWidth || innerWidth;
      H = canvas.clientHeight || innerHeight;
      r = Math.min(opt.dpr || (small ? 1.5 : 1.6), devicePixelRatio || 1) * ease_;
      const w = Math.round(W * r),
        h = Math.round(H * r);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      size(scene, w, h);
      const z = zc();
      size(mask, Math.ceil(w / z), Math.ceil(h / z));
      return opt.place
        ? opt.place(W, H)
        : ((z) => ({ s: z, x: W * (W > H * 1.2 ? 0.555 : 0.515), y: H * (W > H ? 0.5 : 0.535) + z * 0.12 }))(
            Math.min(H * (W > H ? 0.278 : 0.19), W * 0.3),
          );
    }
    const zc = () => Math.round((small ? 6 : CELL) * r);
    function render(now = t) {
      t = now;
      const L = layout(),
        w = canvas.width,
        h = canvas.height,
        Zc = zc(),
        e = st.e,
        i0 = st.intro,
        inn = 1 - Math.pow(1 - i0, 3),
        zoom = 1 + 7.5 * e * e * e + 0.1 * (1 - inn),
        s = L.s * r * zoom;
      // Zoom into the visor while scrolling
      const yaw = st.yaw * DEG,
        vx = Math.sin(yaw) * 0.92,
        vz = 0.02,
        ax = L.x * r + vx * L.s * r,
        ay = L.y * r - (vz - CZ) * L.s * r,
        k = sm(0, 0.9, e),
        ox = mix(ax, w / 2, k) - vx * s,
        oy = mix(ay, h / 2, k) + (vz - CZ) * s;
      const tiltX = 0.16 + st.my * 0.1,
        tiltY = -0.13 + st.mx * 0.06,
        ring = st.spin + turn,
        out = 1 + 1.1 * (1 - inn) + 1.4 * e * e,
        CS = [0.6, 0.394];
      const list = cards
        .map((c, i) => {
          const a = c.a + ring,
            R = c.r * out,
            bob = Math.sin(t * 0.5 + c.ph) * 0.035;
          let p = [Math.sin(a) * R, -Math.cos(a) * R, c.z * (1 + 0.5 * (1 - inn)) + bob],
            u = [Math.cos(a), Math.sin(a), 0],
            up = [0, 0, 1];
          const roll = Math.sin(c.ph * 3) * 0.1;
          const u2 = u.map((v, j) => v * Math.cos(roll) + up[j] * Math.sin(roll)),
            v2 = up.map((v, j) => v * Math.cos(roll) - u[j] * Math.sin(roll));
          const tl = (q) => {
            let [x, y, z] = q;
            [y, z] = [y * Math.cos(tiltX) - z * Math.sin(tiltX), y * Math.sin(tiltX) + z * Math.cos(tiltX)];
            [x, z] = [x * Math.cos(tiltY) - z * Math.sin(tiltY), x * Math.sin(tiltY) + z * Math.cos(tiltY)];
            return [x, y, z];
          };
          p = tl(p);
          p[0] += 0.04;
          const back = p[1],
            side = Math.abs(Math.sin(a));
          const sx = (ox + ((p[0] * D) / (D + p[1])) * s) / w,
            fade =
              sm((c.ph / 7) * 0.35, 0.5 + (c.ph / 7) * 0.35, i0) *
              (1 - sm(0.35, 0.8, e)) *
              (opt.keep ? sm(opt.keep - 0.06, opt.keep + 0.06, sx) : 1);
          return {
            i,
            p,
            u: tl(u2),
            v: tl(v2),
            y: back,
            s: c.s,
            g: fade * mix(1, 0.62, sm(-0.4, 1.8, back)),
            x: Math.max(
              sm(0.62, 1.0, side) * 0.6 + sm(0.1, 1.6, back) * 0.55,
              (1 - fade) * 1.4,
              sm(0.25, 0.7, e) * 1.3,
            ),
          };
        })
        .sort((a, b) => b.y - a.y);
      const f = clamp((st.yaw - YAW0) / STEP, 0, 8),
        nearest = (from, dir) => {
          for (let j = from; j >= 0 && j < 9; j += dir) if (pose[j]) return j;
          return -1;
        };
      let a = nearest(Math.floor(f), -1),
        b = nearest(Math.floor(f) + 1, 1);
      if (a < 0) a = b;
      if (b < 0) b = a;
      const mixK = a === b ? 0 : clamp((f - a) / (b - a), 0, 1);
      const common = (P, W2 = w, H2 = h) => {
          gl.uniform4f(P.u.V, W2, H2, (s * W2) / w, 0);
          gl.uniform2f(P.u.O, (ox * W2) / w, (oy * H2) / h);
        },
        tx = (unit, tt, loc) => {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, tt);
          gl.uniform1i(loc, unit);
        };
      const drawCards = (P, front, m) => {
        gl.useProgram(P.p);
        common(P, m ? mask.w : w, m ? mask.h : h);
        if (!m) tx(0, atlas, P.u.A);
        if (P.u.L) {
          gl.uniform2f(P.u.L, 0.55 + st.mx * 0.5, 0);
          gl.uniform1f(P.u.LT, st.light);
        }
        for (const c of list) {
          if (c.y < 0 !== front || c.g <= 0.004) continue;
          gl.uniform3fv(P.u.C, c.p);
          gl.uniform3fv(P.u.U, c.u);
          gl.uniform3fv(P.u.T, c.v);
          gl.uniform2f(P.u.S, CS[0] * c.s, CS[1] * c.s);
          if (P.u.I) gl.uniform1f(P.u.I, c.i);
          gl.uniform1f(P.u.G, m ? (front ? 0.8 : 0.95) : c.g);
          if (P.u.X) gl.uniform1f(P.u.X, c.x);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      };
      const drawFig = (P, m) => {
        if (a < 0) return;
        gl.useProgram(P.p);
        common(P, m ? mask.w : w, m ? mask.h : h);
        tx(1, pose[a], P.u.P);
        tx(2, pose[b], P.u.Q);
        gl.uniform1f(P.u.K, mixK);
        gl.uniform1f(P.u.Y, yaw);
        gl.uniform2f(P.u.YF, (YAW0 + a * STEP) * DEG, (YAW0 + b * STEP) * DEG);
        if (m) gl.uniform1f(P.u.E, Math.max((1 - sm(0, 0.8, i0)) * 1.5, sm(0.42, 0.86, e) * 1.6));
        else {
          tx(0, atlas, P.u.A);
          gl.uniform1f(P.u.RF, sm(0.3, 1, i0));
          gl.uniform2f(P.u.S, CS[0], CS[1]);
          const q = (n) => list.flatMap((c) => n(c));
          gl.uniform3fv(
            P.u.cC,
            q((c) => c.p),
          );
          gl.uniform3fv(
            P.u.cU,
            q((c) => c.u),
          );
          gl.uniform3fv(
            P.u.cT,
            q((c) => c.v),
          );
          gl.uniform1fv(
            P.u.cI,
            q((c) => [c.i]),
          );
          gl.uniform1fv(
            P.u.cG,
            q((c) => [c.g]),
          );
        }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      gl.enable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.b);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      drawCards(prog.card, false);
      drawFig(prog.fig);
      drawCards(prog.card, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, mask.b);
      gl.viewport(0, 0, mask.w, mask.h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      drawCards(prog.cardM, false, true);
      drawFig(prog.figM, true);
      gl.blendEquation(gl.MAX);
      drawCards(prog.cardM, true, true);
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      const P = prog.fin;
      gl.useProgram(P.p);
      gl.uniform4f(P.u.V, w, h, 0, 0);
      tx(0, scene.t, P.u.Sc);
      tx(1, mask.t, P.u.M);
      gl.uniform1f(P.u.T, t);
      gl.uniform1f(P.u.Z, Zc);
      gl.uniform1f(P.u.FL, st.flood);
      gl.uniform1f(P.u.LT, st.light);
      gl.uniform3fv(P.u.BG, bg);
      gl.uniform4fv(
        P.u.Tr,
        trail.flatMap((q) => [q[0] * r, q[1] * r, q[2] * r, q[3]]),
      );
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      const gap = now - last;
      if (gap < 250 && !document.hidden) {
        slow = slow * 0.95 + (gap > 34 ? 1 : 0) * 0.05;
        if (slow > 0.7 && ease_ > 0.5) {
          ease_ *= 0.8;
          slow = 0;
        }
      }
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      t += dt;
      if (!born) born = now;
      if (st.intro < 1) st.intro = Math.min(1, st.intro + dt / 2.2);
      const k = 1 - Math.exp(-dt * 3.4);
      st.mx += (st.tx - st.mx) * k;
      st.my += (st.ty - st.my) * k;
      st.yaw += ((st.look ?? -26 + st.mx * 21) + Math.sin(t * 0.23) * 2.2 - st.yaw) * k;
      st.e += (st.te - st.e) * (1 - Math.exp(-dt * 9));
      turn += dt * (0.085 + 1.5 * Math.pow(1 - st.intro, 2) + st.vel);
      st.vel *= Math.exp(-dt * 2.6);
      for (const q of trail) q[3] *= Math.exp(-dt * 2.1);
      if (now - lastPaint > 110 && art) {
        lastPaint = now;
        do {
          cardN = (cardN + 1) % N;
        } while (HOLD.has(cardN));
        paint(cardN, t + cardN * 2.3);
      }
      render(t);
    }
    let cardN = 0,
      ti = 0,
      px = 0,
      py = 0;
    function point(x, y, on = true) {
      const b = canvas.getBoundingClientRect();
      x -= b.left;
      y -= b.top;
      st.tx = clamp((x / W) * 2 - 1, -1, 1);
      st.ty = clamp((y / H) * 2 - 1, -1, 1);
      if (on && Math.hypot(x - px, y - py) > 26) {
        const sp = Math.hypot(x - px, y - py);
        px = x;
        py = y;
        trail[(ti = (ti + 1) % 8)] = [x, y, 62 + Math.min(60, sp * 0.5), 0.6];
      }
    }
    return {
      ready,
      rest,
      point,
      state: st,
      render,
      paintAll: (tt) => {
        for (let i = 0; i < N; i++) paint(i, tt + i * 2.3);
      },
      scroll: (e, flood, c) => {
        const d = e - st.te;
        st.te = e;
        st.flood = flood;
        if (c) bg = c;
        if (Math.abs(d) < 0.3) st.vel = clamp(st.vel + d * 5, -1.6, 1.6);
      },
      start: () => {
        if (!raf && !opt.manual) {
          last = performance.now();
          raf = requestAnimationFrame(frame);
        }
      },
      stop: () => {
        cancelAnimationFrame(raf);
        raf = 0;
      },
      set turn(v) {
        turn = v;
      },
      get running() {
        return !!raf;
      },
      destroy: () => {
        alive = false;
        cancelAnimationFrame(raf);
        raf = 0;
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  }
  window.CutaveroHero = { create };
})();
