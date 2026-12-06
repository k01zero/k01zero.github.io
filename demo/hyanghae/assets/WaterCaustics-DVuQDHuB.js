import{i as e}from"./preload-helper-Dm8Gvr0D.js";import{i as t,r as n,t as r}from"./cn-bzSXBVYE.js";import{s as i}from"./main-pxU3JlQy.js";import{Bt as a,Ft as o,St as s,X as c,ot as l,u,ut as d,wt as f}from"./three.module-D4gvsXsc.js";var p=e(t(),1);function m(e,t,n){return 1-.5**(Math.max(e,0)/Math.max(t,1)/n)}var h={speed:.32,scale:1,intensity:.5,dispersion:.6,rays:.7,wobble:.7},g=`
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`,_=`
  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uScale;
  uniform float uIntensity;
  uniform float uDispersion;
  uniform float uRays;
  uniform float uWobble;
  uniform vec3 uGlow;
  uniform vec3 uCore;
  uniform float uFine;
  uniform float uWide;

  varying vec2 vUv;

  const float TAU = 6.28318530718;

  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }

  // 칸마다 점 하나가 제자리에서 맴돕니다. 폭을 0.38 로 묶어 이웃 칸을 넘지 않게 합니다
  vec2 cellPoint(vec2 cell, float t) {
    vec2 h = hash2(cell);
    return 0.5 + 0.38 * sin(t * (0.6 + 0.4 * h.yx) + TAU * h);
  }

  /*
   * 칸 경계까지의 거리. x 는 가장 가까운 경계, y 는 그다음 경계라 꼭짓점에서는 둘 다 0 입니다.
   * 두 점 사이 거리의 차(F2 - F1)로 재면 줄 굵기가 칸마다 달라져, 이웃 점과의 수직이등분선까지
   * 거리를 잽니다.
   *
   * NOTE: 두 번째 탐색은 정석이 5x5 인데 3x3 으로 줄였습니다. 점이 칸 안(0.12~0.88)에서만
   * 맴돌아 바깥 줄까지 볼 일이 드뭅니다 — 5x5 와 달라지는 픽셀이 0.2% 미만이고 GPU 시간은
   * 절반입니다 (Intel Arc 내장 GPU · 1440x810 에서 2.0ms → 1.1ms).
   */
  vec2 cellBorders(vec2 x, float t) {
    vec2 n = floor(x);
    vec2 f = fract(x);

    vec2 nearCell = vec2(0.0);
    vec2 nearVec = vec2(0.0);
    float nearDist = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 r = g + cellPoint(n + g, t) - f;
        float d = dot(r, r);
        if (d < nearDist) {
          nearDist = d;
          nearVec = r;
          nearCell = g;
        }
      }
    }

    float first = 8.0;
    float second = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = nearCell + vec2(float(i), float(j));
        vec2 r = g + cellPoint(n + g, t) - f;
        vec2 gap = r - nearVec;
        if (dot(gap, gap) > 0.00001) {
          float d = dot(0.5 * (nearVec + r), normalize(gap));
          second = min(second, max(d, first));
          first = min(first, d);
        }
      }
    }
    return vec2(first, second);
  }

  vec2 warp(vec2 p, float t) {
    vec2 q = p;
    q += uWobble * 0.1 * vec2(sin(p.y * 2.3 + t * 0.9), sin(p.x * 1.9 - t * 0.8));
    q += uWobble * 0.05 * vec2(sin(p.y * 4.7 - t * 1.3 + 1.7), sin(p.x * 5.3 + t * 1.1 + 0.4));
    return q;
  }

  // 경계 거리 → 빛. 가운데는 좁고 뜨겁게, 둘레는 넓게 번집니다
  float filament(float d, float sharp) {
    d = max(d, 0.0);
    return exp(-d * sharp) + 0.22 * exp(-d * sharp * 0.18);
  }

  void main() {
    float t = uTime;
    float aspect = uResolution.x / uResolution.y;
    // 세로 한 화면에 칸이 네 개쯤 — 화면 높이로 나눠 창 모양이 달라도 칸은 정사각형입니다
    vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y * uScale * 4.0;

    mat2 turnA = mat2(0.955, 0.296, -0.296, 0.955);
    mat2 turnB = mat2(0.62, -0.785, 0.785, 0.62);
    vec2 pa = warp(turnA * p + vec2(0.06, 0.035) * t, t);
    vec2 pb = warp(turnB * p * 1.7 - vec2(0.05, -0.07) * t, t * 1.1 + 3.0);

    vec2 wideWeb = cellBorders(pa, t * 0.55);
    vec2 fineWeb = cellBorders(pb, t * 0.7 + 11.0);

    // 채널마다 경계를 조금씩 밀어, 빛줄기 가장자리가 물속 빛처럼 갈라집니다
    vec3 split = vec3(1.0, 0.0, -1.0) * uDispersion * 0.012;
    vec3 web = uWide * vec3(
      filament(wideWeb.x + split.r, 55.0),
      filament(wideWeb.x + split.g, 55.0),
      filament(wideWeb.x + split.b, 55.0)
    );
    web += uFine * 0.35 * filament(fineWeb.x, 70.0);

    float knot = exp(-wideWeb.y * 22.0);
    float overlap = exp(-wideWeb.x * 40.0) * exp(-fineWeb.x * 50.0);
    float hot = uWide * (knot * 0.9 + overlap * 1.4);

    // 밝은 자리가 물결을 따라 천천히 옮겨 다닙니다
    float travel = 0.6 + 0.4 * sin(dot(p, vec2(0.55, 0.3)) - t * 0.45)
                             * sin(dot(p, vec2(-0.25, 0.6)) + t * 0.33);

    /*
     * 수면 쪽(위)이 밝고 바닥으로 갈수록 가라앉습니다. 방의 빛무리(왼쪽 위 25% · -5%)와 같은
     * 자리를 가장 밝게 두어, 그라데이션과 빛 그물이 한 광원에서 온 것으로 읽힙니다.
     */
    float depth = mix(0.35, 1.0, smoothstep(0.0, 1.0, vUv.y));
    float pool = exp(-length((vUv - vec2(0.25, 1.05)) * vec2(aspect, 1.0)) * 1.4);
    float reach = depth * (0.7 + 0.5 * pool);

    vec3 light = (uGlow * web + uCore * hot) * travel * uIntensity * reach;

    float slant = vUv.x * aspect + vUv.y * 0.45;
    float shafts = pow(0.5 + 0.5 * sin(slant * 7.0 + t * 0.12), 8.0) * 0.6
                 + pow(0.5 + 0.5 * sin(slant * 12.7 - t * 0.09 + 1.3), 10.0) * 0.4;
    light += uFine * uGlow * shafts * smoothstep(0.35, 1.0, vUv.y) * uRays * 0.06;

    float alpha = clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0);
    gl_FragColor = vec4(min(light, vec3(alpha)), alpha);
  }
`,v={fov:60,pitch:19,depth:1,glareDrop:.1,halfScreens:.5,roomDim:.65},y=`
  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uIntensity;
  uniform float uRays;
  uniform vec3 uGlow;
  uniform vec3 uCore;
  uniform float uFine;
  uniform float uWide;
  uniform float uDepth;
  uniform float uDive;
  uniform float uPitch;
  uniform float uFocal;
  uniform float uDrop;

  // 카메라 → 세상 (p 만큼 올려다봄)
  vec3 lookUp(vec3 v, float p) {
    return vec3(v.x, v.y * cos(p) + v.z * sin(p), v.z * cos(p) - v.y * sin(p));
  }

  // 화면 자리 → 수면에 닿는 자리(x 옆, y 앞). den 이 0 이하면 수면에 닿지 않는 시선입니다
  vec2 ceilingAt(vec2 uv, float height, out float den) {
    den = uv.y * cos(uPitch) + uFocal * sin(uPitch);
    return height * vec2(uv.x, uFocal * cos(uPitch) - uv.y * sin(uPitch)) / max(den, 0.001);
  }

  // 빛줄기가 모이는 자리 — 화면 왼쪽 가장자리 위, 위 가장자리에서 화면 높이 1/3 위 (세로 한 화면 = 1)
  vec2 sunAt() {
    return vec2(-0.48 * uResolution.x / uResolution.y, 0.83);
  }

  // 가장 밝은 천장 — 왼쪽에서 1/5, 위 가장자리에서 uDrop 아래
  vec2 glareAt() {
    return vec2(-0.3 * uResolution.x / uResolution.y, 0.5 - uDrop);
  }

  // 밝은 천장 쪽 물결 면이 반짝이도록, 그 방향을 수면 밖 하늘로 꺾습니다. 스넬의 창(수직에서 48.6°) 안으로 당깁니다
  vec3 skySun() {
    vec3 s = lookUp(normalize(vec3(glareAt(), uFocal)), uPitch);
    float y = max(s.y, 0.7);
    vec2 side = normalize(s.xz) * sqrt(1.0 - y * y);
    return refract(vec3(side.x, y, side.y), vec3(0.0, -1.0, 0.0), 1.33);
  }

  /*
   * 물결 열두 줄기를 겹친 수면의 기울기. 대부분 앞뒤로 밀려와 화면에서 가로로 눕습니다.
   * footprint 는 한 픽셀이 덮는 수면 너비라, 그보다 잘은 물결은 미리 지워 먼 수면이 깜빡이지 않습니다.
   */
  vec2 waveSlope(vec2 p, float t, float footprint) {
    vec2 slope = vec2(0.0);
    for (int i = 0; i < 12; i++) {
      float fi = float(i);
      float len = pow(0.76, fi);
      float k = 6.2832 / len;
      float ang = 1.5708 + (fract(sin(fi * 12.9898 + 3.1) * 43758.5453) - 0.5) * 1.4;
      vec2 dir = vec2(cos(ang), sin(ang));
      float speed = sqrt(9.8 * k) * 0.05;
      float phase = dot(dir, p) * k - t * speed + fi * 1.7;
      float fade = exp(-k * footprint * k * footprint * 1.5);
      slope += dir * (0.13 * cos(phase) * fade);
    }
    return slope;
  }

  vec4 rayHash(float cell) {
    return fract(sin(vec4(12.9898, 78.233, 37.719, 93.989) * cell) * 43758.5453);
  }

  // 빛줄기 다발 하나 — 1분 남짓한 박자로 아주 조금 기울고 은은하게 밝아졌다 옅어집니다
  float rayBundle(float a, float center, float spread, float amp, float t, float seed) {
    float d = (a - center - 0.03 * sin(t * 0.21 + seed)) / spread;
    return amp * (0.8 + 0.2 * sin(t * 0.3 + seed * 2.3)) * exp(-d * d);
  }

  /*
   * 줄기 한 벌 — 해에서 본 각도를 한 라디안에 cells 칸으로 나눠 칸마다 keep 의 확률로 줄기를 둡니다.
   * 줄기마다 제자리에서 흔들리고 나타나는 깊이 · 길이가 다릅니다. 한 픽셀보다 가늘어지는 줄기는
   * 그만큼 넓혀 계단지지 않습니다.
   */
  float rayComb(float a, float r, float cells, float keep, float wMin, float wMax, float sharp, float t, float seed) {
    float ca = a * cells;
    float pixel = cells / (r * uResolution.y);
    float sum = 0.0;
    for (int k = -2; k <= 2; k++) {
      float cell = floor(ca) + float(k);
      vec4 h = rayHash(cell + seed);
      float center = cell + 0.5 + 0.4 * (h.x - 0.5) + 0.2 * sin(t * (0.3 + 0.25 * h.y) + 6.2832 * h.z);
      float w = mix(wMin, wMax, h.y);
      float we = sqrt(w * w + pixel * pixel);
      float d = (ca - center) / we;
      float start = mix(0.5, 0.85, h.z);
      float reach = smoothstep(start - 0.2, start + 0.2, r) * exp(-r * mix(0.25, 0.7, h.x));
      float amp = mix(0.4, 1.0, fract(h.x * 7.31 + h.y * 3.17)) * (0.75 + 0.25 * sin(t * (0.35 + 0.2 * h.w) + 6.2832 * h.x));
      float dd = d * d;
      sum += step(1.0 - keep, h.w) * amp * (w / we) * exp(-mix(dd, dd * dd, sharp)) * reach;
    }
    return sum;
  }

  // 레퍼런스에서 잰 다발 자리(56° · 82° · 43° · 29°)에 부드러운 굵은 줄기 · 또렷한 가는 줄기 두 벌
  float sunRays(vec2 uv, float t) {
    vec2 v = uv - sunAt();
    float r = length(v);
    float a = atan(-v.y, v.x);
    float gather = 0.06
      + rayBundle(a, 0.977, 0.09, 1.0, t, 0.0)
      + rayBundle(a, 1.431, 0.12, 1.0, t, 2.1)
      + rayBundle(a, 0.75, 0.04, 0.3, t, 4.2)
      + rayBundle(a, 0.506, 0.06, 0.35, t, 5.3);
    float beams = rayComb(a, r, 12.0, 0.6, 0.25, 0.55, 0.6, t, 200.0);
    float streaks = rayComb(a, r, 26.0, 0.7, 0.25, 0.45, 1.0, t, 0.0);
    float soft = smoothstep(0.4, 0.9, r) * exp(-r * 0.5);
    return gather * (0.3 * soft + 0.7 * beams + 0.45 * streaks);
  }

  void main() {
    float t = uTime;
    float deep = clamp(uDepth, 0.0, 1.0);
    float dive = clamp(uDive, 0.0, 1.0);
    vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;

    // 방이 깊을수록, 가라앉을수록 수면이 멀어집니다(끝까지 가라앉으면 3.5 배)
    float height = mix(1.0, 2.6, deep) * (1.0 + 2.5 * dive);
    float dim = exp(-(height - 1.0) * 0.5);
    float atten = exp(-1.6 * dive);

    vec2 glow = glareAt();
    float lightDist = length(uv - glow);
    float nearSun = 0.7 * exp(-lightDist * 1.1);
    // 천장은 원근으로 납작하게 보여, 밝은 자리도 가로로 긴 타원입니다
    float glare = 0.33 * exp(-length((uv - glow) * vec2(0.8, 1.3)) * 3.4);
    vec3 sunSky = skySun();
    float surface = 0.5 * uFine + 0.5 * uWide;
    vec3 light = vec3(0.0);

    vec3 dir = lookUp(normalize(vec3(uv, uFocal)), uPitch);
    float den;
    vec2 hit = ceilingAt(uv, height, den);
    // 화면 맨 위 줄의 수면이 얼마나 앞에 있는지 — 옅어지는 정도를 이 거리에 견줘 위쪽은 늘 또렷합니다
    float topDen;
    float aheadTop = ceilingAt(vec2(0.0, 0.5), 1.0, topDen).y;
    if (den > 0.02) {
      float ahead = hit.y / height;
      float clear = exp(-max(ahead / aheadTop - 1.0, 0.0) * 0.5) * dim;
      if (clear > 0.004) {
        float footprint = height * uFocal / (den * den * uResolution.y);
        vec2 slope = waveSlope(hit, t, footprint);
        vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
        float cosi = dot(dir, up);
        // 1 - (1.33 · sinθ)² — 0 보다 작으면 전반사, 클수록 하늘빛이 잘 빠져나갑니다
        float pass = smoothstep(0.0, 0.5, 1.0 - 1.769 * (1.0 - cosi * cosi));
        vec3 outDir = refract(dir, -up, 1.33);
        float sky = pass * (0.35 + 0.65 * max(outDir.y, 0.0));
        vec3 bounce = reflect(dir, -up);
        sky += (1.0 - pass) * 0.22 * (1.0 - smoothstep(0.0, 0.5, -bounce.y));
        float glint = pass * pow(max(dot(outDir, sunSky), 0.0), 60.0);
        float lit = 0.15 + 1.3 * nearSun + 6.0 * glare;
        light += (uGlow * (0.05 + 0.95 * sky) * surface + uCore * glint * 1.2 * uWide) * clear * lit;
        // 가장 밝은 천장은 눈부십니다 — 마루는 거의 희고 골은 어둡게 남습니다
        light += uGlow * surface * clear * glare * (0.15 + 0.85 * sky) * 16.0;
      }
      light += uGlow * uFine * clear * (0.02 + 0.12 * nearSun);
    }

    // 물속 — 수면 쪽과 밝은 천장 쪽으로 갈수록 은은하게 밝습니다
    float horizon = -uFocal * tan(uPitch);
    float haze = (0.03 + 0.07 * smoothstep(horizon - 0.15, 0.5, uv.y)) * (0.35 + 1.5 * nearSun);
    light += uGlow * uFine * haze * mix(1.0, 0.55, deep);

    float strength = (0.35 * uFine + 0.65 * uWide) * uRays * mix(1.0, 0.6, deep);
    float corona = 0.42 * exp(-lightDist * 2.6);
    light = (light * uIntensity + uGlow * (sunRays(uv, t) * 1.8 + corona * 0.6) * strength) * atten;

    float alpha = clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0);
    gl_FragColor = vec4(min(light, vec3(alpha)), alpha);
  }
`,b=n(),x=.75,S=400,C=160,w={caustics:_,underwater:y},T=`--night-sink`,E=e=>Math.min(Math.max(e,0),1),D=e=>Math.min(Math.max(e-1,0),1),O={alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1,powerPreference:`low-power`};function k(e,t,n){let r=e.getPropertyValue(t).trim()||n;return new u(r).convertLinearToSRGB()}function A({className:e,layers:t=2,look:n=`caustics`}){let u=(0,p.useRef)(null),_=(0,p.useRef)(t),y=(0,p.useRef)(n),A=(0,p.useRef)(null),j=(0,p.useRef)(null);return(0,p.useEffect)(()=>{_.current=t,A.current?.()},[t]),(0,p.useEffect)(()=>{y.current=n,j.current?.()},[n]),(0,p.useEffect)(()=>{let e=u.current;if(!e)return;let t=document.createElement(`canvas`);if(!(t.getContext(`webgl2`,O)??t.getContext(`webgl`,O)))return;t.className=`block size-full`,e.append(t);let n=new a({canvas:t,...O});n.setClearColor(0,0);let r=getComputedStyle(e),p={uTime:{value:0},uResolution:{value:new o(1,1)},uScale:{value:h.scale},uIntensity:{value:h.intensity},uDispersion:{value:h.dispersion},uRays:{value:h.rays},uWobble:{value:h.wobble},uGlow:{value:k(r,`--caustics-glow`,`#a7c8db`)},uCore:{value:k(r,`--caustics-core`,`#f2f9ff`)},uFine:{value:E(_.current)},uWide:{value:D(_.current)},uDive:{value:0},uDepth:{value:v.depth},uPitch:{value:v.pitch*Math.PI/180},uFocal:{value:.5/Math.tan(v.fov*Math.PI/360)},uDrop:{value:v.glareDrop}},b=new s,M=new l(-1,1,1,-1,0,1),N=new d(2,2),P=new f({uniforms:p,vertexShader:g,fragmentShader:w[y.current],depthTest:!1,depthWrite:!1}),F=new c(N,P);F.frustumCulled=!1,b.add(F);let I=e.parentElement,L=``,R=()=>y.current===`underwater`?m(window.scrollY,window.innerHeight,v.halfScreens):0,z=()=>{let e=(p.uDive.value*v.roomDim).toFixed(3);e!==L&&(L=e,I?.style.setProperty(T,e))},B=performance.now(),V=B,H=t=>{let r=Math.max(t-V,0);V=Math.max(t,V);let i=1-Math.exp(-r/S);p.uFine.value+=(E(_.current)-p.uFine.value)*i,p.uWide.value+=(D(_.current)-p.uWide.value)*i,p.uDive.value+=(R()-p.uDive.value)*(1-Math.exp(-r/C)),z(),p.uTime.value=(t-B)/1e3*h.speed,n.render(b,M),e.dataset.ready=``},U=i(),W=B;U&&(A.current=()=>{p.uFine.value=E(_.current),p.uWide.value=D(_.current),p.uDive.value=R(),H(W)});let G=()=>{y.current===`underwater`&&A.current?.()};U&&window.addEventListener(`scroll`,G,{passive:!0}),j.current=()=>{P.fragmentShader=w[y.current],P.needsUpdate=!0,U&&A.current?.()};let K=()=>{n.setPixelRatio(Math.min(window.devicePixelRatio,1)*x),n.setSize(e.clientWidth,e.clientHeight,!1),n.getDrawingBufferSize(p.uResolution.value),H(W)},q=new ResizeObserver(K);q.observe(e),K();let J=0,Y=e=>{J=requestAnimationFrame(Y),!(e-W<31.333333333333336)&&(W=e,H(e))};return U||(J=requestAnimationFrame(Y)),()=>{A.current=null,j.current=null,window.removeEventListener(`scroll`,G),I?.style.removeProperty(T),cancelAnimationFrame(J),q.disconnect(),N.dispose(),P.dispose(),n.dispose(),n.forceContextLoss(),t.remove(),delete e.dataset.ready}},[]),(0,b.jsx)(`div`,{ref:u,"aria-hidden":`true`,className:r(`pointer-events-none opacity-0 transition-opacity duration-1000 data-ready:opacity-100 motion-reduce:transition-none`,e)})}export{A as WaterCaustics};