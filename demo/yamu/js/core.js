// YAMU 웹 재현 — 화면 쌓기 · 탭 · 뒤로 가기 · 시트/다이얼로그/스낵바 · 누름 물결 · 끌어서 스크롤
// 화면 하나 = route(이름, 정의). 정의는 view(s)로 HTML을 돌려주고, data-act / data-go / data-back으로 이벤트를 받습니다.
import { TAB, TAB_WAVE, STATUS_ICONS, icon } from './icons.js';
import { NOW_LABEL } from './fmt.js';

// ── HTML 조립 ──
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s ?? ''));
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s).replace(/[&<>"']/g, c => ESC[c]);
const piece = v => v == null || v === false ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(piece).join('') : esc(v);
/** html`...` — 끼워 넣는 값은 이스케이프, html``·raw()·배열은 그대로 */
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += piece(vals[i]) + strings[i + 1];
  return new Raw(out);
}
/** 클래스 이름 고르기: cx('a', on && 'on') */
export const cx = (...a) => a.filter(Boolean).join(' ');

// ── 화면 정의 ──
export const routes = {};
/**
 * route(name, def)
 *  def.id      프로토타입 번호(H-01 등) — 옆 패널 바로 가기
 *  def.label   옆 패널에 보일 이름
 *  def.tab     탭 뿌리면 'home' | 'report' | 'perf' | 'my'
 *  def.bar     하단 막대를 보이면 true
 *  def.white   흰 바탕(surface)
 *  def.under   바로 가기로 열 때 아래 깔 화면 이름
 *  def.graph   'main'(기본, 홈 위에 쌓임) | 'out'(시작 · 가입처럼 홈 밖)
 *  def.demo    바로 가기로 열 때 쓸 params
 *  def.setup(s) · view(s) · rendered(s) · mounted(s) · resume(s, result) · leave(s) · back(s) → true면 뒤로 가기를 먹음
 *  def.parts   { 이름: s => html } — s.part(이름)으로 끼우고 s.refresh(이름)으로 그 부분만 다시 그림
 *  def.act     { 이름: (s, el, ev) => {} } — data-act="이름"
 */
export function route(name, def) { routes[name] = { graph: 'main', ...def, name }; }

// ── 기기 화면 ──
/** ui.still — 확인용(?bare) 스크린샷: 애니메이션 없이 끝난 모습으로. ui.noIntro — 반복 재생: 홈 동전 무더기를 다 쌓인 채로 */
export const ui = { vp: null, stackEl: null, bar: null, scale: 1, layers: [], still: new URLSearchParams(location.search).has('bare'), noIntro: false };
let stack = [];
let version = 0;
/** 가짜 데이터가 바뀌었다고 알림 — 돌아온 화면이 다시 그려짐 */
export const bump = () => { version++; };

class Screen {
  constructor(def, params) {
    this.def = def; this.params = params || {}; this.state = {}; this.timers = new Set();
    this.el = document.createElement('section');
    this.el.className = cx('scr', def.white && 'white', def.bar ? 'with-bar' : 'no-bar');
    this.el.dataset.screen = def.name;
    this.el._s = this;
    this.alive = true;
  }
  get name() { return this.def.name; }
  q(sel) { return this.el.querySelector(sel); }
  qa(sel) { return [...this.el.querySelectorAll(sel)]; }
  part(name, attrs = '') { return raw(`<div data-part="${name}" ${attrs}>${piece(this.def.parts[name](this))}</div>`); }
  refresh(name) {
    if (!name) return this.render();
    const el = this.q(`[data-part="${name}"]`);
    if (!el) return;
    const keep = scrolls(el);
    el.innerHTML = piece(this.def.parts[name](this));
    keep();
    this.def.refreshed?.(this, name);
  }
  set(patch, part) { Object.assign(this.state, patch); this.refresh(part); }
  render() {
    const keep = scrolls(this.el);
    this.el.innerHTML = piece(this.def.view(this));
    this.seen = version;
    keep();
    this.def.rendered?.(this);
  }
  after(ms, fn) { const t = setTimeout(() => { this.timers.delete(t); if (this.alive) fn(); }, ms); this.timers.add(t); return t; }
  every(ms, fn) { const t = setInterval(() => { if (this.alive) fn(); }, ms); this.timers.add(t); return t; }
  clear(t) { clearTimeout(t); clearInterval(t); this.timers.delete(t); }
  destroy() { this.alive = false; this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); this.timers.clear(); this.def.leave?.(this); }
}
/** 다시 그려도 스크롤 위치가 그대로 남게 */
function scrolls(root) {
  const list = [...root.querySelectorAll('.body, .hscroll, .sheet-body')].map(e => [e.scrollTop, e.scrollLeft]);
  return () => root.querySelectorAll('.body, .hscroll, .sheet-body').forEach((e, i) => { if (list[i]) { e.scrollTop = list[i][0]; e.scrollLeft = list[i][1]; } });
}

function create(name, params) {
  const def = routes[name];
  if (!def) throw new Error(`화면 없음: ${name}`);
  const s = new Screen(def, params);
  def.setup?.(s);
  s.render();
  return s;
}

/** 쌓기를 바꾸고 맨 위 화면만 서서히 나타나게(원본 ScreenSwap: 200ms 페이드) */
function apply(next, result, animate = true) {
  const prevTop = stack[stack.length - 1];
  const nextTop = next[next.length - 1];
  const gone = stack.filter(s => !next.includes(s));
  stack = next;
  gone.forEach(s => {
    s.destroy();
    if (s === prevTop && animate) { s.el.classList.add('leave'); setTimeout(() => s.el.remove(), 220); } else s.el.remove();
  });
  next.forEach(s => {
    if (!s.el.isConnected) {
      ui.stackEl.appendChild(s.el);
      if (s === nextTop) { if (animate) { s.el.classList.add('enter'); setTimeout(() => s.el.classList.remove('enter'), 220); } s.def.mounted?.(s); } else { s.el.classList.add('hidden'); s.def.mounted?.(s); }
    }
  });
  next.forEach(s => {
    if (s === nextTop) s.el.classList.remove('hidden');
    else if (!s.el.classList.contains('hidden')) {
      if (s === prevTop && animate) setTimeout(() => { if (stack[stack.length - 1] !== s) s.el.classList.add('hidden'); }, 210);
      else s.el.classList.add('hidden');
    }
  });
  closeSnack(true);   // 화면이 바뀌면 이전 스낵바는 닫음 — resume 안에서 띄운 스낵바는 남게 먼저
  if (nextTop !== prevTop && prevTop && next.includes(prevTop)) prevTop.def.cover?.(prevTop);
  if (nextTop && prevTop !== nextTop && next.includes(nextTop) && nextTop.el.isConnected && !nextTop._fresh) {
    if (nextTop.def.resume) nextTop.def.resume(nextTop, result);
    else if (nextTop.seen !== version) nextTop.render();
  }
  next.forEach(s => { s._fresh = false; });
  syncChrome();
  onChange.forEach(f => f(nextTop));
}
const onChange = new Set();
export const onNavigate = f => onChange.add(f);

const isRoot = s => !!s.def.tab;
export const nav = {
  get stack() { return stack; },
  get top() { return stack[stack.length - 1]; },
  /** 새 화면 쌓기. opts.replace면 맨 위를 바꿔 끼움 */
  go(name, params, opts = {}) {
    const s = create(name, params); s._fresh = true;
    let next = [...stack];
    if (opts.replace) next.pop();
    if (opts.popTo) { const i = findLast(next, opts.popTo); if (i >= 0) next = next.slice(0, i + 1); }
    next.push(s);
    apply(next);
    return s;
  },
  /** 맨 위를 닫고 아래 화면에 result를 넘김 */
  pop(result) { if (stack.length > 1) apply(stack.slice(0, -1), result); },
  /** name 화면까지 닫기(없으면 그대로) */
  popTo(name, result) { const i = findLast(stack, name); if (i >= 0 && i < stack.length - 1) apply(stack.slice(0, i + 1), result); },
  /** 쌓기를 통째로 바꾸기 — 시작 화면 · 가입 완료 등 */
  reset(name, params) { const s = create(name, params); s._fresh = true; apply([s]); return s; },
  /** 하단 막대 탭 고르기 */
  tab(tab) {
    const cur = selectedTab();
    if (tab === cur) {
      const i = stack.findIndex(s => s.def.tab === tab);
      if (i === stack.length - 1) { stack[i].qa('.body').forEach(b => b.scrollTo({ top: 0, behavior: 'smooth' })); return; }
      if (i >= 0) { apply(stack.slice(0, i + 1)); return; }
    }
    const homeIdx = stack.findIndex(s => s.def.tab === 'home');
    const base = homeIdx >= 0 ? stack.slice(0, homeIdx + 1) : [create('home')];
    if (tab === 'home') { apply(base); return; }
    const s = create(routes[tab] ? tab : tab, {}); s._fresh = true;
    apply([...base, s]);
  },
  /** 바로 가기 — def.under 사슬을 따라 아래 화면부터 쌓기 */
  jump(name, params) {
    const chain = [];
    for (let n = name; n; n = routes[n]?.under) chain.unshift(n);
    if (routes[name].graph === 'main' && chain[0] !== 'home') chain.unshift('home');
    const list = chain.map((n, i) => { const s = create(n, i === chain.length - 1 ? (params || routes[n].demo) : routes[n].demo); s._fresh = true; return s; });
    closeAllLayers();
    apply(list);
  },
};
const findLast = (arr, name) => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i].def.name === name) return i; return -1; };

/** 시스템 뒤로 가기(Esc · 앱 바 화살표) */
export function back() {
  const top = ui.layers[ui.layers.length - 1];
  if (top) { if (top.opts.dismissible !== false) top.close(); return; }
  const s = nav.top;
  if (s?.def.back?.(s)) return;
  if (stack.length > 1) nav.pop();
  else snack('뒤로 가기를 한 번 더 누르면 앱이 닫혀요');
}

// ── 하단 막대 ──
const TABS = [
  { tab: 'home', label: '홈', icon: 'home' },
  { tab: 'report', label: '소비분석', icon: 'report' },
  null,
  { tab: 'perf', label: '실적관리', icon: 'perf' },
  { tab: 'my', label: '마이', icon: 'my' },
];
export function selectedTab() {
  for (const s of stack) if (s.def.tab && s.def.tab !== 'home') return s.def.tab;
  return 'home';
}
function buildBar() {
  const r = 33, cy = 2, cx0 = 206, dx = Math.sqrt(r * r - cy * cy);
  const bg = `<svg class="bg" viewBox="0 0 412 87" aria-hidden="true">
    <path d="M0 0H${cx0 - dx}A${r} ${r} 0 1 0 ${cx0 + dx} 0H412V87H0Z" fill="var(--surface)"/>
    <path d="M0 .5H${cx0 - dx + .1}A${r - .5} ${r - .5} 0 1 0 ${cx0 + dx - .1} .5H412" fill="none" stroke="var(--outline-variant)" stroke-width="1"/></svg>`;
  const slots = TABS.map(t => t
    ? `<button class="tab" data-tab="${t.tab}" role="tab" aria-label="${t.label}"><span class="ico"></span><span class="lbl">${t.label}</span></button>`
    : `<button class="tab center" data-pay aria-label="결제"><span class="disc">${TAB.pay}</span><span class="lbl">결제</span></button>`).join('');
  ui.bar.innerHTML = bg + `<div class="slots" role="tablist">${slots}</div>`;
}
let shownTab = null;
function syncChrome() {
  const top = nav.top;
  const showBar = !!top?.def.bar;
  ui.vp.classList.toggle('show-bar', showBar);
  const sel = selectedTab();
  ui.bar.querySelectorAll('.tab[data-tab]').forEach(b => {
    const t = TABS.find(x => x && x.tab === b.dataset.tab);
    const on = t.tab === sel;
    const was = b.classList.contains('on');
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
    b.querySelector('.ico').innerHTML = TAB[on ? t.icon + 'On' : t.icon] || TAB[t.icon];
    const wave = b.querySelector('.wave');
    if (on && (!was || !wave)) { wave?.remove(); if (showBar) b.insertAdjacentHTML('beforeend', TAB_WAVE); }
    if (!on) wave?.remove();
  });
  shownTab = sel;
  ui.status.classList.toggle('on-dark', !!top?.def.statusOnDark);
}

// ── 시트 · 다이얼로그 ──
/**
 * sheet({ title, body, acts, dismissible, cls, onClose }) → { el, close, update(body) }
 * body는 html 또는 (h) => html. acts는 { 이름: (el, ev, h) => {} }
 */
export function sheet(opts) {
  const layer = document.createElement('div');
  layer.className = 'layer';
  const h = { opts, el: layer, closed: false };
  const body = () => piece(typeof opts.body === 'function' ? opts.body(h) : opts.body);
  layer.innerHTML = `<div class="scrim"></div><div class="sheet ${opts.cls || ''}" role="dialog" aria-modal="true">${opts.handle === false ? '<div style="height:16px"></div>' : '<div class="handle"></div>'}<div class="sheet-body">${opts.title ? `<div class="sheet-title">${esc(opts.title)}</div>` : ''}${body()}</div></div>`;
  h.update = () => { const b = layer.querySelector('.sheet-body'); const top = b.scrollTop; b.innerHTML = (opts.title ? `<div class="sheet-title">${esc(opts.title)}</div>` : '') + body(); b.scrollTop = top; };
  h.close = (val) => {
    if (h.closed) return; h.closed = true;
    layer.classList.add('closing');
    ui.layers = ui.layers.filter(x => x !== h);
    setTimeout(() => layer.remove(), 230);
    opts.onClose?.(val);
  };
  h.acts = opts.acts || {};
  layer._h = h;
  layer.querySelector('.scrim').addEventListener('click', () => { if (opts.dismissible !== false) h.close(); });
  ui.vp.appendChild(layer);
  ui.layers.push(h);
  enableSheetDrag(h);
  return h;
}
/** dialog({ title, text, ok, cancel }) → Promise<boolean> */
export function dialog({ title, text, ok = '확인', cancel = '닫기', danger = false }) {
  return new Promise(res => {
    const layer = document.createElement('div');
    layer.className = 'layer dlg';
    layer.innerHTML = `<div class="scrim"></div><div class="dialog" role="alertdialog" aria-modal="true">
      ${title ? `<div class="d-title">${esc(title)}</div>` : ''}${text ? `<div class="d-text">${piece(text)}</div>` : ''}
      <div class="d-actions">${cancel ? `<button data-d="0">${esc(cancel)}</button>` : ''}<button class="ok" data-d="1" ${danger ? 'style="color:var(--error)"' : ''}>${esc(ok)}</button></div></div>`;
    const h = { opts: {}, el: layer };
    h.close = (v = false) => {
      if (h.done) return; h.done = true;
      layer.classList.add('closing'); ui.layers = ui.layers.filter(x => x !== h);
      setTimeout(() => layer.remove(), 180); res(v);
    };
    layer.querySelector('.scrim').addEventListener('click', () => h.close(false));
    layer.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => h.close(b.dataset.d === '1')));
    ui.vp.appendChild(layer); ui.layers.push(h);
  });
}
function closeAllLayers() { [...ui.layers].forEach(h => h.close()); }

/** 시트를 손잡이 · 머리에서 아래로 끌면 닫힘 */
function enableSheetDrag(h) {
  const sh = h.el.querySelector('.sheet');
  let y0 = null, dy = 0;
  sh.addEventListener('pointerdown', e => {
    const b = sh.querySelector('.sheet-body');
    if (h.opts.dismissible === false) return;
    if (!e.target.closest('.handle') && (b.scrollTop > 0 || e.target.closest('button, input, .keypad, [data-act]'))) return;
    y0 = e.clientY; dy = 0; sh.setPointerCapture(e.pointerId); sh.style.transition = 'none';
  });
  sh.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, (e.clientY - y0) / ui.scale); sh.style.transform = dy ? `translateY(${dy}px)` : ''; });
  const end = () => {
    if (y0 == null) return; y0 = null;
    sh.style.transition = 'transform .2s cubic-bezier(.2,0,0,1)';
    if (dy > 90) { sh.style.transform = 'translateY(100%)'; h.close(); } else sh.style.transform = '';
    if (dy > 6) suppressClick();
  };
  sh.addEventListener('pointerup', end); sh.addEventListener('pointercancel', end);
}

// ── 스낵바 · 헤즈업 ──
let snackEl = null, snackTimer = 0;
export function snack(msg, { action, onAction, duration = 3000, bottom } = {}) {
  closeSnack(true);
  const top = nav.top;
  const b = bottom ?? top?.def.snackBottom ?? (top?.def.bar ? (top.def.tab ? 112 : 112 + 76) : 23 + 80);
  snackEl = document.createElement('div');
  snackEl.className = 'snackbar';
  snackEl.style.bottom = b + 'px';
  snackEl.setAttribute('role', 'status');
  snackEl.innerHTML = `<span class="msg">${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
  if (action) snackEl.querySelector('button').addEventListener('click', () => { closeSnack(); onAction?.(); });
  ui.vp.appendChild(snackEl);
  snackTimer = setTimeout(() => closeSnack(), duration);
}
function closeSnack(now) {
  clearTimeout(snackTimer);
  if (!snackEl) return;
  const el = snackEl; snackEl = null;
  if (now) el.remove(); else { el.classList.add('out'); setTimeout(() => el.remove(), 200); }
}
export function headsup({ title, text, onClick, duration = 4200 }) {
  const el = document.createElement('div');
  el.className = 'headsup';
  el.innerHTML = `<div class="app"><i>Y</i>YAMU · 지금</div><div class="h-title">${esc(title)}</div>${text ? `<div class="h-text">${esc(text)}</div>` : ''}`;
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  el.addEventListener('click', () => { close(); onClick?.(); });
  ui.vp.appendChild(el);
  setTimeout(close, duration);
}

// The previous demo entry point may still be cached in an open tab.
export function setTheme() {
  ui.vp.dataset.theme = 'light';
  stack.forEach(s => s.def.theme?.(s));
}

// ── 이벤트 ──
let blockClickUntil = 0;
const suppressClick = () => { blockClickUntil = performance.now() + 60; };
function owner(el) {
  const layer = el.closest('.layer');
  if (layer?._h) return { kind: 'layer', h: layer._h };
  const scr = el.closest('.scr');
  return scr?._s ? { kind: 'screen', s: scr._s } : null;
}
const parseParams = el => {
  if (el.dataset.params) { try { return JSON.parse(el.dataset.params); } catch { return {}; } }
  const p = {};
  for (const [k, v] of Object.entries(el.dataset)) if (k.startsWith('p') && k.length > 1 && k[1] === k[1].toUpperCase()) p[k[1].toLowerCase() + k.slice(2)] = isNaN(v) || v === '' ? v : Number(v);
  return p;
};
function onClick(e) {
  if (performance.now() < blockClickUntil) { e.preventDefault(); e.stopPropagation(); return; }
  const t = e.target;
  const tabBtn = t.closest('.tab[data-tab]');
  if (tabBtn) { nav.tab(tabBtn.dataset.tab); return; }
  if (t.closest('[data-pay]')) { nav.go('payCode'); return; }
  const a = t.closest('[data-act], [data-go], [data-back]');
  if (!a || a.disabled || a.classList.contains('disabled') || a.getAttribute('aria-disabled') === 'true') return;
  if (a.hasAttribute('data-back')) { back(); return; }
  if (a.dataset.go) {
    const close = a.closest('.layer')?._h;
    if (close && !a.dataset.keep) close.close();
    nav.go(a.dataset.go, parseParams(a), { replace: a.hasAttribute('data-replace') });
    return;
  }
  const o = owner(a);
  if (!o) return;
  const name = a.dataset.act;
  if (o.kind === 'layer') {
    const fn = o.h.acts?.[name];
    if (fn) fn(a, e, o.h);
    else { const s = nav.top; s?.def.act?.[name]?.(s, a, e, o.h); }
  } else o.s.def.act?.[name]?.(o.s, a, e);
}

// 누름 물결 — 원본 Material 리플처럼 누른 자리에서 퍼짐
const RIPPLE = '.btn, .btn-text, .btn-compact, .list-row.tap, .kv.tap, [data-go], [data-act], [data-back], .tab[data-tab], .icon-btn, .chip, .tap, .dialog button, .snackbar button';
function ripple(e) {
  const el = e.target.closest(RIPPLE);
  if (!el || el.matches('.key, .tab.center, .no-ripple, :disabled, .disabled') || el.closest('.no-ripple')) return;
  const cs = getComputedStyle(el);
  if (cs.position === 'static') el.style.position = 'relative';
  if (cs.overflow === 'visible' && !el.matches('.tab')) el.style.overflow = 'hidden';
  const r = el.getBoundingClientRect(), k = ui.scale;
  const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k, w = r.width / k, h = r.height / k;
  const rad = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  const span = document.createElement('span');
  span.className = 'rpl';
  Object.assign(span.style, { left: x - rad + 'px', top: y - rad + 'px', width: rad * 2 + 'px', height: rad * 2 + 'px' });
  if (el.matches('.icon-btn')) Object.assign(span.style, { left: '4px', top: '4px', width: '40px', height: '40px' });
  el.appendChild(span);
  const up = () => { span.classList.add('up'); setTimeout(() => span.remove(), 500); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
// 키패드 눌림
function keyDown(e) {
  const k = e.target.closest('.key');
  if (!k || k.classList.contains('blank')) return;
  k.classList.add('pressed');
  const up = () => { setTimeout(() => k.classList.remove('pressed'), 90); window.removeEventListener('pointerup', up); };
  window.addEventListener('pointerup', up);
}

// 마우스로 끌어서 스크롤(관성 포함) — 휴대폰처럼. 터치는 브라우저 기본 스크롤
const SCROLLERS = '.body, .hscroll, .sheet-body, .vscroll';
function dragScroll(e) {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  if (e.target.closest('input, textarea, .no-drag, .keypad')) return;
  const sc = e.target.closest(SCROLLERS);
  if (!sc) return;
  const horiz = sc.matches('.hscroll');
  let outer = horiz ? sc.parentElement?.closest('.body, .sheet-body') : null;
  const x0 = e.clientX, y0 = e.clientY, st = sc.scrollTop, sl = sc.scrollLeft, ost = outer?.scrollTop;
  let moved = false, axis = null, last = [{ t: performance.now(), x: e.clientX, y: e.clientY }];
  const k = ui.scale;
  const move = ev => {
    const dx = (ev.clientX - x0) / k, dy = (ev.clientY - y0) / k;
    if (!moved && Math.hypot(dx, dy) > 6) { moved = true; axis = horiz && Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; sc.style.scrollBehavior = 'auto'; sc.style.scrollSnapType = 'none'; }
    if (!moved) return;
    if (axis === 'x') sc.scrollLeft = sl - dx;
    else if (horiz && outer) outer.scrollTop = ost - dy;
    else sc.scrollTop = st - dy;
    last.push({ t: performance.now(), x: ev.clientX, y: ev.clientY }); if (last.length > 5) last.shift();
  };
  const up = () => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    if (!moved) return;
    suppressClick();
    const a = last[0], b = last[last.length - 1], dt = Math.max(16, b.t - a.t);
    let v = (axis === 'x' ? (b.x - a.x) : (b.y - a.y)) / k / dt * 16;
    const target = axis === 'x' ? sc : (horiz && outer) ? outer : sc;
    const prop = axis === 'x' ? 'scrollLeft' : 'scrollTop';
    const step = () => { if (Math.abs(v) < .4) { sc.style.scrollSnapType = ''; return; } target[prop] -= v; v *= .94; requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
}

function onKey(e) {
  if (e.target.matches?.('input, textarea') && e.key !== 'Escape') return;
  if (e.key === 'Enter' && e.target.closest?.('button, a[href]') && !ui.vp.contains(e.target)) return;
  if (e.key === 'Escape' || e.key === 'BrowserBack') { e.preventDefault(); back(); return; }
  const root = ui.layers.length ? ui.layers[ui.layers.length - 1].el : nav.top?.el;
  if (!root) return;
  let key = null;
  if (/^[0-9]$/.test(e.key)) key = e.key;
  else if (e.key === 'Backspace') key = 'del';
  else if (e.key === 'Enter') { const b = root.querySelector('.cta .btn:not(:disabled), .btn.primary-action:not(:disabled)'); if (b) { e.preventDefault(); b.click(); } return; }
  if (!key) return;
  const k = root.querySelector(`.keypad [data-key="${key}"]`);
  if (k) { e.preventDefault(); k.classList.add('pressed'); setTimeout(() => k.classList.remove('pressed'), 110); k.click(); }
}

/** 기기 화면 만들기 */
export function boot(vp, startName, startParams) {
  ui.vp = vp;
  if (ui.still) vp.classList.add('still');
  vp.innerHTML = `<div class="stack"></div><div class="bottombar"></div><div class="statusbar"><span>${NOW_LABEL}</span><span class="icons">${STATUS_ICONS}</span></div><div class="gesture"></div>`;
  ui.stackEl = vp.querySelector('.stack');
  ui.bar = vp.querySelector('.bottombar');
  ui.status = vp.querySelector('.statusbar');
  buildBar();
  vp.addEventListener('click', onClick);
  vp.addEventListener('pointerdown', e => { ripple(e); keyDown(e); dragScroll(e); });
  window.addEventListener('keydown', onKey);
  if (startName) nav.jump(startName, startParams);
}
export { icon };
