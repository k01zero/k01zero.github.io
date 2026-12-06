// 반복 재생 — ?clip=<장면>으로 열면 정해 둔 순서대로 앱을 스스로 눌러 보여 주고, 끝나면 처음부터 다시.
// 포트폴리오 페이지에 iframe으로 넣어 GIF 대신 씁니다. 누르는 자리는 손가락 자국으로 보여 줍니다.
// 장면: home(홈 동전) · buy(이거 사도 될까) · perf(실적 관리) · pay(결제)
import { boot, nav, ui } from './core.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
/** 조건이 맞을 때까지 기다림(시간이 넘으면 거짓) */
async function until(ok, timeout = 8000) {
  const t0 = performance.now();
  while (!ok()) { if (performance.now() - t0 > timeout) return false; await sleep(50); }
  return true;
}
const at = name => () => nav.top?.name === name;

// ── 보임 — 바깥 창에서 안 보이면 다음 바퀴를 미룸(iframe 안에서도 바깥 창 기준) ──
let shown = false;
const waiters = [];
function watch() {
  const io = new IntersectionObserver(es => {
    shown = es.some(e => e.isIntersecting);
    if (shown) waiters.splice(0).forEach(f => f());
  }, { threshold: 0.35 });
  io.observe(document.getElementById('screen'));
}
const whenShown = () => (shown ? Promise.resolve() : new Promise(r => waiters.push(r)));

// ── 손가락 자국 ──
let finger;
/** 맨 위 화면(열린 시트 · 대화상자가 먼저)에서 찾기. 아래 막대는 기기 화면에서 */
function find(sel) {
  const scope = sel.startsWith('.bottombar') ? ui.vp : ui.layers.length ? ui.layers[ui.layers.length - 1].el : nav.top.el;
  const el = scope.querySelector(sel);
  if (!el) throw new Error(`찾을 곳 없음: ${sel}`);
  return el;
}
const toDp = (cx, cy) => { const vr = ui.vp.getBoundingClientRect(), k = ui.scale; return [(cx - vr.left) / k, (cy - vr.top) / k]; };
async function place(x, y, move = 280) {
  if (!finger.classList.contains('on')) {
    // 처음 나타날 때는 미끄러지지 않고 그 자리에서
    finger.style.transition = 'none';
    finger.style.left = x + 'px'; finger.style.top = y + 'px';
    void finger.offsetWidth;
    finger.style.transition = '';
    finger.classList.add('on');
    await sleep(160);
  } else {
    finger.style.left = x + 'px'; finger.style.top = y + 'px';
    await sleep(move);
  }
}
const lift = () => finger?.classList.remove('on');
const pointer = (type, target, cx, cy) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: cx, clientY: cy, pointerType: 'touch', isPrimary: true }));

/** sel(또는 요소) 가운데를 누름 — 누름 물결 · 키 눌림까지 실제 앱처럼 */
async function tap(sel, { hold = 110, move = 280 } = {}) {
  const el = typeof sel === 'string' ? find(sel) : sel;
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  await place(...toDp(cx, cy), move);
  finger.classList.add('down');
  pointer('pointerdown', el, cx, cy);
  await sleep(hold);
  pointer('pointerup', window, cx, cy);
  finger.classList.remove('down');
  el.click();
}
/** sel 스크롤 영역을 dy(아래로) · dx(옆으로)만큼 끌어 넘김 — 손가락은 반대쪽으로 움직임 */
async function swipe(sel, { dx = 0, dy = 0, dur = 700 } = {}) {
  const el = find(sel);
  const r = el.getBoundingClientRect();
  const [x0, y0] = toDp(r.left + r.width * (dx > 0 ? 0.8 : dx < 0 ? 0.2 : 0.5), r.top + r.height * (dy > 0 ? 0.7 : dy < 0 ? 0.3 : 0.5));
  await place(x0, y0);
  finger.classList.add('down');
  await sleep(90);
  finger.style.transition = `opacity .18s ease, transform .12s ease, left ${dur}ms cubic-bezier(.45,0,.25,1), top ${dur}ms cubic-bezier(.45,0,.25,1)`;
  finger.style.left = x0 - dx + 'px'; finger.style.top = y0 - dy + 'px';
  const top0 = el.scrollTop, left0 = el.scrollLeft, snap = el.style.scrollSnapType;
  el.style.scrollSnapType = 'none';
  const t0 = performance.now();
  // 바깥에서 가려진 iframe은 requestAnimationFrame이 멈출 수 있어 타이머로
  await new Promise(res => {
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / dur);
      const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      el.scrollTop = top0 + dy * e; el.scrollLeft = left0 + dx * e;
      if (p < 1) setTimeout(step, 16); else res();
    };
    step();
  });
  finger.classList.remove('down');
  await sleep(140);
  lift();
  await sleep(180);
  finger.style.transition = '';
  el.style.scrollSnapType = snap;
}
/** 가로 목록에서 기기 화면 가운데에 가장 가까운 항목 */
function nearestCenter(sel) {
  const vr = ui.vp.getBoundingClientRect(), mid = vr.left + vr.width / 2;
  const list = [...nav.top.el.querySelectorAll(sel)];
  return list.sort((a, b) => Math.abs(center(a) - mid) - Math.abs(center(b) - mid))[0];
  function center(e) { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }
}

// ── 장면 ──
// mark(n): 지금 몇 번째 화면인지 바깥 페이지에 알림 — 옆 그리드(실제 앱 캡처)에서 그 칸이 표시됨. -1은 표시 없음
const mark = n => { if (window.parent !== window) window.parent.postMessage({ clipStep: n }, location.origin); };
const PIN = '135790';   // 데모 간편 비밀번호(store.user.pin)
const SCENES = {
  /** 홈 [H-01 · H-01-2 · R-02]: 동전이 떨어지며 혜택 금액이 0부터 오름 → 빛이 훑음 → 아래로 넘겨 '놓치기 아까운 혜택' → 옆으로 넘겨 톡톡카드 열기 */
  home: {
    start: 'home', intro: true,
    async play() {
      mark(0);
      await until(() => nav.top?.state.entered, 6000);
      await sleep(1500);
      await swipe('.body', { dy: 310 });
      mark(1);
      await sleep(600);
      await swipe('.hscroll.tiles', { dx: 200, dur: 600 });
      await sleep(500);
      await tap('.hscroll.tiles .tile[data-params*=\'"card":11\']');
      lift();
      if (!await until(at('cardPerf'))) return;
      mark(2);
      await sleep(2400);
    },
  },

  /** 이거 사도 될까 [I-01 · I-01i · I-01b · I-02 · I-02-2]: 키패드로 40만 원 → 다음 → 대형마트 → 비교 → 결과 그래프 → 아래 일정 */
  buy: {
    start: 'buyCheck', still: 'buyCheckResult',
    async play() {
      mark(0);
      await sleep(800);
      for (const [i, k] of ['4', '00', '00', '0'].entries()) {
        await tap(`.keypad [data-key="${k}"]`, { hold: 90, move: 220 });
        if (!i) mark(1);
        await sleep(140);
      }
      await sleep(500);
      await tap('.cta .btn');
      lift();
      if (!await until(at('buyCheckCond'))) return;
      mark(2);
      await sleep(800);
      await tap('.bc-chips [data-v="HYPERMARKET"]');
      await sleep(450);
      await tap('[data-act="compare"]');
      lift();
      if (!await until(at('buyCheckResult'))) return;
      mark(3);
      await until(() => nav.top.state.res, 4000);
      await sleep(2800);
      await swipe('.body', { dy: 330 });
      mark(4);
      await sleep(2000);
    },
  },

  /** 실적 관리 [H-01 · R-01 · R-02b]: 탭을 열면 게이지가 차오름 → 롯데카드 실적 → '어떻게 계산했나요?' 펼침 */
  perf: {
    start: 'home', still: 'perf',
    async play() {
      mark(0);
      await sleep(900);
      await tap('.bottombar .tab[data-tab="perf"]');
      lift();
      if (!await until(at('perf'))) return;
      mark(1);
      await sleep(2100);
      await tap('.perf-row[data-card="13"]');
      lift();
      if (!await until(at('cardPerf'))) return;
      mark(2);
      await sleep(2000);
      await swipe('.body', { dy: 300 });
      await sleep(400);
      await tap('[data-act="calc"]');
      lift();
      await sleep(2600);
    },
  },

  /** 결제 [H-01 · P-06a · P-06 · P-06c · P-06d · P-07]: 홈 → 결제 버튼 → 간편 비밀번호 → 결제 코드(3초 뒤 가맹점이 읽음) → 결제 요청 확인 → 승인 → 완료 */
  pay: {
    start: 'home', still: 'payConfirm', reload: true,   // 결제가 가짜 데이터를 바꾸므로 바퀴마다 새로 불러옴
    async play() {
      mark(0);
      await sleep(900);
      await tap('.bottombar [data-pay]');
      lift();
      if (!await until(at('payPin'))) return;
      mark(1);
      await sleep(550);
      for (const d of PIN) {
        await tap(`.keypad [data-key="${d}"]`, { hold: 90, move: 200 });
        await sleep(60);
      }
      await sleep(250);
      lift();
      if (!await until(at('payCode'))) return;
      mark(2);
      if (!await until(at('payConfirm'), 9000)) return;
      mark(3);
      await sleep(1500);
      await tap('[data-act="approve"]');
      mark(4);
      await sleep(200);
      lift();
      if (!await until(at('payDone'), 6000)) return;
      mark(5);
      await sleep(3000);
    },
  },
};

export async function runClip(name, vp) {
  const sc = SCENES[name] || SCENES.pay;
  const root = document.documentElement;
  ui.noIntro = !sc.intro;   // 홈 동전 무더기 — 홈 장면에서만 떨어지게

  // 움직임 줄이기를 켠 사람에게는 한 장면만
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    boot(vp, sc.still || sc.start);
    root.classList.add('playing');
    return;
  }

  watch();
  boot(vp, sc.start);
  finger = document.createElement('div');
  finger.className = 'clip-finger';
  vp.appendChild(finger);

  for (;;) {
    root.classList.add('playing');   // 막이 걷히고 첫 화면이 보임 — 안 보이는 동안은 여기서 멈춰 있음(정지 화면처럼)
    if (!shown) {
      await whenShown();
      if (sc.intro) nav.jump(sc.start);   // 동전이 떨어지는 첫 움직임은 보일 때 다시
    }
    await sleep(350);
    try { await sc.play(); } catch (e) { console.warn('[clip]', e); }
    lift();
    root.classList.remove('playing');   // 막을 덮고
    mark(-1);
    await sleep(400);
    if (sc.reload) { location.reload(); return; }   // 가짜 데이터까지 처음 상태로
    nav.jump(sc.start);   // 처음 화면을 새로 — 스크롤 · 상태가 처음으로
  }
}
