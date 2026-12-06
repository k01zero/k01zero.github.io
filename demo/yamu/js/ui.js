// 공통 부품 — 원본 core/designsystem/component를 같은 이름 · 같은 치수로 옮겼습니다.
// 모두 html 조각(Raw)을 돌려주므로 view 안에 ${...}로 그대로 끼웁니다.
import { html, raw, cx } from './core.js';
import { icon, logo } from './icons.js';
import { won } from './fmt.js';

const attrs = o => raw(Object.entries(o || {}).filter(([, v]) => v != null && v !== false).map(([k, v]) => v === true ? k : `${k}="${String(v).replace(/"/g, '&quot;')}"`).join(' '));
const goAttrs = (go, params) => go ? raw(`data-go="${go}"${params ? ` data-params='${JSON.stringify(params).replace(/'/g, '&#39;')}'` : ''}`) : '';

/** TopBar — 56dp. back: true(화살표) | 'close'(X) | false. title 18 SemiBold. right: 오른쪽 조각 */
export function appbar({ title = '', back = true, right = '', logo: showLogo = false, bell = null, backAct = null } = {}) {
  const lead = back
    ? html`<button class="icon-btn" ${backAct ? raw(`data-act="${backAct}"`) : raw('data-back')} aria-label="${back === 'close' ? '닫기' : '뒤로'}">${raw(icon(back === 'close' ? 'Close' : 'ArrowBack'))}</button>`
    : html`<span class="lead-space"></span>`;
  return html`<header class="appbar">${lead}${showLogo ? html`<span style="padding-left:5px;display:flex">${raw(logo(20))}</span><span class="spacer"></span>` : html`<div class="title">${title}</div>`}${bell != null ? bellBtn(bell) : ''}${right}</header>`;
}
/** 알림 종 + 안 읽은 수 */
export const bellBtn = n => html`<button class="icon-btn bell" data-go="notifications" aria-label="알림${n ? ` ${n}개 안 읽음` : ''}">${raw(icon('Notifications'))}${n ? html`<span class="badge">${n > 99 ? '99+' : n}</span>` : ''}</button>`;
/** LargeTopBar — 112dp, 큰 제목 */
export const appbarLarge = ({ title, right = '', back = false } = {}) =>
  html`<header class="appbar-large"><div class="row">${back ? html`<button class="icon-btn" data-back aria-label="뒤로" style="margin-right:auto">${raw(icon('ArrowBack'))}</button>` : ''}${right}</div><div class="title" style="margin-top:-56px">${title}</div></header>`;

/** PrimaryButton(56, r16). opts: act, go, params, hero, neutral, disabled, loading, cls, style, data */
export function btn(label, o = {}) {
  return html`<button class="${cx('btn', o.hero && 'hero', o.neutral && 'neutral', o.loading && 'loading', o.cls)}" ${o.act ? raw(`data-act="${o.act}"`) : ''} ${goAttrs(o.go, o.params)} ${attrs(o.data)} ${o.disabled ? raw('disabled') : ''} ${o.style ? raw(`style="${o.style}"`) : ''}>${o.loading ? html`<span class="spin"></span>` : label}</button>`;
}
export const textBtn = (label, o = {}) => html`<button class="${cx('btn-text', o.cls)}" ${o.act ? raw(`data-act="${o.act}"`) : ''} ${goAttrs(o.go, o.params)} ${attrs(o.data)}>${label}</button>`;
/** BottomCta — 화면 아래 고정 버튼 영역(12/16/8) */
export const cta = (inner, o = {}) => html`<div class="${cx('cta', o.bg && 'on-bg')}" ${o.style ? raw(`style="${o.style}"`) : ''}>${inner}</div>`;

/** StatusTag — tone: primary | success | warning | error | (회색) */
export const tag = (text, tone = '', cls = '') => html`<span class="${cx('tag', tone, cls)}">${text}</span>`;

/** 카드 그림. size 44(썸네일) · 88 · 'full'(CardArt) */
export function cardImg(card, size = 44, dim = false) {
  if (!card) return '';
  const src = card.img ? `img/cards/${card.img}.webp` : null;
  if (size === 'full') return html`<div class="card-art" style="${src ? '' : `background:${card.color}`}">${src ? html`<img src="${src}" alt="">` : ''}</div>`;
  return html`<span class="${cx('card-thumb', size === 88 && 'w88', dim && 'dim')}" style="${src ? '' : `background:${card.color}`}">${src ? html`<img src="${src}" alt="">` : ''}</span>`;
}
/** 카드사 표시(색 칩) */
export const issuer = (card, lg = false) => html`<span class="${cx('issuer', lg && 'lg')}" style="background:${card.color};color:${card.ink || '#fff'}">${card.short || card.issuer.replace('카드', '')}</span>`;

/** CharacterImage — pose: happy wave card coins alert done chart safe joy pay thumbsup, size: s(64) m(96) l(128) */
const POSE = { joy: 'joy_3' };
export const yamu = (pose, size = 'm', cls = 'enter') => html`<img class="${cx('yamu', size, cls)}" src="img/yamu/${POSE[pose] || pose}.webp" alt="">`;
export const yamuCircle = pose => html`<span class="yamu-circle"><img src="img/yamu/${POSE[pose] || pose}.webp" alt=""></span>`;

/** 금액 — 숫자와 작은 '원' */
export const money = (n, cls = '') => html`<span class="${cx('amount', cls)}">${won(n)}<span class="u">원</span></span>`;

/** NumberKeypad. mode 'pin'(재배열 · 지움) | 'amount'(00 · 0 · 지움). order: 핀 숫자 순서(10개) */
export function keypad({ mode = 'amount', order = null, grey = false, act = 'key' } = {}) {
  const k = (key, label, cls = '') => html`<button class="${cx('key', cls)}" data-act="${act}" data-key="${key}" aria-label="${key === 'del' ? '지우기' : key === 'shuffle' ? '재배열' : label}">${label}</button>`;
  const del = k('del', raw(icon('Backspace')));
  let rows;
  if (mode === 'pin') {
    const d = order || [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
    rows = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].map(r => r.map(n => k(String(n), String(n))));
    rows.push([k('shuffle', '재배열', 'small'), k(String(d[9]), String(d[9])), del]);
  } else {
    rows = [[1, 2, 3], [4, 5, 6], [7, 8, 9]].map(r => r.map(n => k(String(n), String(n))));
    rows.push([k('00', '00'), k('0', '0'), del]);
  }
  return html`<div class="${cx('keypad', grey && 'grey')}">${rows.map(r => html`<div class="krow">${r}</div>`)}</div>`;
}
/** 숫자 섞기(핀 키패드 재배열) */
export const shuffled = () => { const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** PinDots — 14dp, 사이 16 */
export const pinDots = (len, filled, { error = false, shake = false } = {}) =>
  html`<div class="${cx('pin-dots', error && 'error', shake && 'shake')}" aria-label="${filled}자리 입력">${Array.from({ length: len }, (_, i) => html`<i class="${i < filled ? 'on' : ''}"></i>`)}</div>`;

/** PerformanceGauge — ratio 0~1, recent(최근 더해진 몫)은 옅게 */
export const gauge = (ratio, { done = false, thin = false, recent = 0 } = {}) =>
  html`<div class="${cx('gauge', done && 'done', thin && 'thin')}"><i style="width:${Math.min(100, Math.max(0, ratio * 100))}%"></i>${recent ? html`<i class="recent" style="left:${Math.max(0, (ratio - recent) * 100)}%;width:${recent * 100}%"></i>` : ''}</div>`;

/** YamuSwitch 52×32 */
export const sw = (on, act, data = {}) => html`<button class="${cx('switch', on && 'on')}" role="switch" aria-checked="${on}" data-act="${act}" ${attrs(data)}></button>`;
/** RoundCheckbox 22 */
export const check = (on, partial = false) => html`<span class="${cx('check', on && 'on', partial && 'partial')}">${raw(icon('Check', 16))}</span>`;
/** Segmented 40 */
export const seg = (items, value, act) => html`<div class="seg" role="tablist">${items.map(([v, label]) => html`<button class="${v === value ? 'on' : ''}" data-act="${act}" data-v="${v}" role="tab" aria-selected="${v === value}">${label}</button>`)}</div>`;
/** YamuTabs 48 + 밑줄 */
export const tabs = (items, value, act) => html`<div class="tabs" role="tablist">${items.map(([v, label]) => html`<button class="${v === value ? 'on' : ''}" data-act="${act}" data-v="${v}" role="tab" aria-selected="${v === value}">${label}</button>`)}</div>`;
/** Chip 34 */
export const chip = (label, on, act, data = {}) => html`<button class="${cx('chip', on && 'on')}" data-act="${act}" ${attrs(data)}>${label}</button>`;

/** YamuTextField — 테두리 56, 라벨은 테두리 위. input은 실제로 입력됨 */
export function field({ label, value = '', placeholder = '', name = '', type = 'text', focus = false, error = '', help = '', inputmode = null, maxlength = null, trail = '', readonly = false, act = null } = {}) {
  return html`<label class="${cx('tf', focus && 'focus', error && 'error')}" ${act ? raw(`data-act="${act}"`) : ''}><span class="box"><input name="${name}" type="${type}" value="${value}" placeholder="${placeholder}" ${inputmode ? raw(`inputmode="${inputmode}"`) : ''} ${maxlength ? raw(`maxlength="${maxlength}"`) : ''} ${readonly ? raw('readonly') : ''} autocomplete="off">${trail}</span>${label ? html`<span class="label">${label}</span>` : ''}${error || help ? html`<div class="help">${error || help}</div>` : ''}</label>`;
}

/** StartStepper — 3dp 막대 + '1/3 약관 동의' */
export const stepper = (step, total, label) =>
  html`<div class="stepper"><div class="bars">${Array.from({ length: total }, (_, i) => html`<i class="${i < step ? 'on' : ''}"></i>`)}</div><div class="label"><b>${step}/${total}</b> ${label}</div></div>`;

/** 목록 줄 */
export function row({ lead = '', title, sub = '', trail = '', chev = false, go, params, act, data, cls = '', dense = false } = {}) {
  const tap = go || act;
  return html`<div class="${cx('list-row', tap && 'tap', dense && 'dense', cls)}" ${act ? raw(`data-act="${act}"`) : ''} ${goAttrs(go, params)} ${attrs(data)}>${lead}<div class="main"><div class="ttl">${title}</div>${sub ? html`<div class="sub">${sub}</div>` : ''}</div>${trail || chev ? html`<div class="trail">${trail}${chev ? raw(icon('ChevronRight', 24, 'chev')) : ''}</div>` : ''}</div>`;
}
/** 이름 · 값 한 줄 */
export const kv = (k, v, o = {}) => html`<div class="${cx('kv', o.sm && 'sm', (o.act || o.go) && 'tap', o.cls)}" ${o.act ? raw(`data-act="${o.act}"`) : ''} ${goAttrs(o.go, o.params)}><div class="k">${k}</div><div class="v" ${o.vstyle ? raw(`style="${o.vstyle}"`) : ''}>${v}</div>${o.chev ? raw(icon('ChevronRight', 20, 'c3')) : ''}</div>`;

/** 펼치기 · 접기 */
export const expand = (open, act, more = '자세히', less = '접기') => html`<button class="${cx('expand', open && 'open')}" data-act="${act}" aria-expanded="${open}">${open ? less : more}${raw(icon('ExpandMore', 16))}</button>`;
/** 자세히 › */
export const detailLink = (label, go, params) => html`<button class="detail-link" ${goAttrs(go, params)}>${label}${raw(icon('ChevronRight', 18))}</button>`;

export { icon, logo };
