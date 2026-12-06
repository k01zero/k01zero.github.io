// 동전 무더기 — 원본 core/designsystem/component/CoinPile.kt(Compose Canvas)를 캔버스로 옮긴 것. 의존성 · 빌드 없음.
// 1 CSS px = 1dp. 색은 host의 CSS 변수(--coin-face · --coin-side · --coin-line · --coin-glow)를 그릴 때마다 읽는다.
// 무더기는 자리 밖(왼쪽 · 위)으로 넘치고 뒤 빛은 더 넓게 퍼지므로, 캔버스는 host보다 크게 음수 위치에 깐다.

const F = Math.fround;
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ── YamuMotion(theme/Dimens.kt) ──
const SHORT_MS = 150;
const COIN_START_DELAY_MS = 200; // = SCREEN_SWAP_MS
const COIN_STAGGER_MS = 40;
const COIN_WINDOW_MAX_MS = 1300;
const COIN_FALL_MS = 460;
const COIN_STACK_GAP_MS = 30;

// ── CoinPileSpec(dp · 동전 지름 배수) ──
const WIDTH_IN_COINS = 5.6;
const HEIGHT_SHARE = 0.42;
const MIN_DIAMETER = 28;
const MAX_DIAMETER = 60;
const STEP_RATIO = 0.13;
const FACE_RATIO = 0.13;
const FLOOR_INSET = 0.5;
const ROW_RAISE = 0.24;
const RIGHT_INSET = 0;
const SPREAD = 0.4;
const ORDER_JITTER = 0.1;
const COIN_DX = 0.045;
const TOP_TILT_DEG = 6;
const STRAY_TILT_DEG = 10;
const FALL_REF = 180;
const START_SPREAD = 0.3;
const FADE_IN = 0.25;
const TAPER_LINEAR = 0.25;
const TAPER_POWER = 5;
const TIME_JITTER = 0.45;
const DRIFT = 14;
const TILT_DEG = 18;
const REBOUND = 0.07;
const HOP = 0.35;
const HOP_MIN_SHARE = 0.35;
const HOP_SPEED = 0.9;
const HIT_SLOP = 16;
const SPARKLES = 7;
const SPARKLE_DISTANCE = 56;
const SPARKLE_SIZE = 6;
const GLOW_RADIUS = 0.8;
const GLOW_ALPHA = 0.2;
const GLOW_TAP_BOOST = 0.2;
const SHADOW_WIDTH = 1.15;
const SHADOW_FLAT = 0.16;
const SHADOW_ALPHA = 0.9;
const RING_ALPHA = 0.55;
const RING_SCALE = 0.64;
const RING_WIDTH = 1;
const GROOVE_WIDTH = 1;
const GHOST_LINE = 1.3;
const GHOST_DASH = 3;
const GHOST_GAP = 2.4;
const GHOST_FILL_ALPHA = 0.08;
const GHOST_SIDE_ALPHA = 0.62;
const GHOST_FACE_ALPHA = 0.75;

// ── PileMotion ──
const REBOUND_MS = 160;
const HOP_MS = 340;
const SPARKLE_MS = 450;
const HOP_TOTAL_MS = 900;
const RESTED_MS = -1_000_000;

/** 매번 같은 -1 ~ 1. Kotlin Float 그대로(쌓는 순서가 앱과 같도록) */
function wobble(seed) {
  const m = (((seed * 7919 + 104_729) % 997) + 997) % 997;
  return F(F(m / 498) - 1);
}

/** 동전 한 줄 — 가로 자리 x(지름 배수), 앞에서부터 row번째 줄, 최대 cap개, 바닥을 올리는 lift, 채우는 순서를 앞당기는 bias */
const stack = (x, row, cap, lift = 0, bias = 0) => ({ x, row, cap, lift, bias });

/** 손으로 부은 더미 — 앞 6 · 4 · 3 · 2줄, 모두 32개, 왼쪽에 한 개가 떨어져 있다 */
const STACKS = [
  stack(0.04, 0, 3), stack(-1.0, 0, 3), stack(0.97, 0, 2), stack(-1.93, 0, 2, 0.02),
  stack(1.95, 0, 1), stack(-2.45, 0, 1, 0, -0.5),
  stack(-0.47, 1, 3), stack(0.52, 1, 4, 0.02), stack(-1.46, 1, 2), stack(1.44, 1, 2, 0.03),
  stack(0.03, 2, 3), stack(-0.96, 2, 1), stack(0.99, 2, 2),
  stack(0.55, 3, 2), stack(-0.4, 3, 1),
];

/** 뒷줄부터, 같은 줄은 바깥부터 — 앞 · 안쪽 줄이 뒤 · 바깥 줄을 덮는다 */
const DRAW_ORDER = STACKS.map((_, i) => i)
  .sort((a, b) => STACKS[b].row - STACKS[a].row || Math.abs(STACKS[b].x) - Math.abs(STACKS[a].x));

/** 몇 번째 동전이 어느 줄에 얹히는지. 낮고 가운데에 가까운 자리부터, 조금씩 섞어서(32비트 Float 계산 그대로) */
const FILL_ORDER = (() => {
  const slots = [];
  STACKS.forEach((s, i) => {
    for (let level = 0; level < s.cap; level++) {
      let k = F(s.row * F(ROW_RAISE));
      k = F(k + F(s.lift));
      k = F(k + F(level * F(STEP_RATIO)));
      k = F(k + F(Math.abs(F(s.x)) * F(SPREAD)));
      k = F(k + F(s.bias));
      k = F(k + F(wobble(i * 37 + level * 11) * F(ORDER_JITTER)));
      slots.push({ i, k });
    }
  });
  return slots.sort((a, b) => a.k - b.k || a.i - b.i).map(s => s.i);
})();

/** 무더기에 놓을 수 있는 동전 전부(32) */
export const MAX_COINS = FILL_ORDER.length;

const COUNT_STEPS = [
  [1, 1], [10_000, 2], [30_000, 3], [50_000, 5], [100_000, 8], [200_000, 11], [300_000, 14],
  [500_000, 17], [700_000, 20], [1_000_000, 23], [2_000_000, 26], [3_000_000, 29], [5_000_000, 32],
];

/** 금액 → 동전 수(CoinPile(amount)가 쓰는 구간). 0 이하 0개 · 35만 원 14개 · 500만 원 이상 32개 */
export function coinCountFor(amount) {
  let n = 0;
  for (const [from, count] of COUNT_STEPS) if (amount >= from) n = count;
  return n;
}

/**
 * 홈 혜택 히어로가 실제로 쓰는 동전 수(feature/home/data/HomeBenefit.kt benefitCoins) — 확정 금액만.
 * 5,000원부터 32개로 꽉 차고 그 아래는 금액에 비례(약 156원에 한 개, 올림)
 */
export function benefitCoins(confirmed) {
  if (!(confirmed > 0)) return 0;
  return Math.floor((Math.min(confirmed, 5_000) * MAX_COINS + 4_999) / 5_000);
}

/** 금액 글자를 올리는 곡선 — 처음 빠르고 끝에서 천천히 멈춘다 */
const rollEase = t => 1 - (1 - clamp(t, 0, 1)) ** 3;

/**
 * rememberRolledAmount — 들어오는 동안 보일 금액. progress는 onProgress가 준 값(이미 곡선을 탄 0 → 1).
 * 앱은 1원 단위로 반올림한다(step 1). step을 주면 끝(1) 전까지는 그 단위로, 끝에서는 정확히
 */
export function rollAmount(target, progress, step = 1) {
  const p = clamp(Number(progress) || 0, 0, 1);
  if (p >= 1) return target;
  const v = target * p;
  return step > 1 ? Math.round(v / step) * step : Math.round(v);
}

/** [coins]개 무더기의 기준에서 오른쪽 끝까지(지름 배수) — 오른쪽 줄만 본다 */
function pileRightEdge(coins) {
  let edge = -Infinity;
  for (let i = 0; i < Math.min(coins, FILL_ORDER.length); i++) edge = Math.max(edge, STACKS[FILL_ORDER[i]].x + 0.5);
  return edge === -Infinity ? 0.5 : edge;
}

/** 무더기 모양 — 자리 크기(CSS px = dp)와 동전 수로 정한다. 무더기의 오른쪽 끝을 자리 오른쪽 끝에 맞춘다 */
class CoinLayout {
  constructor(width, height, coins) {
    const dp = 1;
    this.width = width;
    this.height = height;
    this.dp = dp;
    this.coins = coins;
    this.diameter = clamp(Math.min(width / WIDTH_IN_COINS, height * HEIGHT_SHARE), MIN_DIAMETER * dp, MAX_DIAMETER * dp);
    this.radius = this.diameter / 2;
    this.step = this.diameter * STEP_RATIO;
    this.faceRy = this.diameter * FACE_RATIO;
    this.floorY = height - FLOOR_INSET * dp;
    this.startFaceY = this.radius; // 정면을 보고 있어도 자리 안에서 출발
    this.anchorX = width - RIGHT_INSET * dp - pileRightEdge(coins) * this.diameter;
  }
  centerX(s) { return this.anchorX + STACKS[s].x * this.diameter; }
  /** 쌓인 동전 하나가 줄에서 비켜난 거리 — 매번 같다 */
  coinDx(s, level) { return wobble(s * 31 + level * 17 + 5) * COIN_DX * this.diameter; }
  /** s 줄의 level번째(바닥 0) 동전 윗면 가운데 y */
  restFaceY(s, level) {
    const st = STACKS[s];
    const floor = this.floorY - (st.row * ROW_RAISE + st.lift) * this.diameter;
    return floor - level * this.step - this.step - this.faceRy;
  }
  /** 중력처럼 — 걸리는 시간은 거리의 제곱근에 비례, FALL_REF만큼 떨어지는 데 COIN_FALL_MS */
  fallMs(s, level, fromY = this.startFaceY) {
    return COIN_FALL_MS * Math.sqrt(Math.max(0, this.restFaceY(s, level) - fromY) / (FALL_REF * this.dp));
  }
}

/** n개 중 k번째(0부터)가 떨어지기 시작하는 때 — 앞은 촘촘하고 끝으로 갈수록 드문드문, 박자는 조금씩 흔든다 */
function dropDelay(k, n) {
  if (n <= 1 || k === 0) return 0;
  const window = Math.min(n * COIN_STAGGER_MS, COIN_WINDOW_MAX_MS);
  const u = k / (n - 1);
  const a = TAPER_LINEAR, p = TAPER_POWER;
  const base = window * (a * u + (1 - a) * u ** p);
  const localGap = window / (n - 1) * (a + (1 - a) * p * u ** (p - 1));
  return Math.max(0, base + wobble(k * 13 + 5) * TIME_JITTER * localGap);
}

function makeDrop(l, s, level, earliest, belowLandMs, reduce, top) {
  const seed = s * 31 + level * 17;
  const st = STACKS[s];
  const restTilt = st.cap === 1 && st.row === 0 ? wobble(seed + 6) * STRAY_TILT_DEG
    : top ? wobble(seed + 6) * TOP_TILT_DEG : 0;
  const restY = l.restFaceY(s, level);
  if (reduce) return { stack: s, level, startMs: earliest, fallMs: 0, landMs: earliest, startY: restY, drift: 0, tilt: 0, turns: 0, restTilt };
  // 어떤 건 위끝에서, 어떤 건 조금 아래에서 나타난다
  const startY = l.startFaceY + (wobble(seed + 4) + 1) / 2 * START_SPREAD * Math.max(0, restY - l.startFaceY);
  const fall = l.fallMs(s, level, startY);
  const startMs = Math.max(earliest, belowLandMs + COIN_STACK_GAP_MS - fall);
  return {
    stack: s, level, startMs, fallMs: fall, landMs: startMs + fall, startY,
    drift: wobble(seed + 1) * DRIFT * l.dp,
    tilt: wobble(seed + 2) * TILT_DEG,
    turns: 1.75 + wobble(seed + 3) * 0.75,
    restTilt,
  };
}

/** FILL_ORDER 순서대로 coins개 — 같은 줄 위 동전은 아래 동전이 닿고 COIN_STACK_GAP_MS 뒤에 닿는다 */
function buildDrops(l, coins, fromMs, reduce) {
  const target = Math.min(coins, FILL_ORDER.length);
  const counts = new Array(STACKS.length).fill(0);
  const tops = new Array(STACKS.length).fill(-Infinity);
  const finalCounts = new Array(STACKS.length).fill(0);
  for (let i = 0; i < target; i++) finalCounts[FILL_ORDER[i]]++;
  const drops = [];
  for (let i = 0; i < target; i++) {
    const s = FILL_ORDER[i];
    const earliest = reduce ? fromMs : fromMs + dropDelay(drops.length, target);
    const d = makeDrop(l, s, counts[s], earliest, tops[s], reduce, counts[s] === finalCounts[s] - 1);
    drops.push(d);
    counts[s]++;
    tops[s] = d.landMs;
  }
  return drops;
}

/** Compose CubicBezierEasing */
function cubicBezier(x1, y1, x2, y2) {
  const bx = t => 3 * x1 * (1 - t) ** 2 * t + 3 * x2 * (1 - t) * t * t + t ** 3;
  const by = t => 3 * y1 * (1 - t) ** 2 * t + 3 * y2 * (1 - t) * t * t + t ** 3;
  const dx = t => 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * (1 - t) * t + 3 * (1 - x2) * t * t;
  return x => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = bx(t) - x;
      if (Math.abs(e) < 1e-6) return by(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0, hi = 1;
    t = x;
    for (let i = 0; i < 30; i++) {
      const v = bx(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return by(t);
  };
}
/** YamuMotion.out — 들어오며 퍼지는 것(반짝이) */
const easeOut = cubicBezier(0.22, 1, 0.36, 1);

// ── 색 ──
const COLOR_VARS = {
  face: ['--coin-face', '#FFD43B'],
  side: ['--coin-side', '#F5A800'],
  line: ['--coin-line', '#D98C00'],
  glow: ['--coin-glow', '#FFF1C9'],
  // 앱에서는 onHero(흰색) · scrim(검정, 진하기는 따로 정함) — 바꿀 일이 있으면 변수로
  sparkle: ['--coin-sparkle', '#FFFFFF'],
  ghost: ['--coin-ghost', '#FFFFFF'],
  shadow: ['--coin-shadow', '#000000'],
};

/** 어떤 CSS 색이든 {r,g,b,a}로 — 캔버스에 넣었다 읽으면 #rrggbb 또는 rgba(...)로 바뀐다 */
function makeColorParser(ctx) {
  const cache = new Map();
  return (value, fallback) => {
    const key = `${value}|${fallback}`;
    let c = cache.get(key);
    if (c) return c;
    ctx.fillStyle = fallback;
    if (value) ctx.fillStyle = value;
    const s = String(ctx.fillStyle);
    if (s[0] === '#') {
      const n = parseInt(s.slice(1, 7), 16);
      c = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
    } else {
      const m = s.match(/[\d.]+/g) || [0, 0, 0, 1];
      c = { r: +m[0], g: +m[1], b: +m[2], a: m[3] == null ? 1 : +m[3] };
    }
    cache.set(key, c);
    return c;
  };
}
/** 색 진하기에 alpha를 곱함(Compose drawXxx(color, alpha)) */
const tint = (c, alpha) => `rgba(${c.r},${c.g},${c.b},${clamp(c.a * alpha, 0, 1)})`;
/** 진하기를 alpha로 바꿈(Compose color.copy(alpha)) */
const withAlpha = (c, alpha) => `rgba(${c.r},${c.g},${c.b},${clamp(alpha, 0, 1)})`;

// ── 동전 그리기 ──

/** 옆면 → 윗면 → 윗면 안쪽 고리. 쌓인 동전은 아래 동전과 닿는 곳에 진한 홈 */
function drawCoin(ctx, cx, faceY, r, ry, thick, colors, groove, alpha, dp) {
  const oy = Math.max(ry, 0.5);
  if (thick > 0.5) {
    ctx.beginPath();
    ctx.moveTo(cx - r, faceY);
    ctx.lineTo(cx - r, faceY + thick);
    ctx.ellipse(cx, faceY + thick, r, oy, 0, Math.PI, 0, true); // 아래쪽 반원, 왼쪽 → 오른쪽
    ctx.lineTo(cx + r, faceY);
    ctx.closePath();
    ctx.fillStyle = tint(colors.side, alpha);
    ctx.fill();
    if (groove) {
      ctx.beginPath();
      ctx.ellipse(cx, faceY + thick, r, oy, 0, 0, Math.PI, false);
      ctx.lineWidth = GROOVE_WIDTH * dp;
      ctx.strokeStyle = tint(colors.line, alpha);
      ctx.stroke();
    }
  }
  ctx.beginPath();
  ctx.ellipse(cx, faceY, r, oy, 0, 0, TAU);
  ctx.fillStyle = tint(colors.face, alpha);
  ctx.fill();
  if (oy > 2 * dp) {
    ctx.beginPath();
    ctx.ellipse(cx, faceY, r * RING_SCALE, oy * RING_SCALE, 0, 0, TAU);
    ctx.lineWidth = RING_WIDTH * dp;
    ctx.strokeStyle = tint(colors.line, alpha * RING_ALPHA);
    ctx.stroke();
  }
}

/** 점선 동전 — 확정 전 금액. 속은 거의 비우고 옆면 · 윗면 테두리만 흰 점선 */
function drawGhostCoin(ctx, cx, faceY, r, ry, thick, colors, alpha, dp) {
  const oy = Math.max(ry, 0.5);
  ctx.save();
  ctx.lineWidth = GHOST_LINE * dp;
  ctx.setLineDash([GHOST_DASH * dp, GHOST_GAP * dp]);
  if (thick > 0.5) {
    ctx.beginPath();
    ctx.moveTo(cx - r, faceY);
    ctx.lineTo(cx - r, faceY + thick);
    ctx.ellipse(cx, faceY + thick, r, oy, 0, Math.PI, 0, true);
    ctx.lineTo(cx + r, faceY);
    ctx.strokeStyle = tint(colors.ghost, alpha * GHOST_SIDE_ALPHA);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(cx, faceY, r, oy, 0, 0, TAU);
  ctx.fillStyle = tint(colors.ghost, alpha * GHOST_FILL_ALPHA);
  ctx.fill();
  ctx.strokeStyle = tint(colors.ghost, alpha * GHOST_FACE_ALPHA);
  ctx.stroke();
  ctx.restore();
}

function rotated(ctx, deg, px, py, draw) {
  if (!deg) { draw(); return; }
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(deg * Math.PI / 180);
  ctx.translate(-px, -py);
  draw();
  ctx.restore();
}

/**
 * 동전 무더기를 host 안에 그린다.
 * @param {HTMLElement} host 크기가 정해진 빈 블록(CSS px = dp). 캔버스는 이 안에 절대 위치로, 자리 밖까지 넓게 깐다
 * @param {object} o
 * @param {number} o.coins 꽉 찬 동전 수(0~32)
 * @param {number} [o.ghost=0] 그 위에 얹는 점선 동전 수(합 최대 32)
 * @param {boolean} [o.animate=true] false면 다 쌓인 모양을 바로 그린다(탭을 오가 다시 그릴 때)
 * @param {(p:number)=>void} [o.onProgress] 금액 글자를 올릴 비율 0 → 1(앱의 CoinPileState.rolled — 이미 곡선을 탐)
 * @param {(info:{sheen:boolean})=>void} [o.onEntered] 들어오는 모션이 끝났을 때 한 번. sheen은 앱이 빛을 훑을 때만 true
 * @param {boolean} [o.interactive=true] 동전을 누르면 튀어 오름(동전 밖 누르기는 부모로 그대로)
 */
export function mountCoinPile(host, { coins = 0, ghost = 0, animate = true, onProgress, onEntered, interactive = true } = {}) {
  const solid = clamp(Math.floor(Number(coins) || 0), 0, MAX_COINS);
  const total = Math.min(MAX_COINS, solid + Math.max(0, Math.floor(Number(ghost) || 0)));

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true'); // 장식 — 금액은 글자가 말한다
  canvas.style.cssText = 'position:absolute;display:block;pointer-events:none;left:0;top:0;width:0;height:0';
  const style = getComputedStyle(host); // 살아 있는 값 — 테마가 바뀌면 따라 바뀐다
  const prevPosition = host.style.position;
  const setPosition = style.position === 'static';
  if (setPosition) host.style.position = 'relative';
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const parseColor = makeColorParser(ctx);
  const colors = {};

  const mql = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduce = !!mql?.matches;

  let w = 0, h = 0;
  let layout = null;
  let drops = [];
  let box = null; // 캔버스가 덮는 범위(host 기준 CSS px)
  let backing = 0; // 캔버스 1 CSS px당 픽셀
  let entered = !animate;
  let sheen = false;
  let firedEntered = false;
  let rolled = -1;
  let rollFrom = 0, rollTo = 0;
  let origin = -1, clockMs = 0, raf = 0;
  let hopAt = -Infinity, hopX = 0, hopY = 0;
  let destroyed = false;

  const nowMs = () => (origin < 0 ? 0 : performance.now() - origin);

  function setRolled(v) {
    if (v === rolled) return;
    rolled = v;
    onProgress?.(v);
  }
  function fireEntered() {
    if (firedEntered) return;
    firedEntered = true;
    onEntered?.({ sheen });
  }

  // ── 상태 ──
  /** 들어오는 모션. 이미 돌고 있으면 시계는 그대로 두고 순서만 다시 정한다(닿은 것은 닿은 채) */
  function enter(next) {
    layout = next;
    drops = buildDrops(next, total, reduce ? 0 : COIN_START_DELAY_MS, reduce);
    sheen = !reduce;
    if (reduce || !drops.length) setRolled(1);
    else {
      rollFrom = Math.min(...drops.map(d => d.startMs));
      rollTo = Math.max(...drops.map(d => d.landMs));
    }
    fitCanvas();
    run();
  }
  /** 이미 쌓인 모양(들어오는 모션 없이) */
  function rest(next) {
    layout = next;
    drops = buildDrops(next, total, RESTED_MS, true);
    setRolled(1);
    fitCanvas();
    paint();
  }
  function applySize() {
    const nw = host.offsetWidth, nh = host.offsetHeight; // 조상의 transform: scale과 상관없는 크기
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    if (w <= 0 || h <= 0) return;
    const next = new CoinLayout(w, h, total);
    if (!entered) enter(next);
    else if (!layout) rest(next);
    else { layout = next; fitCanvas(); paint(); } // 자리 크기만 바뀜 — 같은 동전을 새 크기로
  }

  function endMs() {
    let end = 0;
    for (const d of drops) end = Math.max(end, d.landMs + (reduce ? SHORT_MS : REBOUND_MS));
    return Math.max(end, hopAt + HOP_TOTAL_MS);
  }
  function run() {
    if (!raf && !destroyed) raf = requestAnimationFrame(frame);
  }
  function frame(ts) {
    raf = 0;
    if (destroyed) return;
    if (origin < 0) origin = ts;
    clockMs = ts - origin;
    if (!entered && rollTo > rollFrom) setRolled(rollEase((clockMs - rollFrom) / (rollTo - rollFrom)));
    paint();
    if (clockMs < endMs()) run();
    else if (layout && !entered) {
      entered = true;
      setRolled(1);
      fireEntered();
    }
  }

  // ── 움직임 ──
  /** 누르기 물결: 누른 자리에서 가까운 줄부터 차례로 튀어 오른다. 줄은 통째로 움직인다 */
  function hopOffset(s, now) {
    const l = layout;
    const distance = Math.abs(l.centerX(s) - hopX);
    const q = (now - hopAt - distance / (HOP_SPEED * l.dp)) / HOP_MS;
    if (!(q >= 0 && q < 1)) return 0;
    const near = 1 - Math.min(1, distance / (3 * l.diameter));
    const height = l.diameter * HOP * (HOP_MIN_SHARE + (1 - HOP_MIN_SHARE) * near);
    return -height * Math.sin(Math.PI * q);
  }
  /** 닿는 순간 살짝 튐 — 그 사이 위에 다음 동전이 닿으면 튀지 않는다 */
  function rebound(d, now) {
    const q = (now - d.landMs) / REBOUND_MS;
    if (q < 0 || q >= 1 || d.fallMs === 0) return 0;
    const above = drops.find(o => o.stack === d.stack && o.level === d.level + 1);
    if (above && above.landMs < d.landMs + REBOUND_MS) return 0;
    return -layout.diameter * REBOUND * Math.sin(Math.PI * q) * (1 - q);
  }
  /** 누른 자리가 무더기(둘레 여유 포함) 안인지 */
  function hits(x, y) {
    const l = layout;
    if (!l || !drops.length) return false;
    const slop = HIT_SLOP * l.dp;
    let left = Infinity, right = -Infinity, top = Infinity;
    for (const d of drops) {
      const cx = l.centerX(d.stack);
      left = Math.min(left, cx);
      right = Math.max(right, cx);
      top = Math.min(top, l.restFaceY(d.stack, d.level));
    }
    return x >= left - l.radius - slop && x <= right + l.radius + slop && y >= top - l.faceRy - slop * 2;
  }
  function hop(x, y) {
    hopAt = nowMs();
    hopX = x;
    hopY = y;
    run();
  }

  // ── 캔버스 ──
  /** 그림이 닿을 수 있는 범위 — 왼쪽으로 넘치는 동전 · 뒤 빛 · 떨어지며 밀리는 동전 · 반짝이까지 */
  function fitCanvas() {
    const l = layout;
    let x0 = 0, y0 = 0, x1 = w, y1 = h;
    if (l && drops.length) {
      const r = l.radius, d = l.diameter;
      let L = Infinity, R = -Infinity, T = Infinity;
      for (const o of drops) {
        const cx = l.centerX(o.stack);
        L = Math.min(L, cx - r);
        R = Math.max(R, cx + r);
        T = Math.min(T, l.restFaceY(o.stack, o.level));
      }
      // 빛: 쌓이는 동안 가운데가 조금 내려갈 수 있어 지름만큼 더
      const gx = (L + R) / 2, gy = (T + l.floorY) / 2, gr = Math.max((R - L) * GLOW_RADIUS, d * 1.2) + d;
      x0 = Math.min(x0, gx - gr, L - DRIFT * l.dp - d);
      x1 = Math.max(x1, gx + gr, R + DRIFT * l.dp + d);
      y0 = Math.min(y0, gy - gr, -r);
      y1 = Math.max(y1, gy + gr);
      const reach = (SPARKLE_DISTANCE + SPARKLE_SIZE + 2) * l.dp;
      x0 = Math.min(x0, -reach);
      x1 = Math.max(x1, w + reach);
      y0 = Math.min(y0, T - l.faceRy - 2 * HIT_SLOP * l.dp - reach);
    }
    const nb = { x: Math.floor(x0) - 2, y: Math.floor(y0) - 2 };
    nb.w = Math.ceil(x1) + 2 - nb.x;
    nb.h = Math.ceil(y1) + 2 - nb.y;
    if (!box || nb.x !== box.x || nb.y !== box.y || nb.w !== box.w || nb.h !== box.h) {
      box = nb;
      Object.assign(canvas.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
      backing = 0;
    }
    syncBacking();
  }
  /** 픽셀 밀도 × 2(조상이 scale로 키워도 또렷하게, 최대 4) */
  function syncBacking() {
    if (!box) return;
    const k = Math.min(4, Math.max(1, (window.devicePixelRatio || 1) * 2));
    if (k === backing) return;
    backing = k;
    canvas.width = Math.max(1, Math.ceil(box.w * k));
    canvas.height = Math.max(1, Math.ceil(box.h * k));
  }
  function readColors() {
    for (const key in COLOR_VARS) {
      const [name, fallback] = COLOR_VARS[key];
      colors[key] = parseColor(style.getPropertyValue(name).trim(), fallback);
    }
  }

  function paint() {
    if (destroyed) return;
    syncBacking();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const l = layout;
    if (!l || !box) return;
    readColors();
    ctx.setTransform(backing, 0, 0, backing, -box.x * backing, -box.y * backing); // 이제부터 host 기준 CSS px
    ctx.lineCap = 'butt';
    const now = clockMs;
    drawGlow(now);
    // 뒷줄부터 — 앞줄이 뒷줄 아래쪽을 가린다. 같은 줄은 아래 동전부터
    for (const s of DRAW_ORDER) {
      const lift = hopOffset(s, now);
      drops.forEach((d, i) => {
        if (d.stack !== s || now < d.landMs) return;
        const alpha = reduce ? clamp((now - d.startMs) / SHORT_MS, 0, 1) : 1;
        drawResting(d, lift + rebound(d, now), alpha, i >= solid);
      });
      if (!reduce) {
        drops.forEach((d, i) => {
          if (d.stack === s && now >= d.startMs && now < d.landMs) drawFalling(d, now, i >= solid);
        });
      }
    }
    drawSparkles(now);
  }

  function drawResting(d, offsetY, alpha, isGhost) {
    const l = layout;
    const x = l.centerX(d.stack) + l.coinDx(d.stack, d.level);
    const y = l.restFaceY(d.stack, d.level) + offsetY;
    rotated(ctx, d.restTilt, x, y, () => {
      if (isGhost) drawGhostCoin(ctx, x, y, l.radius, l.faceRy, l.step, colors, alpha, l.dp);
      else drawCoin(ctx, x, y, l.radius, l.faceRy, l.step, colors, d.level > 0, alpha, l.dp);
    });
  }

  /** 뒤집히며 떨어지다 닿는 순간 놓일 모양이 된다. 처음에는 흐리게 */
  function drawFalling(d, now, isGhost) {
    const l = layout;
    const p = clamp((now - d.startMs) / d.fallMs, 0, 1);
    const restY = l.restFaceY(d.stack, d.level);
    const y = d.startY + (restY - d.startY) * p * p;
    const x = l.centerX(d.stack) + l.coinDx(d.stack, d.level) + d.drift * (1 - p);
    const flat = Math.acos(l.faceRy / l.radius);
    const angle = flat + d.turns * Math.PI * (1 - p);
    const ry = l.radius * Math.abs(Math.cos(angle));
    const thick = l.step * Math.abs(Math.sin(angle)) / Math.sin(flat);
    const alpha = clamp(p / FADE_IN, 0, 1);
    rotated(ctx, d.restTilt + (d.tilt - d.restTilt) * (1 - p), x, y, () => {
      if (isGhost) drawGhostCoin(ctx, x, y, l.radius, ry, thick, colors, alpha, l.dp);
      else drawCoin(ctx, x, y, l.radius, ry, thick, colors, false, alpha, l.dp);
    });
  }

  /** 무더기 뒤 은은한 빛과 바닥 그림자 — 쌓이는 만큼 짙어지고, 누르면 빛이 잠깐 더 밝다 */
  function drawGlow(now) {
    const l = layout;
    let landed = 0, left = Infinity, right = -Infinity, top = Infinity;
    for (const d of drops) {
      if (now < d.landMs) continue;
      landed++;
      const cx = l.centerX(d.stack);
      left = Math.min(left, cx - l.radius);
      right = Math.max(right, cx + l.radius);
      top = Math.min(top, l.restFaceY(d.stack, d.level));
    }
    if (!landed) return;
    const share = landed / Math.max(1, drops.length);
    const cx = (left + right) / 2, cy = (top + l.floorY) / 2;
    const radius = Math.max((right - left) * GLOW_RADIUS, l.diameter * 1.2);
    const since = now - hopAt;
    const tap = since >= 0 && since <= HOP_TOTAL_MS ? Math.sin(Math.PI * since / HOP_TOTAL_MS) : 0;
    const alpha = Math.min(1, GLOW_ALPHA * share + GLOW_TAP_BOOST * tap);
    // 앱(Android)은 그러데이션을 premultiplied로 섞는다 — 같은 색의 투명으로 끝내면 캔버스에서도 같은 모양
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    glow.addColorStop(0, withAlpha(colors.glow, alpha));
    glow.addColorStop(1, withAlpha(colors.glow, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.fill();

    const fy = l.floorY - l.faceRy;
    const sr = (right - left) * SHADOW_WIDTH / 2;
    if (sr <= 0) return;
    ctx.save();
    ctx.translate(cx, fy);
    ctx.scale(1, SHADOW_FLAT);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, sr);
    shadow.addColorStop(0, withAlpha(colors.shadow, SHADOW_ALPHA * share));
    shadow.addColorStop(1, withAlpha(colors.shadow, 0));
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** 누른 자리에서 위쪽으로 흩어지는 반짝이(십자 별) — 금색과 흰색 */
  function drawSparkles(now) {
    const t = (now - hopAt) / SPARKLE_MS;
    if (!(t >= 0 && t < 1)) return;
    const l = layout;
    const e = easeOut(t);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.6 * l.dp;
    for (let i = 0; i < SPARKLES; i++) {
      const angle = (-160 + i * 140 / (SPARKLES - 1) + wobble(i * 7 + 3) * 8) * Math.PI / 180;
      const distance = SPARKLE_DISTANCE * l.dp * (0.7 + 0.3 * (wobble(i * 5 + 1) + 1) / 2) * e;
      const x = hopX + Math.cos(angle) * distance;
      const y = hopY + Math.sin(angle) * distance;
      const arm = SPARKLE_SIZE * l.dp * (1 - t);
      ctx.strokeStyle = tint(i % 2 === 0 ? colors.face : colors.sparkle, 1 - t);
      ctx.beginPath();
      ctx.moveTo(x - arm, y);
      ctx.lineTo(x + arm, y);
      ctx.moveTo(x, y - arm);
      ctx.lineTo(x, y + arm);
      ctx.stroke();
    }
  }

  // ── 누르기 — 자리(host) 안에서 동전 위를 눌렀을 때만 받는다. 밖은 부모(카드) 누르기로 ──
  let pressId = null;
  let swallowClick = false;
  function localPoint(e) {
    const rect = host.getBoundingClientRect();
    const sx = rect.width ? host.offsetWidth / rect.width : 1;
    const sy = rect.height ? host.offsetHeight / rect.height : 1;
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
  }
  function onDown(e) {
    swallowClick = false;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = localPoint(e);
    if (reduce || !hits(p.x, p.y)) return;
    e.stopPropagation();
    pressId = e.pointerId;
    swallowClick = true;
    host.setAttribute('data-pressing', ''); // 카드의 :active 눌림을 CSS로 끌 수 있게
  }
  function endPress() {
    pressId = null;
    host.removeAttribute('data-pressing');
  }
  function onUp(e) {
    if (e.pointerId !== pressId) return;
    endPress();
    e.stopPropagation();
    const p = localPoint(e);
    if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) return;
    hop(p.x, p.y);
    try { navigator.vibrate?.(8); } catch { /* 진동 없는 기기 */ }
  }
  function onCancel(e) {
    if (e.pointerId === pressId) endPress();
  }
  function onClick(e) {
    if (!swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
  }
  if (interactive) {
    host.addEventListener('pointerdown', onDown);
    host.addEventListener('pointerup', onUp);
    host.addEventListener('pointercancel', onCancel);
    host.addEventListener('pointerleave', onCancel); // 자리 밖으로 나가면 취소(앱과 같게)
    host.addEventListener('click', onClick);
  }

  const onReduceChange = () => { reduce = !!mql?.matches; paint(); };
  mql?.addEventListener?.('change', onReduceChange);

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => applySize()) : null;
  ro?.observe(host);

  // 시작 — 움직일 때는 금액 0부터(모션 줄이기면 앱처럼 처음부터 끝 금액), 아니면 바로 끝 모양
  if (animate) {
    setRolled(reduce ? 1 : 0);
    applySize();
  } else {
    applySize();
    setRolled(1);
    fireEntered();
  }

  return {
    /** 지금 상태를 다시 그림(테마가 바뀌었을 때) */
    redraw() {
      applySize();
      paint();
    },
    /** 처음부터 다시 떨어뜨림 — 금액도 0부터, 끝나면 onEntered를 다시 부른다 */
    replay() {
      if (destroyed) return;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      origin = -1;
      clockMs = 0;
      hopAt = -Infinity;
      entered = false;
      firedEntered = false;
      rolled = -1;
      setRolled(reduce ? 1 : 0);
      if (layout) enter(new CoinLayout(w, h, total));
      else applySize();
    },
    /** host 기준 좌표(CSS px)를 누른 것처럼 — 동전 위면 튀어 오르고 true */
    tap(x, y) {
      if (destroyed || reduce || !hits(x, y)) return false;
      hop(x, y);
      return true;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      ro?.disconnect();
      mql?.removeEventListener?.('change', onReduceChange);
      if (interactive) {
        host.removeEventListener('pointerdown', onDown);
        host.removeEventListener('pointerup', onUp);
        host.removeEventListener('pointercancel', onCancel);
        host.removeEventListener('pointerleave', onCancel);
        host.removeEventListener('click', onClick);
      }
      host.removeAttribute('data-pressing');
      canvas.remove();
      if (setPosition) host.style.position = prevPosition;
    },
  };
}
