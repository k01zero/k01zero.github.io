// 잔고예보(F-01) · 가계부(F-02) · 가계부 항목 추가/수정 · 생활비 예측 — 원본 feature/forecast(ForecastScreen · ForecastChart · ForecastDateStrip · CashflowCreate · LivingCost)
// 그래프 · 날짜 띠 · 굴러가는 금액 · 날짜 고르기는 이거 사도 될까?(buycheck.js)도 같이 씁니다.
import { route, html, raw, cx, nav, bump, snack, sheet, dialog, ui } from '../core.js';
import { appbar, btn, cta, tag, row, field, seg, chip, check, kv, icon, cardImg } from '../ui.js';
import * as store from '../store.js';
import { won, TODAY, addDays, sameDay, daysBetween, dow, md, mdDow, mKo, mKoDow, koMoney, lastDay } from '../fmt.js';
import * as F from '../data/forecast.js';

const G = '잔고예보·이거사도될까';
const LINE_WITHOUT = 'AI 생활비 제외', LINE_WITH = 'AI 생활비 반영';
const ICO = (n, s, c) => raw(icon(n, s, c));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const signedWon = n => `${n > 0 ? '+' : ''}${won(n)}원`;

// ── 날짜 표기 ──
/** '11월 29일 (일, 오늘)' · '12월 14일 (월)' */
export const dayKo = d => (sameDay(d, TODAY) ? `${d.getMonth() + 1}월 ${d.getDate()}일 (${dow(d)}, 오늘)` : mKoDow(d));
/** '12월 14일 ~ 23일' · '11월 30일 ~ 12월 3일' */
const rangeKo = (a, b) => (sameDay(a, b) ? mKo(a) : a.getMonth() === b.getMonth() ? `${mKo(a)} ~ ${b.getDate()}일` : `${mKo(a)} ~ ${mKo(b)}`);

/** 날짜 띠 · 달력 금액 — '−1.5만' · '+280만' · '−4.8천' */
export function pillAmount(v) {
  if (!v) return '';
  const sg = v < 0 ? '−' : '+', a = Math.abs(v);
  const trim = x => x.replace(/\.?0+$/, '');
  if (a < 10_000) return `${sg}${trim((Math.floor(a / 100) / 10).toFixed(1))}천`;
  return `${sg}${trim((Math.floor(a / 100) / 100).toFixed(2))}만`;
}

// ── 굴러가는 금액(RollingAmountText) — 자리마다 0~9 띠를 위아래로 ──
export function rollHtml(n, cls = '') {
  return raw(`<span class="fc-roll t-amount-l ${n < 0 ? 'ce' : 'cp'} ${cls}" data-shape="${won(n).replace(/\d/g, '0')}">${rollInner(n, false)}</span>`);
}
function rollInner(n, fromZero) {
  const chars = [...won(n)];
  let place = chars.filter(c => /\d/.test(c)).length;
  return chars.map(ch => {
    if (!/\d/.test(ch)) return `<span class="fc-dc">${ch}</span>`;
    place--;
    const v = fromZero ? 0 : +ch;
    return `<span class="fc-dg"><span class="fc-ds" data-d="${ch}" style="transform:translateY(${-v * 10}%);transition-duration:${240 + place * 22}ms">0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</span></span>`;
  }).join('') + '<span class="u">원</span>';
}
/** 금액을 굴려 바꾸기 — 자릿수 모양이 같으면 띠만 움직이고, 다르면 새로 만들어 0부터 굴림 */
export function rollTo(el, n) {
  if (!el) return;
  const shape = won(n).replace(/\d/g, '0');
  el.classList.toggle('ce', n < 0); el.classList.toggle('cp', n >= 0);
  if (el.dataset.shape !== shape) {
    el.dataset.shape = shape;
    el.innerHTML = rollInner(n, !ui.still);
    if (ui.still) return;
    void el.offsetWidth;
  }
  const ds = [...won(n)].filter(c => /\d/.test(c));
  el.querySelectorAll('.fc-ds').forEach((s, i) => { s.style.transform = `translateY(${-ds[i] * 10}%)`; });
}

// ── 선 견본 · 범례 · 축 ──
/** 금액 밑 선 모양 견본 18×4(파란 실선 · 점선) */
export const lineGlyph = dashed => raw(`<svg class="fc-glyph" width="18" height="4" viewBox="0 0 18 4"><line x1="0" y1="2" x2="18" y2="2" style="stroke:var(--primary);stroke-width:2.6${dashed ? ';stroke-dasharray:4 3' : ''}"/></svg>`);
/** 범례 — items [{ label, color('primary'|'text3'|'warning'|'error'), dashed, width }] */
export const legend = items => html`<div class="fc-legend">${items.map(it => html`<span class="fc-lg">${raw(`<svg width="18" height="6" viewBox="0 0 18 6"><line x1="0" y1="3" x2="18" y2="3" style="stroke:var(--${it.color || 'primary'});stroke-width:${(it.width || 2.4) + 0.4}${it.dashed ? ';stroke-dasharray:5 3' : ''}"/></svg>`)}<span class="t-body-s c2">${it.label}</span></span>`)}</div>`;
/** 그래프 아래 날짜 줄 — 왼쪽 '오늘', 오른쪽 조각 */
export const axisRow = (right) => html`<div class="fc-axis"><span class="t-label-s c1">오늘</span>${right}</div>`;

// ── 그래프(ForecastChart) ──
const CH = 184, TOP = 44, BOT = CH - 10, PAD = 8;
let chartSeq = 0;
/** 세로 범위 — 원본 chartRange(위 8% · 아래 12% 여유, 최소 폭 5만 원, 안전 잔액이 가까우면 보이게) */
export function chartRange(values, threshold) {
  if (!values.length) return { bottom: 0, top: 1 };
  const lo = Math.min(...values), hi = Math.max(...values);
  const span = Math.max(hi - lo, Math.abs(hi) * 0.1, 50_000);
  const extra = (span - (hi - lo)) / 2;
  let bottom = lo - extra - span * 0.12;
  const top = hi + extra + span * 0.08;
  if (threshold != null && threshold < bottom && bottom - threshold < span * 0.35) bottom = threshold - span * 0.06;
  if (lo >= 0) bottom = Math.max(bottom, 0);
  return { bottom, top };
}
/** 하루에 크게 빠지는 날 — 20만 원 이상 또는 전날의 30% 이상 */
export function sharpDrops(vals) {
  const out = [];
  for (let i = 1; i < vals.length; i++) {
    const drop = vals[i - 1] - vals[i];
    if (drop > 0 && (drop >= 200_000 || (vals[i - 1] > 0 && drop >= vals[i - 1] * 0.3))) out.push(i);
  }
  return out;
}
let measureCtx = null;
const textW = (t, font = '600 11px Pretendard, sans-serif') => { measureCtx ||= document.createElement('canvas').getContext('2d'); measureCtx.font = font; return measureCtx.measureText(t).width; };
const coin = (x, y, r, neg, cls = '') => `<g class="${cls}"><circle cx="${x}" cy="${y}" r="${r}" style="fill:var(${neg ? '--error-container' : '--coin-face'});stroke:var(${neg ? '--error' : '--coin-side'});stroke-width:1.4"/><circle cx="${x}" cy="${y}" r="${(r * 0.55).toFixed(2)}" style="fill:none;stroke:var(${neg ? '--error' : '--coin-line'});stroke-width:1"/></g>`;

/**
 * 그래프 붙이기 — host(.fc-chart)에 SVG · 말풍선을 그리고 끌기 · 누르기를 받는다.
 * m: { lines:[{ values, dashed, zoned, color, width }](마지막이 손잡이가 타는 선), threshold, coins:[{ i, r, label }],
 *      drops, incomeArrow, purchase, day, touched, intro, bubble(i) → { label, value }, onPick(i, phase) }
 * 돌려주는 것: { set(i), touch(), redraw() }
 */
export function mountChart(host, m) {
  if (!host) return null;
  const W = host.clientWidth || 340;
  const n = m.lines[0].values.length;
  const R = W - (m.incomeArrow ? PAD + (W - 16) / n : PAD), payX = W - PAD;
  const rg = chartRange(m.lines.flatMap(l => l.values), m.threshold);
  const Y = v => TOP + (rg.top - v) / (rg.top - rg.bottom) * (BOT - TOP);
  const X = i => (n < 2 ? (PAD + R) / 2 : PAD + (R - PAD) * i / (n - 1));
  const shows = v => v != null && v > rg.bottom && v < rg.top;
  const ride = m.lines[m.lines.length - 1], other = m.lines.length > 1 ? m.lines[0] : null;
  const end = m.incomeArrow ? payX : R;
  const id = `fcc${++chartSeq}`;
  const t = m.threshold;
  const yZ = Y(0), yS = t != null ? Y(t) : yZ;
  const f1 = v => (+v).toFixed(1);
  const pts = l => l.values.map((v, i) => [X(i), Y(v)]).concat(m.incomeArrow ? [[payX, Y(l.values[n - 1])]] : []);
  const path = p => p.map((q, k) => `${k ? 'L' : 'M'}${f1(q[0])} ${f1(q[1])}`).join('');
  const big = 4000;
  // 구간 자르기 — 위(여유) · 안전 잔액 아래 · 0원 아래
  const clips = `<clipPath id="${id}ok"><rect x="-10" y="${-big}" width="${W + 20}" height="${Math.max(0, yS + big)}"/></clipPath>
    <clipPath id="${id}sf"><rect x="-10" y="${f1(yS)}" width="${W + 20}" height="${Math.max(0, yZ - yS)}"/></clipPath>
    <clipPath id="${id}zr"><rect x="-10" y="${f1(yZ)}" width="${W + 20}" height="${big}"/></clipPath>
    <clipPath id="${id}rv"><rect class="fc-rv" x="-10" y="-60" width="${W + 20}" height="${CH + 120}"/></clipPath>`;
  const grad = (gid, color, a0, a1, y0, y1) => `<linearGradient id="${id}${gid}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f1(y0)}" y2="${f1(Math.max(y1, y0 + 1))}"><stop offset="0" style="stop-color:var(--${color});stop-opacity:${a0}"/><stop offset="1" style="stop-color:var(--${color});stop-opacity:${a1}"/></linearGradient>`;
  const grads = grad('gok', 'primary', 0.30, 0.03, TOP, Math.min(CH, yS)) + grad('gsf', 'warning', 0.28, 0.05, yS, Math.min(CH, yZ)) + grad('gzr', 'error', 0.10, 0.40, yZ, CH);
  // 띠 — 안전 잔액 아래 주황, 0원 아래 빨강
  let bands = '';
  if (t != null && yS < CH) {
    const a = Math.max(yS, TOP - 8), b = rg.bottom < 0 ? Math.min(yZ, CH) : CH;
    if (b > a) bands += `<rect x="0" y="${f1(a)}" width="${W}" height="${f1(b - a)}" style="fill:var(--warning-container);fill-opacity:.7"/>`;
  }
  if (rg.bottom < 0 && yZ < CH) { const a = Math.max(yZ, TOP - 8); bands += `<rect x="0" y="${f1(a)}" width="${W}" height="${f1(CH - a)}" style="fill:var(--error-container);fill-opacity:.7"/>`; }
  // 면 — 타는 선 아래
  const rp = pts(ride);
  const areaD = `${path(rp)}L${f1(rp[rp.length - 1][0])} ${BOT}L${f1(rp[0][0])} ${BOT}Z`;
  const area = ride.zoned === false ? `<path d="${areaD}" fill="url(#${id}gok)"/>`
    : `<path d="${areaD}" fill="url(#${id}gok)" clip-path="url(#${id}ok)"/><path d="${areaD}" fill="url(#${id}gsf)" clip-path="url(#${id}sf)"/><path d="${areaD}" fill="url(#${id}gzr)" clip-path="url(#${id}zr)"/>`;
  // 선
  const stroke = (l, color) => `fill:none;stroke:var(--${color});stroke-width:${l.width || (l.dashed ? 2.2 : 2.6)};stroke-linecap:round;stroke-linejoin:round${l.dashed ? ';stroke-dasharray:5 4' : ''}`;
  const lines = m.lines.map(l => {
    const d = path(pts(l));
    if (!l.zoned) return `<path d="${d}" style="${stroke(l, l.color || 'text3')}"/>`;
    return `<path d="${d}" style="${stroke(l, 'primary')}" clip-path="url(#${id}ok)"/><path d="${d}" style="${stroke(l, 'warning')}" clip-path="url(#${id}sf)"/><path d="${d}" style="${stroke(l, 'error')}" clip-path="url(#${id}zr)"/>`;
  }).join('');
  // 안전 잔액 · 0원 기준선과 이름표
  const yAt = (p, x) => { for (let k = 1; k < p.length; k++) if (x <= p[k][0]) { const [x0, y0] = p[k - 1], [x1, y1] = p[k]; return x1 === x0 ? y1 : y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return p[p.length - 1][1]; };
  const allPts = m.lines.map(pts);
  const hits = (x0, y0, w, h) => allPts.some(p => { for (let x = x0 - 2; x <= x0 + w + 2; x += 2) { const y = yAt(p, x); if (y >= y0 - 3 && y <= y0 + h + 3) return true; } return false; });
  let refs = '';
  if (t != null && shows(t)) {
    refs += `<line x1="0" y1="${f1(yS)}" x2="${f1(end)}" y2="${f1(yS)}" style="stroke:var(--warning);stroke-opacity:.8;stroke-width:1;stroke-dasharray:3 3"/>`;
    const label = `안전 잔액 ${koMoney(t)}`, lw = textW(label), lh = 14;
    const spots = [[2, yS - 3 - lh, 'start'], [end - 2 - lw, yS - 3 - lh, 'end'], [2, yS + 3, 'start'], [end - 2 - lw, yS + 3, 'end']];
    const spot = spots.find(([x, y]) => y >= 0 && y + lh <= CH && !hits(x, y, lw, lh));
    const [lx, ly] = spot || spots[0];
    if (!spot) refs += `<rect x="${f1(lx - 2)}" y="${f1(ly)}" width="${f1(lw + 4)}" height="${lh}" rx="3" style="fill:var(--surface);fill-opacity:.9"/>`;
    refs += `<text x="${f1(lx)}" y="${f1(ly + 11)}" class="fc-ct" style="fill:var(--on-warning-container)">${label}</text>`;
  }
  if (shows(0)) {
    refs += `<line x1="0" y1="${f1(yZ)}" x2="${f1(end)}" y2="${f1(yZ)}" style="stroke:var(--error);stroke-opacity:.55;stroke-width:1"/>`;
    refs += `<text x="${f1(end - 2)}" y="${f1(yZ + 13)}" text-anchor="end" class="fc-ct" style="fill:var(--on-error-container)">0원</text>`;
  }
  // 월급 화살표
  const arrow = m.incomeArrow ? `<line x1="${f1(payX)}" y1="${BOT}" x2="${f1(payX)}" y2="${TOP + 7}" style="stroke:var(--primary);stroke-width:2"/><polygon points="${f1(payX - 5)},${TOP + 9} ${f1(payX)},${TOP} ${f1(payX + 5)},${TOP + 9}" style="fill:var(--primary)"/>` : '';
  // 구매 표시(가상 구매)
  let purchase = '';
  if (m.purchase != null) {
    const px = X(m.purchase), low = Y(ride.values[m.purchase]) < (TOP + BOT) / 2;
    purchase = `<line x1="${f1(px)}" y1="${TOP - 6}" x2="${f1(px)}" y2="${BOT + 4}" style="stroke:var(--text2);stroke-opacity:.7;stroke-width:1.3;stroke-dasharray:2 3"/><text x="${f1(Math.min(px + 5, W - 24))}" y="${low ? BOT - 2 : TOP + 8}" class="fc-ct" style="fill:var(--text2);font-weight:700">구매</text>`;
  }
  // 동전 · 급감 표시
  const anim = m.intro && !ui.still;
  const coins = (m.coins || []).map(c => {
    const x = X(c.i), y = Y(ride.values[c.i]), neg = ride.values[c.i] < 0;
    const lab = c.label ? `<text x="${f1(x + (c.r || 5) + 3)}" y="${f1(y + 4)}" class="fc-ct" style="fill:var(--on-warning-container);font-weight:700">${c.label}</text>` : '';
    return `<g class="${anim ? 'fc-coin' : ''}" style="animation-delay:${Math.round(820 * 0.75 * x / W)}ms">${coin(f1(x), f1(y), c.r || 5, neg)}${lab}</g>`;
  }).join('');
  const drops = (m.drops ? sharpDrops(ride.values) : []).map(i => { const x = X(i), y = Y(ride.values[i]) + 8; return `<polygon points="${f1(x - 4.5)},${f1(y)} ${f1(x + 4.5)},${f1(y)} ${f1(x)},${f1(y + 6.5)}" style="fill:var(--error)"/>`; }).join('');
  // 손잡이
  const otherDot = other ? (other.dashed ? `<circle class="fc-ho" r="3.6" style="fill:var(--surface);stroke:var(--${other.color || 'text3'});stroke-width:1.6"/>` : `<circle class="fc-ho2" r="5" style="fill:var(--surface)"/><circle class="fc-ho" r="3.6" style="fill:var(--primary)"/>`) : '';
  const handle = `<g class="fc-h"><g class="fc-h-in"><line y1="${TOP - 6}" y2="${BOT + 4}" x1="0" x2="0" style="stroke:var(--text2);stroke-opacity:.35;stroke-width:1"/>${otherDot}<circle class="fc-halo" r="15" cx="0"/>${coin(0, 0, 9.5, false, 'fc-hc')}</g></g>`;
  host.innerHTML = `<svg class="fc-svg" width="${W}" height="${CH}" viewBox="0 0 ${W} ${CH}" aria-hidden="true"><defs>${clips}${grads}</defs>${bands}<g clip-path="url(#${id}rv)">${area}${refs}${lines}</g>${arrow}${purchase}<g clip-path="url(#${id}rv)">${drops}</g>${coins}${handle}</svg>
    <div class="fc-bub"><div class="fc-bub-in"><span class="l"></span><b class="v"></b></div></div>`;
  const hg = host.querySelector('.fc-h'), bub = host.querySelector('.fc-bub');
  let touched = !!m.touched, cur = m.day ?? 0;
  const set = i => {
    cur = clamp(i, 0, n - 1);
    const x = X(cur), v = ride.values[cur], y = Y(v), neg = v < 0;
    hg.setAttribute('transform', `translate(${f1(x)},0)`);
    hg.classList.toggle('neg', neg);
    hg.querySelectorAll('.fc-halo').forEach(c => c.setAttribute('cy', f1(y)));
    hg.querySelectorAll('.fc-hc circle').forEach(c => c.setAttribute('cy', f1(y)));
    hg.querySelector('.fc-hc circle').style.fill = `var(${neg ? '--error-container' : '--coin-face'})`;
    hg.querySelector('.fc-hc circle').style.stroke = `var(${neg ? '--error' : '--coin-side'})`;
    if (other) hg.querySelectorAll('.fc-ho, .fc-ho2').forEach(c => c.setAttribute('cy', f1(Y(other.values[cur]))));
    const b = m.bubble(cur);
    bub.querySelector('.l').textContent = touched ? b.label : '‹ 밀어서 날짜 보기 ›';
    bub.querySelector('.v').textContent = `${won(b.value)}원`;
    bub.classList.toggle('neg', b.value < 0);
    const bw = bub.offsetWidth || 110;
    bub.style.left = `${f1(clamp(x - bw / 2, 0, W - bw))}px`;
  };
  set(cur);
  // 끌기 · 누르기
  const idxAt = ev => { const r = host.getBoundingClientRect(); const x = (ev.clientX - r.left) / (r.width / W); return clamp(Math.round((x - PAD) / (R - PAD) * (n - 1)), 0, n - 1); };
  let down = false;
  host.addEventListener('pointerdown', ev => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    down = true; try { host.setPointerCapture(ev.pointerId); } catch {}
    host.classList.remove('nudge');
    m.onPick?.(idxAt(ev), 'start');
  });
  host.addEventListener('pointermove', ev => { if (!down) return; const i = idxAt(ev); if (i !== cur) m.onPick?.(i, 'move'); });
  const up = ev => { if (!down) return; down = false; m.onPick?.(idxAt(ev), 'end'); };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  // 처음 — 왼쪽부터 그려지고(820ms) 손잡이를 좌우로 살짝 흔들어 밀 수 있다고 알림
  if (anim) {
    const rv = host.querySelector('.fc-rv'), t0 = performance.now();
    const ease = p => 1 - Math.pow(1 - p, 3);
    const step = now => { if (!host.isConnected && now - t0 > 100) return; const p = Math.max(0, Math.min(1, (now - t0) / 820)); rv.setAttribute('width', (W + 20) * ease(p)); if (p < 1) requestAnimationFrame(step); };
    rv.setAttribute('width', 0);
    requestAnimationFrame(step);
    if (!touched) setTimeout(() => { if (host.isConnected && !touched) host.classList.add('nudge'); }, 820 + 380);
  }
  return {
    set,
    touch() { if (!touched) { touched = true; set(cur); } host.classList.remove('nudge'); },
    get n() { return n; },
  };
}

// ── 날짜 고르기 시트(달력) — 가계부 날짜 · 구매일 ──
/** pickDate({ title, value, min, max, onPick }) */
export function pickDate({ title, value, min = null, max = null, onPick }) {
  let month = new Date(value.getFullYear(), value.getMonth(), 1);
  const ok = d => (!min || d >= min) && (!max || d <= max);
  const body = () => {
    const first = month.getDay(), days = lastDay(month);
    const cells = [];
    for (let k = 0; k < first; k++) cells.push('<span></span>');
    for (let d = 1; d <= days; d++) {
      const dt = new Date(month.getFullYear(), month.getMonth(), d);
      cells.push(`<button class="${cx('fc-dp-d', sameDay(dt, value) && 'on', sameDay(dt, TODAY) && 'today')}" data-act="dpDay" data-t="${dt.getTime()}" ${ok(dt) ? '' : 'disabled aria-disabled="true"'}>${d}</button>`);
    }
    const prevOk = !min || new Date(month.getFullYear(), month.getMonth(), 0) >= new Date(min.getFullYear(), min.getMonth(), 1) - 1 && month > new Date(min.getFullYear(), min.getMonth(), 1);
    const nextOk = !max || new Date(month.getFullYear(), month.getMonth() + 1, 1) <= max;
    return html`<div class="fc-dp">
      <div class="fc-dp-h"><button class="fc-dp-nav" data-act="dpPrev" ${prevOk ? '' : raw('disabled')} aria-label="이전 달">${ICO('ChevronLeft', 20)}</button><span class="t-title-m">${month.getFullYear()}년 ${month.getMonth() + 1}월</span><button class="fc-dp-nav" data-act="dpNext" ${nextOk ? '' : raw('disabled')} aria-label="다음 달">${ICO('ChevronRight', 20)}</button></div>
      <div class="fc-dp-w">${['일', '월', '화', '수', '목', '금', '토'].map(w => html`<span>${w}</span>`)}</div>
      <div class="fc-dp-g">${raw(cells.join(''))}</div></div>`;
  };
  const h = sheet({
    title, body,
    acts: {
      dpPrev: () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); h.update(); },
      dpNext: () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); h.update(); },
      dpDay: el => { const d = new Date(+el.dataset.t); h.close(); onPick(d); },
    },
  });
  return h;
}

// ═════════ F-01 잔고예보 ═════════
const heroTitle = f => (f.isNextIncome ? '월급 전 가장 낮을 때' : `${f.horizonDays}일 동안 가장 낮을 때`);
function statusTag(f) {
  const whole = f.isNextIncome ? '월급날까지' : `${f.horizonDays}일 동안`;
  const below = f.riskFrom ? `${mKo(f.riskFrom)}부터 안전 잔액 아래` : '안전 잔액 아래로 내려가요';
  if (f.status === 'SAFE') return tag(`${whole} 안전 잔액 위`, 'success');
  return tag(below, f.status === 'DANGER' ? 'error' : 'warning');
}
function initialDay(f) {
  if (f.riskFrom) { const i = f.days.findIndex(d => d.date >= f.riskFrom); if (i >= 0) return i; }
  const i = f.days.findIndex(d => sameDay(d.date, f.minBalanceDate));
  return i >= 0 ? i : f.days.length - 1;
}
const chartDayLabel = d => {
  const ev = d.events.filter(e => e.amount);
  return ev.length ? `${mdDow(d.date)} · ${ev[0].label}${ev.length > 1 ? ` 외 ${ev.length - 1}건` : ''}` : dayKo(d.date);
};
const dayEventLabel = e => (e.isEstimate ? `${e.label} (추정)` : e.isExpected ? `${e.label} (예상)` : e.label);
const valTone = (v, t) => (v < 0 ? 'ce' : t != null && v < t ? 'fc-on-warn' : 'fc-on-pri');

route('forecast', {
  id: 'F-01', label: '잔고예보', group: G, bar: true, under: 'home',
  setup(s) { s.state = { view: 'GRAPH', day: null, live: false, touched: false, key: null, cal: 0, intro: true }; },
  view(s) {
    const f = s.f = F.forecast();
    const key = `${f.to.getTime()}|${f.accountIds.join(',')}|${f.days.length}`;
    if (s.state.key !== key) Object.assign(s.state, { key, day: initialDay(f), cal: 0, intro: true, touched: false });
    s.state.day = clamp(s.state.day, 0, f.days.length - 1);
    return html`
      ${appbar({ title: '잔고예보' })}
      <div class="body fc-body fc-f01">
        <div class="fc-filters">
          <button class="fc-fchip" data-act="filter">${F.periodLabel(f)}${ICO('ExpandMore', 16)}</button>
          <button class="fc-fchip" data-act="filter">${F.accountLabel(f)}${ICO('ExpandMore', 16)}</button>
        </div>
        ${heroCard(s)}
        ${riskCard(s)}
        ${linesCard(f)}
        <section class="card fc-entry">${row({ title: '생활비는 어떻게 예측했나요?', sub: `${F.cashflowPeriod(f)} ${won(f.living.projected)}원 · AI 예측`, chev: true, go: 'livingCost' })}</section>
        <section class="card fc-entry">${row({ title: '가계부 관리', chev: true, go: 'cashbook', cls: 'one' })}</section>
        ${beyondCard(f)}
      </div>
      ${cta(btn('이거 사면 잔고는? 비교해 보기', { go: 'buyCheck' }), { bg: true })}`;
  },
  parts: { day: s => dayPanel(s), cal: s => calendar(s) },
  rendered(s) { if (s.el.isConnected) mountF01(s); },   // 쌓기 전에 그려지면 mounted에서 붙임(폭을 재야 해서)
  mounted(s) { mountF01(s); },
  refreshed(s, name) { if (name === 'day') wireDayPanel(s); },
  leave(s) { clearTimeout(s.stripIdle); },
  act: {
    filter(s) { filterSheet(s); },
    threshold(s) { thresholdSheet(s); },
    view(s, el) {
      if (el.dataset.v === s.state.view) return;
      const d = s.f.days[s.state.day].date, first = s.f.days[0].date;
      Object.assign(s.state, { view: el.dataset.v, intro: false, cal: (d.getFullYear() - first.getFullYear()) * 12 + d.getMonth() - first.getMonth() });
      s.chart = null; s.render();
    },
    pill(s, el) { s.stripUser = false; pick(s, +el.dataset.i, 'pill'); },
    prev(s) { pick(s, s.state.day - 1, 'pager'); },
    next(s) { pick(s, s.state.day + 1, 'pager'); },
    cause(s, el) {
      const i = s.f.days.findIndex(d => d.date.getTime() === +el.dataset.t);
      if (i < 0) return;
      pick(s, i, 'cause');
      s.q('.body').scrollTo({ top: 0, behavior: ui.still ? 'auto' : 'smooth' });
      s.qa('.fc-cause').forEach(r => r.classList.toggle('on', +r.dataset.t === +el.dataset.t));
    },
    calPrev(s) { s.state.cal = Math.max(0, s.state.cal - 1); s.refresh('cal'); },
    calNext(s) { s.state.cal += 1; s.refresh('cal'); },
    cal(s, el) { pick(s, +el.dataset.i, 'cal'); },
  },
});

function heroCard(s) {
  const f = s.f, st = s.state;
  const graph = st.view === 'GRAPH';
  return html`<section class="card fc-hero">
    <div class="fc-hero-top">
      <span class="t-title-s c2 fc-hero-title">${heroTitle(f)}</span><span class="est">예측</span>
      <span class="fc-sp"></span>
      <div class="fc-vt" role="tablist">${[['GRAPH', '그래프'], ['CAL', '달력']].map(([v, l]) => html`<button class="${cx(st.view === v && 'on')}" data-act="view" data-v="${v}" role="tab" aria-selected="${st.view === v}">${l}</button>`)}</div>
    </div>
    <div class="fc-hero-amt">${rollHtml(f.minBalance)}</div>
    <div class="fc-basis">${lineGlyph(f.hasConservative)}<span class="t-body-s c3">${f.hasConservative ? LINE_WITH : LINE_WITHOUT} 선 기준</span></div>
    <div class="fc-status">${statusTag(f)}<span class="t-body-s c3">${[mKo(f.minBalanceDate), f.incomeDate && `월급 D-${daysBetween(TODAY, f.incomeDate)}`].filter(Boolean).join(' · ')}</span></div>
    <div class="fc-safe"><span class="t-body-s c2">안전 잔액 ${won(f.alertThreshold)}원</span><button class="fc-safe-btn" data-act="threshold">바꾸기${ICO('ChevronRight', 16)}</button></div>
    ${graph ? html`
      <div class="fc-chart no-drag" role="img" aria-label="잔액 그래프, ${LINE_WITHOUT} 선과 ${LINE_WITH} 선, ${LINE_WITH} 선이 가장 낮을 때 ${won(f.minBalance)}원"></div>
      ${axisRow(f.incomeDate ? html`<span class="t-label-s c1">${md(f.incomeDate)}<b class="cp fc-pay">월급</b></span>` : html`<span class="t-label-s c1">${md(f.to)}</span>`)}
      ${legend([{ label: 'AI 제외', width: 2.2 }, { label: 'AI 예측', dashed: true, width: 2.2 }])}
      ${strip(s)}` : s.part('cal')}
    ${s.part('day')}
  </section>`;
}

/** 날짜 띠 — 오늘부터 하루 한 칸, 끝에 월급 칸 */
function strip(s) {
  const f = s.f, t = f.alertThreshold;
  const pills = f.days.map((d, i) => {
    const ev = d.events.filter(e => e.amount);
    const net = ev.reduce((a, e) => a + e.amount, 0);
    const z = F.zoneOf(Math.min(d.expected, d.conservative), t);
    const top = i === 0 ? '오늘' : d.date.getDate() === 1 ? `${d.date.getMonth() + 1}월` : dow(d.date);
    return `<button class="${cx('fc-pill', i === s.state.day && 'on', z === 'SAFE' && 'z-safe', z === 'ZERO' && 'z-zero')}" data-act="pill" data-i="${i}" aria-label="${dayKo(d.date)}"><span class="${cx('fc-pt', i === 0 && 'today')}">${top}</span><span class="fc-pd">${d.date.getDate()}</span><span class="${cx('fc-pa', net > 0 && 'pos')}">${ev.length ? `<i></i>${pillAmount(net)}` : ''}</span></button>`;
  }).join('');
  const inc = f.incomeDate ? `<div class="fc-pill inc"><span class="fc-pt">월급</span><span class="fc-pd">${f.incomeDate.getDate()}</span><span class="fc-pa pos">입금</span></div>` : '';
  return raw(`<div class="hscroll fc-strip"><div class="fc-strip-row">${pills}${inc}</div></div>`);
}

function dayPanel(s) {
  const f = s.f, i = s.state.day, d = f.days[i], t = f.alertThreshold;
  const z = F.zoneOf(Math.min(d.expected, d.conservative), t);
  const ev = d.events.filter(e => e.amount);
  return html`<div class="fc-day">
    <div class="fc-day-h">
      <span class="t-title-s">${dayKo(d.date)}</span>
      ${z === 'ZERO' ? tag('0원 아래', 'error') : z === 'SAFE' ? tag('안전 잔액 아래', 'warning') : ''}
      <span class="fc-sp"></span>
      <button class="fc-arr" data-act="prev" ${i <= 0 ? raw('disabled') : ''} aria-label="전날"><i>${ICO('ChevronLeft', 16)}</i></button>
      <button class="fc-arr" data-act="next" ${i >= f.days.length - 1 ? raw('disabled') : ''} aria-label="다음 날"><i>${ICO('ChevronRight', 16)}</i></button>
    </div>
    <div class="fc-day-v">
      <div><div class="t-body-s c3">${LINE_WITHOUT}</div><div class="${cx('t-title-s', valTone(d.expected, t))}">${won(d.expected)}원</div></div>
      <div><div class="t-body-s c3">${LINE_WITH}</div><div class="${cx('t-title-s', valTone(d.conservative, t))}">${won(d.conservative)}원</div></div>
    </div>
    ${ev.length ? html`<div class="fc-day-ev">${ev.map(e => html`<div class="fc-day-r"><span class="t-body-m">${dayEventLabel(e)}</span><span class="${cx('t-body-m', e.amount > 0 && 'cp')}">${signedWon(e.amount)}</span></div>`)}</div>` : ''}
  </div>`;
}

/** 달력 면 — 첫날이 있는 달부터 월급날이 있는 달까지 */
function calendar(s) {
  const f = s.f, t = f.alertThreshold;
  const first = f.days[0].date, lastD = f.incomeDate || f.days[f.days.length - 1].date;
  const months = [];
  for (let m = new Date(first.getFullYear(), first.getMonth(), 1); m <= lastD; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) months.push(m);
  s.state.cal = clamp(s.state.cal, 0, months.length - 1);
  const mon = months[s.state.cal];
  const max = Math.max(...f.days.map(F.rideValue));
  const cells = [];
  for (let k = 0; k < mon.getDay(); k++) cells.push(html`<span></span>`);
  for (let d = 1; d <= lastDay(mon); d++) {
    const dt = new Date(mon.getFullYear(), mon.getMonth(), d);
    const i = f.days.findIndex(x => sameDay(x.date, dt));
    if (f.incomeDate && sameDay(dt, f.incomeDate)) { cells.push(html`<div class="fc-cc inc"><span class="n">${d}</span><span class="a">월급</span></div>`); continue; }
    if (i < 0) { cells.push(html`<div class="fc-cc out"><span class="n">${d}</span></div>`); continue; }
    const day = f.days[i], v = F.rideValue(day), z = F.zoneOf(v, t);
    const net = day.events.reduce((a, e) => a + e.amount, 0);
    let tone = z === 'ZERO' ? 'zero' : z === 'SAFE' ? 'safe' : '';
    const r = max > t ? (v - t) / (max - t) : 1;
    const alpha = [8, 18, 28, 40][r < 0.25 ? 0 : r < 0.5 ? 1 : r < 0.75 ? 2 : 3];
    cells.push(html`<button class="${cx('fc-cc', tone, i === s.state.day && 'on')}" data-act="cal" data-i="${i}" style="${tone ? '' : `background:color-mix(in srgb, var(--primary) ${alpha}%, transparent)`}" aria-label="${dayKo(dt)}, 끝 잔액 ${won(v)}원"><span class="n">${d}</span>${net ? html`<span class="${cx('a', net > 0 && 'pos')}">${pillAmount(net)}</span>` : i === 0 ? html`<span class="a today">오늘</span>` : ''}</button>`);
  }
  return html`<div class="fc-cal">
    <div class="fc-cal-h"><button class="fc-cal-nav" data-act="calPrev" ${s.state.cal <= 0 ? raw('disabled') : ''} aria-label="이전 달">${ICO('ChevronLeft', 18)}</button><span class="t-title-s">${mon.getFullYear()}년 ${mon.getMonth() + 1}월</span><button class="fc-cal-nav" data-act="calNext" ${s.state.cal >= months.length - 1 ? raw('disabled') : ''} aria-label="다음 달">${ICO('ChevronRight', 18)}</button></div>
    <div class="fc-cal-w">${['일', '월', '화', '수', '목', '금', '토'].map(w => html`<span>${w}</span>`)}</div>
    <div class="fc-cal-g">${cells}</div>
    <div class="fc-cal-k">${[['color-mix(in srgb, var(--primary) 28%, transparent)', '여유'], ['var(--warning-container)', '불안'], ['var(--error-container)', '경고']].map(([c, l]) => html`<span><i style="background:${c}"></i><span class="t-body-s c2">${l}</span></span>`)}</div>
  </div>`;
}

/** 그래프 · 띠 · 고른 날 칸 잇기 */
function mountF01(s) {
  const f = s.f;
  wireDayPanel(s);
  if (s.state.view !== 'GRAPH') { s.chart = null; return; }
  const host = s.q('.fc-chart');
  s.chart = mountChart(host, {
    lines: [
      { values: f.days.map(d => d.expected), zoned: true, dashed: false, width: 2.6 },
      { values: f.days.map(d => d.conservative), zoned: true, dashed: true, width: 2.2 },
    ],
    threshold: f.alertThreshold,
    coins: f.days.map((d, i) => (d.events.some(e => e.amount) ? { i } : null)).filter(Boolean),
    drops: true, incomeArrow: !!f.incomeDate,
    day: s.state.day, touched: s.state.touched, intro: s.state.intro,
    bubble: i => ({ label: chartDayLabel(f.days[i]), value: F.rideValue(f.days[i]) }),
    onPick: (i, phase) => pick(s, i, 'chart', phase !== 'end'),
  });
  s.state.intro = false;
  // 날짜 띠 — 가운데 온 칸을 고름
  const sc = s.q('.fc-strip');
  if (!sc) return;
  sc.scrollLeft = s.state.day * 56;
  const userOn = () => { s.stripUser = true; };
  sc.addEventListener('pointerdown', userOn); sc.addEventListener('wheel', userOn, { passive: true }); sc.addEventListener('touchstart', userOn, { passive: true });
  sc.addEventListener('scroll', () => {
    if (s.stripUser) {
      const i = clamp(Math.round(sc.scrollLeft / 56), 0, f.days.length - 1);
      if (i !== s.state.day) pick(s, i, 'strip', true);
    }
    clearTimeout(s.stripIdle);
    s.stripIdle = setTimeout(() => { if (s.stripUser) { s.stripUser = false; if (s.state.live) live(s, false); } }, 160);
  }, { passive: true });
  // 처음 한 번 — 띠를 살짝 밀었다 놓아 옆으로 밀 수 있다고 알림
  if (!ui.still && !s.state.peeked) {
    s.state.peeked = true;
    s.after(1300, () => { if (!s.state.touched) s.q('.fc-strip-row')?.classList.add('peek'); });
  }
}
function wireDayPanel(s) {
  const p = s.q('.fc-day');
  if (!p || p._wired) return;
  p._wired = true;
  let x0 = null;
  p.addEventListener('pointerdown', e => { if (!e.target.closest('button')) x0 = e.clientX; });
  p.addEventListener('pointerup', e => {
    if (x0 == null) return;
    const dx = (e.clientX - x0) / ui.scale; x0 = null;
    if (Math.abs(dx) >= 48) pick(s, s.state.day + (dx < 0 ? 1 : -1), 'pager');
  });
}

/** 날짜 고르기 — 그래프 · 띠 · 칸 · 달력 · 원인 줄이 모두 여기로 */
function pick(s, i, src, holding = false) {
  const f = s.f;
  i = clamp(i, 0, f.days.length - 1);
  const prev = s.state.day;
  s.state.day = i;
  s.state.touched = true;
  s.chart?.touch(); s.chart?.set(i);
  s.q('.fc-strip-row')?.classList.remove('peek');
  s.qa('.fc-pill[data-i]').forEach(p => p.classList.toggle('on', +p.dataset.i === i));
  if (src !== 'strip') { const sc = s.q('.fc-strip'); if (sc) { s.stripUser = false; sc.scrollTo({ left: i * 56, behavior: ui.still ? 'auto' : 'smooth' }); } }
  if (prev !== i) {
    s.refresh('day');
    const p = s.q('.fc-day');
    if (p && !ui.still && src === 'pager') p.classList.add(i > prev ? 'in-r' : 'in-l');
  }
  if (s.state.view === 'CAL') {
    const mon = new Date(f.days[i].date.getFullYear(), f.days[i].date.getMonth(), 1), first = f.days[0].date;
    s.state.cal = (mon.getFullYear() - first.getFullYear()) * 12 + mon.getMonth() - first.getMonth();
    s.refresh('cal');
  }
  live(s, holding);
}
/** 위 금액 — 만지는 동안 그날 잔액, 손을 떼고 1.5초 뒤 가장 낮을 때로 */
function live(s, holding) {
  s.state.live = true;
  heroSync(s);
  if (s.liveT) s.clear(s.liveT);
  s.liveT = holding ? null : s.after(1500, () => { s.state.live = false; heroSync(s); });
}
function heroSync(s) {
  const f = s.f, d = f.days[s.state.day];
  const t = s.q('.fc-hero-title');
  if (t) { t.textContent = s.state.live ? `${dayKo(d.date)} 잔액` : heroTitle(f); t.classList.toggle('c2', !s.state.live); t.classList.toggle('c1', s.state.live); }
  rollTo(s.q('.fc-hero .fc-roll'), s.state.live ? F.rideValue(d) : f.minBalance);
}

function riskCard(s) {
  const f = s.f;
  if (!f.riskWindows.length) return '';
  const danger = f.riskWindows.some(w => w.level === 'DANGER');
  const inChart = d => f.days.some(x => sameDay(x.date, d));
  const sel = f.days[s.state.day]?.date;
  return html`<section class="card fc-risk">
    <div class="fc-card-h"><h2 class="t-card-title">잔액이 낮아지는 때</h2>${tag(danger ? '위험' : '주의', danger ? 'error' : 'warning')}</div>
    ${f.riskWindows.map((w, k) => {
      const causes = [...w.causes].sort((a, b) => (a.type === 'LIVING_COST_ESTIMATE') - (b.type === 'LIVING_COST_ESTIMATE') || a.date - b.date);
      return html`<div class="fc-win" style="margin-top:${k ? 16 : 10}px">
        <div class="t-title-m">${rangeKo(w.from, w.to)}</div>
        <div class="t-body-m c2 fc-win-line">${w.line === 'CONSERVATIVE' ? 'AI 생활비를 반영하면' : 'AI 생활비를 빼지 않아도'} 안전 잔액보다 최대 ${won(w.shortfall)}원 모자라요</div>
        ${causes.map(c => {
          const tap = inChart(c.date);
          return html`<div class="divider"></div><div class="${cx('list-row dense fc-cause', tap && 'tap', tap && sel && sameDay(sel, c.date) && s.state.touched && 'on')}" ${tap ? raw(`data-act="cause" data-t="${c.date.getTime()}"`) : ''}><div class="main"><div class="ttl">${c.label}</div><div class="sub">${F.causeSub(c)}</div></div><div class="val"><div class="v">${signedWon(c.amount)}</div></div></div>`;
        })}
      </div>`;
    })}
  </section>`;
}

function linesCard(f) {
  const [a, b] = F.lineGroups(f);
  const step = st => html`<div class="fc-step"><span class="t-body-m c2">${st.label}${st.note ? ` (${st.note})` : ''}</span><span class="t-body-m c1">${signedWon(st.amount)}</span></div>`;
  const total = (dashed, name, v) => html`<div class="fc-total">${lineGlyph(dashed)}<span class="t-title-s">${name}</span><span class="fc-sp"></span><span class="${cx('t-title-s', v < 0 && 'ce')}">${won(v)}원</span></div>`;
  const ordered = [...a.steps].sort((x, y) => (y.amount > 0) - (x.amount > 0));
  return html`<section class="card fc-lines">
    <div class="fc-step"><span class="t-body-m c2">지금 잔액</span><span class="t-body-m c1">${won(f.currentBalance)}원</span></div>
    ${ordered.map(step)}
    ${total(false, LINE_WITHOUT, a.end)}
    <div style="height:8px"></div>
    ${b.steps.map(step)}
    ${total(true, LINE_WITH, b.end)}
  </section>`;
}

function beyondCard(f) {
  if (!f.beyond.length) return '';
  const sum = f.beyond.reduce((a, e) => a + e.amount, 0);
  return html`<section class="card fc-beyond">
    <div class="fc-card-h"><h2 class="t-card-title">기간 뒤에 빠질 카드값</h2><span class="t-title-s">${won(sum)}원</span></div>
    <div class="t-body-s c3 fc-beyond-note">${mKo(f.to)} 뒤에 빠져서 위 그래프에는 넣지 않았어요</div>
    ${f.beyond.map((e, k) => html`${k ? html`<div class="divider"></div>` : ''}<div class="list-row dense"><div class="main"><div class="ttl fc-ttl-tag">${e.label}${tag(e.isEstimate ? '추정' : '예상')}</div><div class="sub">${[mdDow(e.date), e.basis].filter(Boolean).join(' · ')}</div></div><div class="val"><div class="v">${won(e.amount)}원</div></div></div>`)}
  </section>`;
}

// ── 기간 · 계좌 시트 ──
function filterSheet(s) {
  const st = { period: F.sel.period || 'NEXT_INCOME', ids: F.sel.accountIds ? [...F.sel.accountIds] : store.accounts.map(a => a.id) };
  const h = sheet({
    body: () => html`
      <div class="t-title-l fc-sh-h">예보 기간</div>
      <div style="height:14px"></div>
      ${seg(F.PERIODS.map(p => [p.key, p.label]), st.period, 'fPeriod')}
      <div style="height:24px"></div>
      <div class="t-title-l fc-sh-h">계좌</div>
      <div style="height:6px"></div>
      ${store.accounts.map(a => row({ lead: check(st.ids.includes(a.id)), title: html`<span class="fc-ttl-tag">${a.name}${a.primary ? tag('기준') : ''}</span>`, sub: `${a.bank} · ··${a.last4} · ${won(a.balance)}원`, act: 'fAcct', data: { 'data-id': a.id } }))}
      <div style="height:16px"></div>
      ${btn('이대로 보기', { act: 'fApply', disabled: !st.ids.length })}
      ${st.ids.length ? '' : html`<div class="t-body-s c3 fc-sh-note">계좌를 하나 이상 골라 주세요</div>`}`,
    acts: {
      fPeriod: el => { st.period = el.dataset.v; h.update(); },
      fAcct: el => { const id = +el.dataset.id; st.ids = st.ids.includes(id) ? st.ids.filter(x => x !== id) : [...st.ids, id]; h.update(); },
      fApply: () => {
        F.sel.period = st.period === 'NEXT_INCOME' ? null : st.period;
        F.sel.accountIds = st.ids.length === store.accounts.length ? null : store.accounts.filter(a => st.ids.includes(a.id)).map(a => a.id);
        h.close(); bump(); s.render();
      },
    },
  });
}

// ── 안전 잔액 시트 ──
function thresholdSheet(s) {
  const cur = F.alertState.value;
  let text = '';
  const h = sheet({
    title: '안전 잔액',
    body: html`
      <div class="t-body-m c2 fc-sh-text">잔액이 이 금액 아래로 내려가는 날을 미리 보여 드려요. 잔액 부족 알림도 이 금액이 기준이에요. 지금은 ${koMoney(cur) || '0원'}이에요.</div>
      ${field({ label: '금액(원)', placeholder: '예: 100000', name: 'amt', inputmode: 'numeric', maxlength: 10 })}
      <div style="height:16px"></div>
      ${btn('저장', { act: 'tSave', disabled: true })}`,
    acts: {
      tSave: () => {
        const v = +text;
        F.alertState.value = v;
        h.close(); bump(); s.render();
        snack(`안전 잔액을 ${won(v)}원으로 바꿨어요`);
      },
    },
  });
  const input = h.el.querySelector('input'), tf = h.el.querySelector('.tf'), save = h.el.querySelector('[data-act="tSave"]');
  let help = tf.querySelector('.help');
  if (!help) { help = document.createElement('div'); help.className = 'help'; tf.appendChild(help); }
  input.addEventListener('focus', () => tf.classList.add('focus'));
  input.addEventListener('blur', () => tf.classList.remove('focus'));
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    text = input.value;
    const v = text === '' ? null : +text;
    const err = v != null && v > 2_000_000_000 ? '20억 원까지 넣을 수 있어요' : '';
    tf.classList.toggle('error', !!err);
    help.textContent = err || (v ? koMoney(v) : v === 0 ? '0원' : '');
    save.disabled = v == null || !!err || v === cur;
  });
  setTimeout(() => input.focus(), 50);
}

// ═════════ F-02 가계부 ═════════
route('cashbook', {
  id: 'F-02', label: '가계부', group: G, bar: true, under: 'forecast',
  view(s) {
    const f = s.f = F.forecast();
    const rows = s.rows = F.cashflowRows(f);
    const outs = rows.filter(r => r.amount < 0);
    const to = f.incomeDate ? addDays(f.incomeDate, -1) : f.to;
    const months = [];
    rows.forEach((r, k) => { const m = r.date.getMonth(); let g = months.find(x => x.m === m && x.y === r.date.getFullYear()); if (!g) months.push(g = { m, y: r.date.getFullYear(), list: [] }); g.list.push({ ...r, k }); });
    const past = F.pastCardEntries();
    return html`
      ${appbar({ title: '가계부', right: html`<button class="icon-btn" data-go="cashflowEdit" aria-label="추가">${ICO('Add')}</button>` })}
      <div class="body pad-bottom fc-body">
        ${salaryCard()}
        <section class="card fc-sum">
          <div class="t-title-s c2">${F.cashflowPeriod(f)} 나갈 돈</div>
          <div class="fc-sum-amt"><span class="amount t-amount-l">${won(-outs.reduce((a, r) => a + r.amount, 0))}<span class="u">원</span></span></div>
          <div class="t-body-m c2">${md(TODAY)} ~ ${md(to)} · 출금 ${outs.length}건 · ${F.accountLabel(f)}</div>
        </section>
        ${rows.length ? months.map(g => html`<section class="card fc-month">
          <h2 class="t-card-title">${g.m + 1}월</h2>
          ${g.list.map((r, j) => html`${j ? html`<div class="divider"></div>` : ''}<div class="${cx('list-row dense fc-cf', (r.entry || r.plan) && 'tap')}" ${r.entry ? raw(`data-act="edit" data-k="${r.k}"`) : r.plan ? raw(`data-act="plan" data-k="${r.k}"`) : ''}>
            <div class="main"><div class="ttl">${r.title}</div><div class="sub">${r.sub}</div></div>
            <div class="val"><div class="${cx('v', r.amount > 0 && 'cp')}">${signedWon(r.amount)}</div></div>
            ${r.deletable ? html`<button class="icon-btn fc-del" data-act="del" data-k="${r.k}" aria-label="${r.title} 지우기">${ICO('Delete', 20)}</button>` : ''}
          </div>`)}
        </section>`) : html`<section class="card fc-empty"><div class="t-body-m c2">${F.cashflowPeriod(f)} 예정된 돈이 없어요</div>${btn('추가', { go: 'cashflowEdit', style: 'margin-top:16px' })}</section>`}
        ${past.length ? html`<section class="card fc-month">
          <h2 class="t-card-title">지난 7일 카드 예정 지출</h2>
          <div class="t-body-s c3 fc-past-note">실제로 결제했다면 눌러서 결제와 연결해 주세요</div>
          ${past.map((e, j) => html`${j ? html`<div class="divider"></div>` : ''}${row({ title: e.title, sub: mdDow(e.date), trail: html`<div class="val"><div class="v">${signedWon(F.signed(e))}</div></div>`, chev: true, dense: true, go: 'cashflowEdit', params: { itemId: e.itemId, occ: e.occ.getTime() } })}`)}
        </section>` : ''}
      </div>`;
  },
  act: {
    salary() { salarySheet(); },
    edit(s, el) { const r = s.rows[+el.dataset.k]; nav.go('cashflowEdit', { itemId: r.entry.itemId, occ: r.entry.occ.getTime() }); },
    plan(s, el) { nav.go('buyCheckSaved', { plan: s.rows[+el.dataset.k].plan }); },
    del(s, el) { const r = s.rows[+el.dataset.k]; r.plan ? deletePlanRow(s, r) : askDelete(r.entry, () => s.render()); },
  },
});

function salaryCard() {
  const sal = F.salary;
  return html`<section class="card fc-salary">
    <div class="t-title-s">월급</div>
    ${row({ title: `${won(sal.amount)}원`, sub: `매월 ${sal.day >= 31 ? '말일' : `${sal.day}일`} · 다음 회차부터 이후 전부 수정`, trail: html`<span class="t-label-l cp">수정</span>`, act: 'salary', cls: 'fc-salary-row' })}
  </section>`;
}

/** 월급 고치기(IncomeSheet) */
function salarySheet() {
  const st = { amount: String(F.salary.amount), day: String(F.salary.day), account: F.salary.account, tried: false };
  const valid = () => +st.amount > 0 && +st.amount <= 100_000_000_000 && +st.day >= 1 && +st.day <= 31 && st.account;
  const h = sheet({
    title: '월급',
    body: () => html`
      <div style="height:12px"></div>
      ${field({ label: '금액(원)', value: st.amount, name: 'amount', inputmode: 'numeric', maxlength: 12, help: koMoney(+st.amount) })}
      <div style="height:12px"></div>
      ${field({ label: '매월 받는 날', value: st.day, name: 'day', placeholder: '예: 25', inputmode: 'numeric', maxlength: 2, help: '31을 넣으면 매월 말일이에요' })}
      <div class="t-body-s c2 fc-sh-sub">받는 계좌</div>
      ${store.accounts.map(a => row({ lead: bankChip(a), title: a.name, sub: `${a.bank} · ··${a.last4}`, trail: st.account === a.id ? check(true) : html`<span class="t-label-l cp">선택</span>`, act: 'sAcct', data: { 'data-id': a.id }, dense: true }))}
      <div class="t-body-s c3 fc-sh-note">다음 회차부터 이후 월급에 적용해요. 따로 바꾼 이후 회차도 함께 바뀌어요.</div>
      ${st.tried && !valid() ? html`<div class="t-body-s ce fc-sh-note">금액·받는 날·계좌를 확인해 주세요</div>` : ''}
      <div style="height:16px"></div>
      ${btn('저장', { act: 'sSave' })}`,
    acts: {
      sAcct: el => { grab(); st.account = +el.dataset.id; h.update(); wire(); },
      sSave: () => {
        grab();
        if (!valid()) { st.tried = true; h.update(); wire(); return; }
        F.setSalary({ amount: +st.amount, day: Math.min(31, +st.day), account: st.account });
        h.close(); bump(); nav.top?.render();
      },
    },
  });
  const grab = () => { h.el.querySelectorAll('input').forEach(i => { st[i.name] = i.value; }); };
  const wire = () => h.el.querySelectorAll('input').forEach(i => {
    const tf = i.closest('.tf');
    i.addEventListener('focus', () => tf.classList.add('focus'));
    i.addEventListener('blur', () => tf.classList.remove('focus'));
    i.addEventListener('input', () => {
      i.value = i.value.replace(/\D/g, '');
      st[i.name] = i.value;
      if (i.name === 'amount') { const hp = tf.querySelector('.help'); if (hp) hp.textContent = koMoney(+i.value); }
    });
  });
  wire();
}
export const bankChip = a => html`<span class="fc-bank" style="background:${a.color};color:${a.color === '#FFBC00' ? '#191F28' : '#fff'}">${a.short}</span>`;

/** 지우기 — 반복이면 '어디까지 지울까요?', 한 번이면 다이얼로그 */
async function askDelete(e, done) {
  const t = e.title, obj = `'${t}'${F.objParticle(t)}`;
  if (F.isRecurring(e)) {
    const h = sheet({
      title: '어디까지 지울까요?',
      body: html`<div style="height:8px"></div>
        ${row({ title: '이번 회차만', sub: `${mKo(e.occ)} 한 번만 지워요`, act: 'dOne', chev: true })}
        ${row({ title: '앞으로 전부', sub: '오늘부터 이 반복을 모두 지워요', act: 'dAll', chev: true })}`,
      acts: {
        dOne: () => { h.close(); F.deleteItem(e, 'THIS_ONLY'); bump(); done?.(); snack(`'${t}' ${mKo(e.occ)} 회차를 지웠어요`); },
        dAll: () => { h.close(); F.deleteItem(e, 'ALL'); bump(); done?.(); snack(`${obj} 앞으로 전부 지웠어요`); },
      },
    });
    return;
  }
  if (!await dialog({ title: `${obj} 지울까요?`, text: '예정 목록과 잔고예보에서 빠져요', ok: '지우기', cancel: '닫기', danger: true })) return;
  F.deleteItem(e, 'ALL'); bump(); done?.();
  snack(`${obj} 지웠어요`);
}
async function deletePlanRow(s, r) {
  const obj = `'${r.title}'${F.objParticle(r.title)}`;
  if (!await dialog({ title: `${obj} 지울까요?`, text: '예정 목록과 잔고예보에서 빠져요', ok: '지우기', cancel: '닫기', danger: true })) return;
  F.deletePlan(r.plan); bump(); s.render();
  snack('계획을 지웠어요 · 잔고예보를 다시 계산했어요');
}

// ═════════ 가계부 항목 추가 · 수정(F-02a · F-02b) ═════════
const LIMIT = 100_000_000_000;
function findEntry(itemId, occ) {
  return F.entriesBetween(addDays(TODAY, -400), addDays(TODAY, 800)).find(e => e.itemId === itemId && e.occ.getTime() === occ)
    || (() => { const it = F.itemById(itemId); return it && { itemId, income: it.income, title: it.title, amount: it.amount, occ: new Date(occ), date: new Date(occ), repeat: it.repeat, day: it.day, end: it.end, account: it.account, card: it.card }; })();
}
route('cashflowEdit', {
  white: true,
  setup(s) {
    const p = s.params;
    const e = p.itemId ? findEntry(+p.itemId, +p.occ) : null;
    s.entry = e;
    const prim = store.accounts.find(a => a.primary)?.id ?? null;
    s.state = e ? {
      income: e.income, title: e.title, amount: String(e.amount), repeat: e.repeat, date: e.date, monthEnd: e.repeat === 'MONTHLY' && e.day >= 31,
      end: e.end, account: e.card != null ? null : (e.account ?? prim), card: e.card, tried: false, moved: null,
    } : { income: false, title: '', amount: '', repeat: 'NONE', date: TODAY, monthEnd: false, end: null, account: prim, card: null, tried: false, moved: null };
  },
  view(s) {
    const e = s.entry, st = s.state;
    if (e && e.date < TODAY && F.isMatchable(e)) return lockedView(s);
    const editing = !!e, err = st.tried ? errors(st, editing) : {};
    const io = st.income ? '들어오는' : '나가는', verb = st.income ? '들어와요' : '나가요';
    const n = +st.amount;
    return html`
      ${appbar({ title: editing ? '가계부 항목 수정' : '가계부 항목 추가' })}
      <div class="body fc-form">
        ${editing ? html`<div class="t-title-m">${st.income ? '예정 수입' : '예정 지출'}</div><div class="t-body-s c3 fc-form-note">수입 · 지출은 바꿀 수 없어요 · 바꾸려면 지우고 새로 추가해 주세요</div>`
          : seg([['OUT', '지출'], ['IN', '수입']], st.income ? 'IN' : 'OUT', 'kind')}
        <div style="height:16px"></div>
        ${field({ label: '이름', value: st.title, name: 'title', placeholder: st.income ? '예: 월급' : '예: 월세', maxlength: 30, error: err.title })}
        <div style="height:8px"></div>
        ${field({ label: '금액(원)', value: st.amount, name: 'amount', placeholder: '예: 250000', inputmode: 'numeric', maxlength: 12, error: err.amount, help: n ? `${won(n)}원` : '' })}
        <div style="height:16px"></div>
        <div class="t-sub c3">반복</div>
        <div style="height:8px"></div>
        ${seg([['NONE', '안 함'], ['WEEKLY', '매주'], ['MONTHLY', '매월']], st.repeat, 'repeat')}
        <div class="fc-drow"><span class="fc-dl t-body-m c3">${st.repeat !== 'NONE' && !editing ? '처음 ' : ''}${io} 날</span><span class="t-title-s fc-dv">${dayKo(st.date)}</span><button class="btn-text link" data-act="date">바꾸기</button></div>
        ${err.date ? html`<div class="t-body-s ce">${err.date}</div>` : ''}
        ${st.repeat === 'WEEKLY' ? html`<div class="t-body-s c3">매주 ${dow(st.date)}요일마다 ${verb}</div>` : ''}
        ${st.repeat === 'MONTHLY' ? html`
          <div class="t-body-s c3">매월 ${st.monthEnd ? '말일' : `${st.date.getDate()}일`}마다 ${verb}</div>
          <div class="fc-chiprow">${chip('매월 말일', st.monthEnd, 'monthEnd')}</div>
          ${st.monthEnd && st.moved ? html`<div class="t-body-s cp">말일 반복이라 날짜를 ${mKo(st.moved)}로 옮겼어요</div>` : !st.monthEnd && st.date.getDate() >= 29 ? html`<div class="t-body-s c3">${st.date.getDate()}일이 없는 달은 그달 마지막 날에 ${verb}</div>` : ''}` : ''}
        ${st.repeat !== 'NONE' ? html`
          <div class="fc-drow"><span class="fc-dl t-body-m c3">끝나는 날</span>${st.end ? html`<span class="t-title-s fc-dv">${dayKo(st.end)}</span><button class="btn-text link" data-act="endClear">없애기</button><button class="btn-text link" data-act="end">바꾸기</button>` : html`<span class="t-body-m c3 fc-dv">없음 · 계속 반복</span><button class="btn-text link" data-act="end">정하기</button>`}</div>
          ${err.end ? html`<div class="t-body-s ce">${err.end}</div>` : ''}` : ''}
        <div style="height:24px"></div>
        <div class="t-sub c3">${st.income ? '들어올 계좌' : '나갈 계좌 · 카드'}</div>
        <div style="height:4px"></div>
        ${store.accounts.map(a => selRow(bankChip(a), a.name, `·${a.last4}`, !st.card && st.account === a.id, 'acct', a.id))}
        ${st.income ? '' : store.cards.map(c => selRow(cardImg(c, 44), c.nick, `·${c.last4}`, st.card === c.id, 'card', c.id))}
        ${err.pay ? html`<div class="t-body-s ce">${err.pay}</div>` : ''}
        <div style="height:24px"></div>
      </div>
      ${cta(html`${btn(editing ? '저장' : st.income ? '예정 수입 추가' : '예정 지출 추가', { act: 'save' })}${editing ? html`<div class="secondary"><button class="btn-text muted" data-act="remove">삭제</button></div>` : ''}`)}`;
  },
  rendered(s) {
    s.qa('.fc-form .tf input').forEach(i => {
      const tf = i.closest('.tf');
      i.addEventListener('focus', () => tf.classList.add('focus'));
      i.addEventListener('blur', () => tf.classList.remove('focus'));
      i.addEventListener('input', () => {
        if (i.name === 'amount') i.value = i.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
        s.state[i.name] = i.value;
        // 고치면 그 칸의 오류를 지우고, 금액은 읽기 쉬운 금액을 보여 줌
        tf.classList.remove('error');
        let hp = tf.querySelector('.help');
        if (!hp) { hp = document.createElement('div'); hp.className = 'help'; tf.appendChild(hp); }
        hp.textContent = i.name === 'amount' && +i.value ? `${won(+i.value)}원` : '';
      });
    });
  },
  act: {
    kind(s, el) { s.set({ income: el.dataset.v === 'IN', card: el.dataset.v === 'IN' ? null : s.state.card }); if (s.state.income && !s.state.account) s.set({ account: store.accounts.find(a => a.primary)?.id }); },
    repeat(s, el) { s.set({ repeat: el.dataset.v }); },
    monthEnd(s) {
      const st = s.state;
      if (st.monthEnd) { s.set({ monthEnd: false, moved: null }); return; }
      const endD = new Date(st.date.getFullYear(), st.date.getMonth(), lastDay(st.date));
      s.set({ monthEnd: true, moved: sameDay(endD, st.date) ? null : endD, date: endD });
    },
    date(s) {
      const st = s.state;
      pickDate({ title: st.income ? '들어오는 날' : '나가는 날', value: st.date, min: TODAY, onPick: d => s.set({ date: d, monthEnd: st.monthEnd && d.getDate() === lastDay(d), moved: null }) });
    },
    end(s) { const st = s.state; pickDate({ title: '끝나는 날', value: st.end || st.date, min: st.date, onPick: d => s.set({ end: d }) }); },
    endClear(s) { s.set({ end: null }); },
    pick(s, el) {
      const id = +el.dataset.id;
      if (el.dataset.kind === 'card') s.set({ card: id, account: null }); else s.set({ account: id, card: null });
    },
    save(s) { saveEntry(s); },
    remove(s) { askDelete(s.entry, () => nav.pop()); },
    unlink(s) { unlinkPayment(s); },
    link(s) { linkPayment(s); },
  },
});
const selRow = (lead, name, suffix, on, kind, id) => html`<div class="fc-sel tap" data-act="pick" data-kind="${kind}" data-id="${id}" role="radio" aria-checked="${on}"><span class="fc-sel-lead">${lead}</span><div class="fc-sel-main"><span class="t-title-m">${name}</span><span class="t-body-m c3"> ${suffix}</span></div>${check(on)}</div>`;

function errors(st, editing) {
  const e = {};
  const t = (st.title || '').trim();
  if (!t) e.title = '이름을 넣어 주세요'; else if (t.length > 30) e.title = '이름은 30자까지예요';
  const n = st.amount === '' ? null : +st.amount;
  if (n == null) e.amount = '금액을 넣어 주세요'; else if (n < 1) e.amount = '1원 이상 넣어 주세요'; else if (n > LIMIT) e.amount = '1,000억 원까지 넣을 수 있어요';
  if (st.date < TODAY) e.date = '오늘이나 그 뒤 날짜를 골라 주세요';
  if (st.repeat !== 'NONE' && st.end && st.end < st.date) e.end = `끝나는 날은 ${st.income ? '들어오는' : '나가는'} 날과 같거나 그 뒤여야 해요`;
  if (!st.account && !st.card) e.pay = st.income ? '들어올 계좌를 골라 주세요' : '나갈 계좌나 카드를 골라 주세요';
  void editing;
  return e;
}
function saveEntry(s) {
  const st = s.state;
  s.qa('.fc-form .tf input').forEach(i => { st[i.name] = i.value; });
  const err = errors(st, !!s.entry);
  if (Object.keys(err).length) { s.set({ tried: true }); return; }
  const form = { income: st.income, title: st.title.trim(), amount: +st.amount, date: st.date, repeat: st.repeat, monthEnd: st.monthEnd, end: st.repeat === 'NONE' ? null : st.end, account: st.card ? null : st.account, card: st.income ? null : st.card };
  const finish = r => {
    if (r?.error) { snack(typeof r.error === 'string' ? r.error : Object.values(r.error)[0]); return; }
    bump(); nav.pop();
  };
  if (!s.entry) { finish(F.createItem(form)); return; }
  if (!F.isRecurring(s.entry)) { finish(F.updateItem(s.entry, form, 'FUTURE')); return; }
  const day = mKo(s.entry.occ);
  const h = sheet({
    title: '어디까지 바꿀까요?',
    body: html`<div style="height:8px"></div>
      ${row({ title: '이번 회차만', sub: `${day} 한 번만 바꿔요`, act: 'uOne', chev: true })}
      ${row({ title: '이후 전부', sub: `${day}부터 모든 회차를 바꿔요`, act: 'uAll', chev: true })}`,
    acts: {
      uOne: () => { h.close(); finish(F.updateItem(s.entry, form, 'THIS_ONLY')); },
      uAll: () => { h.close(); finish(F.updateItem(s.entry, form, 'FUTURE')); },
    },
  });
}

/** 지난 카드 예정 지출 — 고칠 수 없고 실제 결제와 연결만 */
function lockedView(s) {
  const e = s.entry, m = F.matchOf(e), c = store.cardById(e.card);
  return html`
    ${appbar({ title: '가계부 항목 수정' })}
    <div class="body fc-form">
      <div class="t-title-m">지난 예정 지출</div>
      <div class="t-body-s c3 fc-form-note">지난 회차는 고칠 수 없어요 · 실제 결제와 연결만 할 수 있어요</div>
      <div style="height:8px"></div>
      ${kv('이름', e.title)}${kv('금액', `${won(e.amount)}원`)}${kv('날짜', dayKo(e.date))}${kv('카드', c ? `${c.nick} ·${c.last4}` : '-')}
      <div style="height:24px"></div>
      <div class="t-title-m">실제 결제와 연결</div>
      ${m ? html`
        <div class="fc-match">
          <div class="fc-match-h"><span class="t-title-s">${m.merchant}</span>${m.review ? tag('결제 취소됨', 'warning') : tag('연결됨', 'success')}</div>
          <div class="t-body-m c2">${won(m.amount)}원</div>
          ${m.warnings.map(w => html`<div class="t-body-s fc-on-warn">${w}</div>`)}
        </div>
        <div class="t-body-s c3 fc-form-note">${m.review ? '연결한 결제가 취소돼 이 회차는 다시 예정 지출로 셉니다 · 연결을 끊으면 다른 결제와 다시 연결할 수 있어요' : '잔고예보에서 이 회차는 예정 지출 대신 실제 결제로 셉니다'}</div>
        <div style="height:12px"></div>
        <button class="btn-compact" data-act="unlink">연결 끊기</button>`
      : html`
        <div class="t-body-s c3 fc-form-note">이 회차를 실제로 결제했다면 연결해 주세요 · 잔고예보에서 두 번 빠지지 않아요</div>
        <div style="height:12px"></div>
        <button class="btn-compact" data-act="link">결제와 연결</button>`}
    </div>`;
}
async function unlinkPayment(s) {
  if (!await dialog({ title: '결제 연결을 끊을까요?', text: '연결을 끊으면 이 회차가 다시 예정 지출로 잔고예보에 들어가요', ok: '끊기', cancel: '닫기' })) return;
  F.unlinkMatch(s.entry); bump(); s.render();
  snack('연결을 끊었어요 · 이 회차가 다시 예정 지출로 잔고예보에 들어가요');
}
function linkPayment(s) {
  const e = s.entry, list = F.candidatesFor(e);
  const h = sheet({
    title: '어떤 결제였나요?',
    body: html`<div class="t-body-s c3 fc-sh-note" style="margin-top:0">예정 ${mKo(e.date)} · ${won(e.amount)}원 · 앞뒤 7일 안의 결제</div>
      ${list.length ? list.map(p => html`<div class="list-row tap fc-cand" data-act="cPick" data-id="${p.id}"><div class="main"><div class="ttl">${p.merchant}</div><div class="sub">${[mdDow(p.date), p.credit ? '신용' : '체크', ...p.reasons].join(' · ')}</div>${p.warnings.map(w => html`<div class="t-body-s fc-on-warn">${w}</div>`)}</div><div class="val"><div class="t-title-s">${won(p.amount)}원</div></div></div>`)
        : html`<div class="t-body-m c2 fc-sh-text">예정일 앞뒤 7일 안에 연결할 결제가 없어요</div>`}`,
    acts: {
      cPick: el => { h.close(); F.confirmMatch(e, +el.dataset.id); bump(); s.render(); snack('결제와 연결했어요 · 잔고예보에서 이 회차는 실제 결제로 셉니다'); },
    },
  });
}

// ═════════ 생활비 예측(F-01b) ═════════
route('livingCost', {
  view() {
    const f = F.forecast(), L = F.livingDetail(f);
    const maxM = Math.max(...L.months.map(m => m.amount));
    return html`
      ${appbar({ title: '생활비 예측' })}
      <div class="body pad-bottom fc-body">
        <section class="card fc-lv">
          <div class="row"><span class="t-title-s c2">${L.periodLabel} 예상 생활비</span><span class="est">예측</span></div>
          <div class="fc-lv-amt"><span class="amount t-amount-l">${won(L.projected)}<span class="u">원</span></span></div>
          <div class="fc-tags">${tag('AI 예측', 'primary')}${tag('기록 60일 이상', 'success')}</div>
          <div class="t-body-s c3 fc-lv-note">${md(L.from)} ~ ${md(L.to)} · 오늘 쓴 돈은 지금 잔액에 이미 들어 있어 내일부터 셉니다</div>
          <div class="t-body-m c2" style="margin-top:10px">설정한 하루 목표 ${won(L.dailyTarget)}원 · 예측에는 섞지 않아요</div>
        </section>
        <section class="card">
          <h2 class="t-card-title">지난 3개월 실제 생활비</h2>
          <div class="t-body-m c2" style="margin-top:4px">하루 평균 ${won(L.daily)}원 · 한 달 평균 ${won(L.monthly)}원</div>
          <div class="fc-bars">${L.months.map(m => html`<div class="fc-bar"><span class="t-body-s c2">${m.month}월</span><i><b style="width:${Math.round(m.amount / maxM * 100)}%"></b></i><span class="t-body-s c1">${won(m.amount)}원</span></div>`)}</div>
        </section>
        <section class="card">
          <div class="fc-card-h"><h2 class="t-card-title">이번 달 소비 속도</h2>${tag('평소 속도', 'success')}</div>
          <div class="t-body-m c2" style="margin-top:4px">이번 달 하루 평균 ${won(L.pace.thisMonthDaily)}원 · 평소 ${won(L.pace.averageDaily)}원</div>
          <div class="t-body-s c3" style="margin-top:2px">평소보다 ${L.pace.overPercent}% 더 쓰고 있어요</div>
        </section>
        <section class="card">
          <h2 class="t-card-title">계좌별</h2>
          ${L.accounts.map(a => row({ title: a.name, sub: `하루 평균 ${won(a.daily)}원 · AI 예측`, trail: html`<div class="val"><div class="v">${won(a.projected)}원</div></div>`, dense: true }))}
        </section>
        <section class="card">
          <div class="t-title-s">생활비에서 빼는 것</div>
          ${L.excluded.map(x => html`<div class="t-body-m c2" style="margin-top:6px">· ${x}</div>`)}
        </section>
      </div>`;
  },
});
