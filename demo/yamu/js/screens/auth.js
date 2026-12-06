// 시작 · 가입 — 원본 feature/auth(SplashRoute · WelcomeAndTerms · TermDoc · SignupFlow · PinAndUnlock · NewPinEntry)
// A-01 첫 화면 → A-04 약관 → A-05 본인인증 → C-01 계좌 고르기 → C-02 1원 인증 → A-06 간편 비밀번호 → A-07 가입 완료
// 계좌 · 카드 연결 화면(link.js)도 여기 공통 조각(단계 막대 · 입력 칸 · 문자 알림 · 숫자 키보드)을 씁니다.
import { route, html, raw, cx, nav, snack, ui } from '../core.js';
import { appbar, btn, textBtn, cta, keypad, pinDots, check, seg, yamu, icon, logo } from '../ui.js';
import * as store from '../store.js';
import * as A from '../data/auth.js';
const { signup } = A;

const G = '시작·가입';

// ───────────────────────── 공통 조각 ─────────────────────────

/** StartStepper — 이름이 있으면 '2/4 본인인증'(단계 숫자만 파랑, 위 4), 없으면 막대만(아래 8) */
export function steps(step, total, label) {
  return html`<div class="${cx('stepper', !label && 'bare')}"><div class="bars">${Array.from({ length: total }, (_, i) => html`<i class="${i < step ? 'on' : ''}"></i>`)}</div>${label ? html`<div class="label"><b>${step}</b>/${total} ${label}</div>` : ''}</div>`;
}
/** 앱 바 + 단계 막대(FlowScreen 머리) */
export function top(title, { back = true, backAct = null, step = null } = {}) {
  return html`<div class="au-top">${appbar({ title, back, backAct })}${step ? steps(...step) : ''}</div>`;
}

/** YamuTextField — 아래 안내 줄을 늘 두어 오류 · 글자 수를 그 자리에서 바꿉니다 */
export function tf({ label, name, value = '', placeholder = '', inputmode = null, maxlength = null, error = '', help = '', focus = false, hint = null }) {
  return html`<label class="${cx('tf au-tf', focus && 'focus', error && 'error')}" data-f="${name}"><span class="box"><input name="${name}" value="${value}" placeholder="${placeholder}" ${inputmode ? raw(`inputmode="${inputmode}"`) : ''} ${maxlength ? raw(`maxlength="${maxlength}"`) : ''} ${hint ? html`title="${hint}"` : ''} autocomplete="off" spellcheck="false"></span><span class="label">${label}</span><div class="help" data-help="${help}">${error || help}</div></label>`;
}
/** 칸 하나의 오류 · 안내 줄만 바꾸기 */
export function setField(s, name, { error = '', help } = {}) {
  const el = s.q(`.tf[data-f="${name}"]`);
  if (!el) return;
  const h = el.querySelector('.help');
  if (help !== undefined) h.dataset.help = help;
  el.classList.toggle('error', !!error);
  h.textContent = error || h.dataset.help || '';
}
/**
 * 입력 칸 잇기 — on.<name>(input) 입력마다, on.enter(name) 엔터. 다시 그린 뒤에도 커서가 있던 칸에 남게 합니다
 */
export function bindInputs(s, on = {}) {
  s.qa('.au-tf input').forEach(inp => {
    const box = inp.closest('.tf');
    inp.addEventListener('focus', () => { box.classList.add('focus'); s.state.focus = inp.name; on.focus?.(inp.name); });
    inp.addEventListener('blur', () => { if (!inp.isConnected) return; box.classList.remove('focus'); if (s.state.focus === inp.name) s.state.focus = null; });
    inp.addEventListener('input', () => on[inp.name]?.(inp));
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); on.enter ? on.enter(inp.name) : inp.blur(); } });
  });
  const f = s.state.focus && s.q(`.au-tf input[name="${s.state.focus}"]`);
  if (f) {
    f.closest('.tf').classList.add('focus');
    if (!ui.still) { f.focus({ preventScroll: true }); const n = f.value.length; try { f.setSelectionRange(n, n); } catch { /* 숫자 칸 */ } }
  }
}
/** 숫자만 · 최대 n자리 */
export const digits = (v, n) => v.replace(/\D/g, '').slice(0, n);

/** 문자 알림(SmsBanner) — 위에서 내려오고, 누르면 숫자를 채움 */
export function smsBanner(s, act = 'fill') {
  const t = s.state.banner;
  if (!t) return '';
  return html`<div class="${cx('au-sms', s.state.bannerSeen && 'seen')}" data-act="${act}" role="button" aria-label="숫자 채우기"><div class="t-body-s c3">메시지 · 지금</div><div class="t-body-m c1">${t}</div></div>`;
}
/** 문자 알림 띄우기(ms 뒤 저절로 닫힘, null이면 누를 때까지) */
export function showBanner(s, text, ms = 6_000) {
  s.state.banner = text; s.state.bannerSeen = false;
  if (s.bannerTimer) s.clear(s.bannerTimer);
  s.bannerTimer = ms ? s.after(ms, () => hideBanner(s)) : null;
}
/** 문자 알림 걷기 — 위로 올라가며 사라짐 */
export function hideBanner(s) {
  if (s.bannerTimer) { s.clear(s.bannerTimer); s.bannerTimer = null; }
  s.state.banner = null;
  const el = s.q('.au-sms');
  if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 260); }
}

/** CodeBoxes — 칸마다 한 자리(44×52). 다음에 넣을 칸은 파란 테두리, 틀리면 모두 빨간 테두리 */
export function codeBoxes(value, len, { error = false, label = '' } = {}) {
  return html`<div class="au-code" data-act="codeFocus" role="textbox" aria-label="${label}">${Array.from({ length: len }, (_, i) => html`<i class="${error ? 'err' : i === value.length ? 'on' : ''}">${value[i] || ''}</i>`)}</div>`;
}

/** 휴대폰 숫자 키보드(Gboard 숫자 자판) — 인증번호 · 1원 숫자 칸을 누르면 올라옵니다. 키보드 숫자 · 지움도 이 키로 받습니다 */
const IME_BAR = [
  '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="2.4"/><rect x="13" y="3" width="8" height="8" rx="2.4"/><rect x="3" y="13" width="8" height="8" rx="2.4"/><rect x="13" y="13" width="8" height="8" rx="2.4"/></svg>',
  '<svg viewBox="0 0 24 24" class="dim"><path d="M5 3h14a2 2 0 0 1 2 2v9l-7 7H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 2v14h8v-3a3 3 0 0 1 3-3h3V5Zm5 4.5a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0Zm6 0a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 0 1 2.4 0ZM8 13.5c1 1.4 2.4 2 4 2v1.8c-2.2 0-4-.9-5.4-2.7Z"/></svg>',
  '<svg viewBox="0 0 28 24" class="dim"><text x="14" y="17" text-anchor="middle" font-size="12" font-weight="800" font-family="Arial, sans-serif" letter-spacing=".5">GIF</text></svg>',
  '<svg viewBox="0 0 24 24"><path d="M9 2h6a1 1 0 0 1 1 1v1h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V3a1 1 0 0 1 1-1Zm0 2v2h6V4ZM6 6v14h12V6h-2v2H8V6Zm2 4h8v1.8H8Zm0 3.5h8v1.8H8Zm0 3.5h5v1.8H8Z"/></svg>',
  '<svg viewBox="0 -960 960 960"><path d="M433-80q-27 0-46.5-18T363-142l-9-66q-13-5-24.5-12T307-235l-62 26q-25 11-50 2t-39-32l-47-82q-14-23-8-49t27-43l53-40q-1-7-1-13.5v-27q0-6.5 1-13.5l-53-40q-21-17-27-43t8-49l47-82q14-23 39-32t50 2l62 26q11-8 23-15t24-12l9-66q4-26 23.5-44t46.5-18h94q27 0 46.5 18t23.5 44l9 66q13 5 24.5 12t22.5 15l62-26q25-11 50-2t39 32l47 82q14 23 8 49t-27 43l-53 40q1 7 1 13.5v27q0 6.5-2 13.5l53 40q21 17 27 43t-8 49l-48 82q-14 23-39 32t-50-2l-60-26q-11 8-23 15t-24 12l-9 66q-4 26-23.5 44T527-80h-94Zm49-260q58 0 99-41t41-99q0-58-41-99t-99-41q-59 0-99.5 41T342-480q0 58 40.5 99t99.5 41Z"/></svg>',
  '<svg viewBox="0 0 24 24"><path d="M12 2.5C6.8 2.5 2.5 6.6 2.5 11.8c0 5 4.1 9.7 9 9.7 1.4 0 2.2-.9 2.2-2 0-.6-.2-1-.5-1.4-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6h1.9c3 0 5.2-2.4 5.2-5.3 0-4.4-4.2-7.6-9.5-7.6Zm0 2c4.4 0 7.5 2.6 7.5 5.6 0 1.8-1.4 3.3-3.2 3.3h-1.9c-2 0-3.6 1.6-3.6 3.6 0 .8.3 1.5.7 2l.1.2c-.1.2-.2.3-.4.3-3.8 0-7-3.8-7-7.7C4.5 7.8 7.8 4.5 12 4.5ZM7 11a1.4 1.4 0 1 0 0 2.8A1.4 1.4 0 0 0 7 11Zm2.6-3.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.8 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8ZM17 11a1.4 1.4 0 1 0 0 2.8A1.4 1.4 0 0 0 17 11Z"/></svg>',
  '<svg viewBox="0 0 24 24" class="dim"><path d="M12 3a3 3 0 0 1 3 3v4.2l-6-6A3 3 0 0 1 12 3ZM3.3 3.3l17.4 17.4-1.4 1.4-4.1-4.1c-.7.4-1.4.7-2.2.8V22h-2v-3.2A7 7 0 0 1 5 12h2a5 5 0 0 0 6.6 4.7l-1.5-1.5A3 3 0 0 1 9 12v-1.6L1.9 4.7ZM17 12h2c0 1.1-.3 2.2-.7 3.2l-1.5-1.5c.1-.5.2-1.1.2-1.7Z"/></svg>',
];
export function ime() {
  const k = (key, label, cls = '') => html`<button class="${cx('key', cls)}" data-act="ime" data-key="${key}" aria-label="${key === 'del' ? '지우기' : key === 'ok' ? '완료' : label}">${label}</button>`;
  return html`<div class="keypad au-ime" aria-label="숫자 키보드">
    <div class="au-ime-bar" aria-hidden="true">${IME_BAR.map(raw)}</div>
    <div class="au-ime-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => k(String(n), String(n)))}${k('del', raw(icon('Backspace')), 'fn')}${k('0', '0')}${k('ok', raw(icon('Check')), 'fn')}</div>
    <div class="au-ime-nav"><button data-act="imeHide" aria-label="키보드 닫기">${raw(icon('ExpandMore'))}</button><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.9 6h-2.9a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8ZM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.4 1.1-2.8 1.9-4ZM4.3 14a8.2 8.2 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4Zm.8 2h3a15.7 15.7 0 0 0 1.3 3.6A8 8 0 0 1 5.1 16ZM8 8H5.1a8 8 0 0 1 4.3-3.6C8.8 5.5 8.3 6.7 8 8Zm4 12c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4Zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4Zm.3 5.6c.6-1.1 1.1-2.3 1.4-3.6h2.9a8 8 0 0 1-4.3 3.6Zm1.7-5.6a16.5 16.5 0 0 0 0-4h3.4a8.2 8.2 0 0 1 0 4Z"/></svg></div>
  </div>`;
}
/** 숫자 키보드 올리기 · 내리기 — 화면 아래 버튼이 키보드 위로 올라감 */
export function setIme(s, on) {
  s.state.ime = !!on;
  s.el.classList.toggle('au-ime-on', !!on);
  if (on) document.activeElement?.blur?.();
}
/** 키 하나로 숫자 칸 고치기 */
export const typeKey = (v, key, len) => key === 'del' ? v.slice(0, -1) : /^\d$/.test(key) && v.length < len ? v + key : v;

/** m:ss */
export const mmss = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
/** 보낸 뒤 지난 초 */
export const since = at => Math.max(0, Math.floor((Date.now() - at) / 1000));

/** PinBody — 제목 · 보조(틀리면 빨간 문장) · 점 6개. start = 왼쪽 정렬(만들기) */
export function pinBody({ title, sub, filled, error = null, shake = false, start = false, topGap = 32 }) {
  return html`<div class="${cx('au-pin', start && 'start')}" style="padding-top:${topGap}px">
    <h1 class="t-headline-s au-pre">${title}</h1>
    <p class="${cx('t-body-m au-pin-sub', error ? 'ce' : 'c2')}" aria-live="polite">${error || sub}</p>
    ${pinDots(6, filled, { error: !!error && filled === 0, shake })}
  </div>`;
}

/** 가운데 캐릭터 메시지(CenteredMessage) — 위 72 · 캐릭터 L · 32 · 제목 · 8 · 보조 */
const centered = (pose, title, sub, cls = 'enter') => html`<div class="body au-center">
  ${yamu(pose, 'l', cls)}
  <h1 class="t-headline-s">${title}</h1>
  <p class="t-body-m c2">${sub}</p>
</div>`;

// ───────────────────────── 시작 ─────────────────────────

route('splash', {
  label: '시작 화면', graph: 'out', white: true,
  view: () => html`<div class="au-splash">${raw(logo(28))}</div>`,
  mounted(s) { s.after(ui.still ? 0 : 900, () => nav.reset('welcome')); },
});

/** A-01 — 첫 화면에 오면 이전 가입 진행은 버립니다 */
route('welcome', {
  id: 'A-01', label: '시작', group: G, graph: 'out', white: true,
  setup() { A.resetSignup(); },
  resume(s) { A.resetSignup(); },
  view: () => html`
    ${appbar({ back: false, logo: true })}
    <div class="body au-welcome">
      ${yamu('happy', 'l')}
      <h1 class="t-headline-s au-pre">${'결제는 간편하게,\n소비는 야무지게'}</h1>
      <p class="t-body-m c2">카드 혜택·실적·잔고를 한 번에 챙겨요</p>
    </div>
    ${cta(html`${btn('시작하기', { go: 'terms' })}<div class="gap8"></div>${btn('로그인', { neutral: true, go: 'login' })}`)}`,
});

/** A-03 로그인 — 이 폰에 등록된 기기가 있을 때(시연: 간편 비밀번호 135790 · 방금 만든 비밀번호) */
route('login', {
  label: '로그인', graph: 'out', white: true, under: 'welcome',
  setup(s) { Object.assign(s.state, { order: shuffleOrder(), input: '', error: null, shake: false, left: 5, holding: false }); },
  view: s => html`
    <header class="appbar au-logo-c">${raw(logo(16))}</header>
    <div class="body" data-part="pin">${pinBody({ title: `${store.user.name}님, 다시 만나 반가워요`, sub: '간편 비밀번호 6자리를 입력해 주세요', filled: s.state.input.length, error: s.state.error, shake: s.state.shake })}</div>
    <div class="au-kp">${keypad({ mode: 'pin', order: s.state.order })}</div>`,
  rendered(s) { s.state.shake = false; },
  act: {
    key(s, el) {
      const st = s.state, k = el.dataset.key;
      if (st.holding || st.left <= 0) return;
      if (k === 'shuffle') { st.order = shuffleOrder(); return s.render(); }
      st.input = typeKey(st.input, k, 6); st.error = null;
      repaintPin(s, () => pinBody({ title: `${store.user.name}님, 다시 만나 반가워요`, sub: '간편 비밀번호 6자리를 입력해 주세요', filled: st.input.length, error: st.error, shake: st.shake }));
      if (st.input.length < 6) return;
      st.holding = true;
      s.after(250, () => {
        st.holding = false;
        if (st.input === store.user.pin || (signup.pin && st.input === signup.pin)) { store.session.signedUp = true; nav.reset('home'); return; }
        st.left -= 1; st.input = ''; st.shake = true; st.order = shuffleOrder();
        st.error = st.left > 0 ? `간편 비밀번호가 맞지 않아요 · ${st.left}번 더 틀리면 30분 동안 잠겨요` : '5번 틀려서 잠겼어요 · 30분 뒤에 다시 시도해 주세요';
        s.render();
      });
    },
  },
});
const shuffleOrder = () => { const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** 점 · 문장만 다시 그림(키패드는 그대로 — 누른 키 물결이 끊기지 않게) */
function repaintPin(s, body) {
  const host = s.q('[data-part="pin"]');
  if (!host) return s.render();
  host.innerHTML = String(body());
  s.state.shake = false;
}

// ───────────────────────── A-04 약관 ─────────────────────────

const terms = {
  label: '약관 동의', group: G, graph: 'out', white: true, under: 'welcome',
  view(s) {
    const t = signup.terms;
    const all = t.every(Boolean), any = t.some(Boolean);
    const allRequired = A.TERMS.every((x, i) => !x.required || t[i]);
    const row = (i, x) => html`<div class="au-term">
      <button class="au-term-hit" data-act="toggle" data-i="${i}" role="checkbox" aria-checked="${String(!!t[i])}">${check(t[i])}<span class="t-body-l">${x.title}</span></button>
      ${x.doc ? html`<button class="icon-btn au-term-doc" data-act="doc" data-doc="${x.doc}" aria-label="${x.title} 전문 보기">${raw(icon('ChevronRight'))}</button>` : ''}
    </div>`;
    return html`
      ${top('회원가입', { step: [1, A.SIGNUP_STEPS, '약관 동의'] })}
      <div class="body au-pad">
        <div class="gap20"></div>
        <h1 class="t-headline-s">약관에 동의해 주세요</h1>
        <div class="gap8"></div>
        <p class="t-body-m c2">꼭 필요한 것만 받아요</p>
        <div class="gap12"></div>
        <div class="au-term all"><button class="au-term-hit" data-act="toggleAll" role="checkbox" aria-checked="${all ? 'true' : any ? 'mixed' : 'false'}">${check(all, !all && any)}<span class="t-title-m">모두 동의</span></button></div>
        <div class="divider au-term-line"></div>
        ${[[true, '필수'], [false, '선택']].map(([req, name]) => html`<div class="au-sec">${name}</div>${A.TERMS.map((x, i) => x.required === req ? row(i, x) : '')}`)}
        <div class="gap24"></div>
      </div>
      ${cta(btn('동의하고 계속', { act: 'agree', disabled: !allRequired }))}`;
  },
  act: {
    toggle(s, el) { const i = +el.dataset.i; signup.terms[i] = !signup.terms[i]; s.render(); },
    toggleAll(s) { const v = !signup.terms.every(Boolean); signup.terms = signup.terms.map(() => v); s.render(); },
    doc(s, el) { nav.go('termDoc', { doc: el.dataset.doc }); },
    agree() { signup.termsAgreed = true; nav.go('identity'); },
  },
};
route('terms', { ...terms, id: 'A-04' });
route('termsChecked', { ...terms, id: 'A-04c', label: '약관 동의 · 체크', setup() { signup.terms = signup.terms.map(() => true); } });

/** A-04a 약관 전문 — 읽기만. 돌아가도 체크는 그대로 */
route('termDoc', {
  label: '약관 전문', graph: 'out', white: true, under: 'terms', demo: { doc: 'SERVICE' },
  view(s) {
    const d = A.TERM_DOCS[s.params.doc] || A.TERM_DOCS.SERVICE;
    return html`
      ${appbar({ title: d.title })}
      <div class="body au-pad au-doc">
        <div class="gap20"></div>
        ${A.termBlocks(d.text).map((b, i) => b.heading
          ? html`<h2 class="${cx('t-title-s', i === 0 && 'first')}">${b.text}</h2>`
          : html`<p class="t-body-m c2 au-pre">${b.text}</p>`)}
        <div class="gap24"></div>
      </div>`;
  },
});

// ───────────────────────── A-05 본인인증 ─────────────────────────

const NOT_FOUND = '입력한 정보로는 가입할 수 없어요 · 등록된 이름 · 생년월일 · 번호인지 확인해 주세요';
const RECOVERY_PHONE = '01099998888';

const identity = {
  label: '본인 인증', group: G, graph: 'out', white: true, under: 'terms',
  setup(s) {
    const p = s.params;
    if (p.draft) Object.assign(signup.draft, p.draft);
    Object.assign(s.state, { showErrors: false, sent: null, code: '', codeError: false, error: null, sending: false, confirming: false, ime: false, focus: p.focus || null });
    if (p.sent) {   // 받은 상태로 바로 열기(A-05b)
      s.state.sent = { code: p.sent, at: Date.now() - (p.elapsed || 0) * 1000, tries: 0 };
      s.state.code = p.sent; s.state.ime = true; s.state.scrollEnd = true;
    }
    s.state.notice = signup.notice;
  },
  view(s) {
    const d = signup.draft, st = s.state;
    const e = st.showErrors ? { name: A.valid.name(d.name), birth: A.valid.birth(d.birth), carrier: d.carrier ? null : '통신사를 골라 주세요', phone: A.valid.phone(d.phone) } : {};
    return html`
      ${smsBanner(s)}
      ${top('회원가입', { step: [2, A.SIGNUP_STEPS, '본인인증'] })}
      <div class="body au-pad">
        ${st.notice ? html`<div class="gap16"></div><div class="au-notice au-pre">${st.notice}</div>` : ''}
        <div class="gap20"></div>
        <h1 class="t-headline-s">본인 확인을 할게요</h1>
        <div class="gap8"></div>
        <p class="t-body-m c2 au-pre">${'야무는 시연용으로 미리 등록된 분만 가입할 수 있어요.\n등록된 이름 · 생년월일 · 휴대폰 번호를 넣어 주세요'}</p>
        <div class="gap24"></div>
        ${tf({ label: '이름', name: 'name', value: d.name, placeholder: '김야무', maxlength: 20, error: e.name, focus: st.focus === 'name' })}
        <div class="gap20"></div>
        ${tf({ label: '생년월일', name: 'birth', value: d.birth, placeholder: '19980101', inputmode: 'numeric', help: '숫자 8자리', error: e.birth, focus: st.focus === 'birth' })}
        <div class="gap20"></div>
        <div class="t-body-s c2">통신사</div>
        <div class="gap8"></div>
        ${seg(A.CARRIERS, d.carrier, 'carrier')}
        <div class="au-err t-body-s" data-err="carrier">${e.carrier || ''}</div>
        <div class="gap20"></div>
        ${tf({ label: '휴대폰 번호', name: 'phone', value: d.phone, placeholder: '01012345678', inputmode: 'tel', error: e.phone, focus: st.focus === 'phone' })}
        ${s.part('code')}
        <div class="gap24"></div>
      </div>
      ${s.part('cta')}
      ${st.sent ? ime() : ''}`;
  },
  parts: {
    code(s) {
      const st = s.state;
      let out = '';
      if (signup.verified) {
        out = html`<div class="au-gap28"></div><div class="t-title-m cp">본인인증을 마쳤어요</div><div class="gap4"></div><div class="t-sub c3">칸을 고치면 인증번호를 다시 받아야 해요</div>`;
      } else if (st.sent) {
        const el = since(st.sent.at), left = A.CODE_VALID_SECONDS - el, wait = A.RESEND_AFTER_SECONDS - el;
        out = html`<div class="au-gap28"></div><div class="t-body-s c2">인증번호</div><div class="gap8"></div>
          ${codeBoxes(st.code, 6, { error: st.codeError, label: '인증번호 6자리' })}
          <div class="gap8"></div>
          <div class="au-timer"><span class="${cx('t-sub grow', left > 0 ? 'c3' : 'ce')}">${left > 0 ? `남은 시간 ${mmss(left)}` : '시간이 지났어요 · 다시 받아 주세요'}</span>${wait > 0 ? html`<span class="t-sub c3">${wait}초 뒤 다시 받기</span>` : html`<button class="quiet-link" data-act="send">다시 받기</button>`}</div>`;
      }
      return html`${out}${st.error ? html`<div class="gap16"></div><p class="t-body-m ce">${st.error}</p>` : ''}`;
    },
    cta(s) {
      const st = s.state;
      if (signup.verified) return cta(btn('다음', { act: 'proceed' }));
      if (!st.sent) return cta(btn('인증번호 받기', { act: 'send', loading: st.sending }));
      return cta(btn('확인', { act: 'confirm', disabled: st.code.length !== 6, loading: st.confirming }));
    },
  },
  rendered(s) {
    const st = s.state;
    s.el.classList.toggle('au-ime-on', !!(st.ime && st.sent));
    if (st.banner) st.bannerSeen = true;
    bindInputs(s, {
      name: i => edit(s, 'name', i.value.slice(0, 20)),
      birth: i => { i.value = digits(i.value, 8); edit(s, 'birth', i.value); },
      phone: i => { i.value = digits(i.value, 11); edit(s, 'phone', i.value); },
      focus: () => { if (st.ime) setIme(s, false); },
      enter: name => {
        const next = { name: 'birth', birth: 'phone' }[name];
        if (next) s.q(`input[name="${next}"]`)?.focus();
        else { s.q(`input[name="${name}"]`)?.blur(); s.q('.cta .btn:not(:disabled)')?.click(); }
      },
    });
    if (st.scrollEnd) { st.scrollEnd = false; const b = s.q('.body'); requestAnimationFrame(() => { if (b) b.scrollTop = b.scrollHeight; }); }
  },
  mounted(s) {
    if (!ui.still) s.every(1000, () => { if (s.state.sent && !signup.verified) s.refresh('code'); });
  },
  leave(s) { s.state.banner = null; },
  act: {
    carrier(s, el) { edit(s, 'carrier', el.dataset.v); s.render(); },
    send(s) {
      const st = s.state, d = signup.draft;
      if (st.sending || st.confirming || signup.verified) return;
      if (A.valid.name(d.name) || A.valid.birth(d.birth) || !d.carrier || A.valid.phone(d.phone)) { st.showErrors = true; return s.render(); }
      st.sending = true; st.error = null; s.refresh('cta'); s.refresh('code');
      s.after(500, () => {
        const code = String(100_000 + Math.floor(Math.random() * 900_000));
        Object.assign(st, { sending: false, sent: { code, at: Date.now(), tries: 0 }, code, codeError: false, notice: null, scrollEnd: true });
        signup.notice = null;
        showBanner(s, `[YAMU] 인증번호 [${code}]을 입력해 주세요`);
        st.focus = null; setIme(s, true);
        s.render();
      });
    },
    fill(s) {
      const st = s.state;
      if (st.sent) Object.assign(st, { code: st.sent.code, codeError: false, error: null });
      hideBanner(s); s.refresh('code'); s.refresh('cta');
    },
    codeFocus(s) { if (s.state.sent) setIme(s, true); },
    imeHide(s) { setIme(s, false); },
    ime(s, el) {
      const st = s.state, k = el.dataset.key;
      if (!st.sent || st.confirming) return;
      if (!st.ime) setIme(s, true);
      if (k === 'ok') { if (st.code.length === 6) s.def.act.confirm(s); else setIme(s, false); return; }
      st.code = typeKey(st.code, k, 6); st.codeError = false; st.error = null;
      s.refresh('code'); s.refresh('cta');
    },
    confirm(s) {
      const st = s.state;
      if (signup.verified) return proceed();
      if (!st.sent || st.confirming || st.code.length !== 6) return;
      st.confirming = true; st.error = null; s.refresh('cta');
      s.after(400, () => {
        st.confirming = false;
        const sent = st.sent;
        if (st.code !== sent.code || since(sent.at) > A.CODE_VALID_SECONDS) {
          if (st.code === sent.code || ++sent.tries >= 5) Object.assign(st, { sent: null, code: '', codeError: false, error: '인증번호 시간이 지났어요 · 다시 받아 주세요', ime: false });
          else Object.assign(st, { code: '', codeError: true, error: `인증번호가 맞지 않아요 · ${5 - sent.tries}번 더 넣어 볼 수 있어요` });
          return s.render();
        }
        const phone = signup.draft.phone;
        if (phone === RECOVERY_PHONE) {   // 이미 가입한 번호 — 이 폰 등록(A-08)은 웹에서 로그인으로 잇습니다
          hideBanner(s); nav.reset('login'); snack('이미 가입하셨어요 · 간편 비밀번호로 로그인해 주세요'); return;
        }
        if (phone !== A.SIGNUP_PHONE) { Object.assign(st, { sent: null, code: '', error: NOT_FOUND, ime: false }); return s.render(); }
        Object.assign(signup, { verified: true, name: signup.draft.name.trim(), notice: null, linked: false, accounts: [], primary: null });
        Object.assign(st, { sent: null, code: '', ime: false, notice: null });
        hideBanner(s); s.render();
        proceed();
      });
    },
    proceed() { proceed(); },
  },
};
/** 칸을 고치면 보낸 인증번호 · 마친 인증은 버립니다 */
function edit(s, key, v) {
  const d = signup.draft, st = s.state;
  if (d[key] === v) return;
  d[key] = v;
  const had = st.sent || signup.verified || st.error;
  if (st.sent || signup.verified) { signup.verified = false; Object.assign(st, { sent: null, code: '', codeError: false }); hideBanner(s); setIme(s, false); }
  st.error = null;
  if (st.showErrors) {
    const msg = key === 'carrier' ? null : A.valid[key](v);
    if (key !== 'carrier') setField(s, key, { error: msg });
    else { const c = s.q('[data-err="carrier"]'); if (c) c.textContent = ''; }
  }
  if (had) { s.refresh('code'); s.refresh('cta'); }
}
/** 인증을 마친 뒤 다음 — 1원까지 마쳤으면 간편 비밀번호로 */
function proceed() {
  if (!signup.verified) return;
  nav.go(signup.linked ? 'pinSetup' : 'accountSelect');
}
route('identity', { ...identity, id: 'A-05' });
route('identityFilled', { ...identity, id: 'A-05i', label: '본인 인증 · 입력', demo: { draft: { name: '김야무', birth: '19980101', carrier: 'SKT', phone: '01012345678' }, focus: 'phone' } });
route('identityCode', { ...identity, id: 'A-05b', label: '인증 번호', demo: { draft: { name: '김야무', birth: '19980101', carrier: 'SKT', phone: '01012345678' }, sent: '235088', elapsed: 9 } });

// ───────────────────────── A-06 간편 비밀번호 ─────────────────────────

const PIN_TITLE = '간편 비밀번호 6자리를\n만들어 주세요';
const pinSetup = {
  label: '간편 비밀번호', group: G, graph: 'out', white: true, under: 'identity',
  setup(s) {
    const p = s.params;
    Object.assign(s.state, {
      order: [5, 4, 7, 3, 9, 0, 1, 2, 6, 8], input: p.input || '', confirming: !!p.confirming, first: p.confirming ? '135790' : '',
      error: null, shake: false, holding: false, device: false,
    });
  },
  view(s) {
    const st = s.state;
    if (st.device) {
      return html`${appbar({ title: '회원가입', back: false })}${centered('safe', '이 폰을 등록하고 있어요', '다음부터 이 폰에서 간편 비밀번호로 로그인해요')}`;
    }
    return html`
      ${top('회원가입', { step: [4, A.SIGNUP_STEPS, '간편 비밀번호'] })}
      <div class="body" data-part="pin">${pinPart(s)}</div>
      <div class="au-kp">${keypad({ mode: 'pin', order: st.order, grey: true })}</div>`;
  },
  rendered(s) { s.state.shake = false; },
  back(s) {
    const st = s.state;
    if (st.device) return true;   // 저장한 뒤에는 본인인증까지 빠지지 않게
    if (!st.confirming && !(st.holding && st.first)) return false;
    Object.assign(st, { confirming: false, first: '', input: '', error: null, holding: false });
    s.clear(st.pending);
    s.render();
    return true;
  },
  act: {
    key(s, el) {
      const st = s.state, k = el.dataset.key;
      if (st.holding) return;
      if (k === 'shuffle') { st.order = shuffleOrder(); return s.render(); }
      st.input = typeKey(st.input, k, 6); st.error = null;
      repaintPin(s, () => pinPart(s));
      if (st.input.length === 6) filled(s, st.input);
    },
  },
};
const pinPart = s => {
  const st = s.state;
  return pinBody({ title: st.confirming ? '한 번 더 입력해 주세요' : PIN_TITLE, sub: '앱을 열 때 써요', filled: st.input.length, error: st.error, shake: st.shake, start: true, topGap: 20 });
};
/** 6자리를 채움 — 점 6개를 250ms 보여 준 뒤 확인 단계로, 다르면 처음부터(흔들고 키패드를 새로 섞음) */
function filled(s, pin) {
  const st = s.state;
  const fail = msg => {
    Object.assign(st, { confirming: false, first: '', input: '', error: msg, shake: true, holding: true, order: shuffleOrder() });
    s.render();
    st.pending = s.after(360, () => { st.holding = false; });
  };
  if (!st.confirming) {
    const bad = A.pinError(pin);
    if (bad) return fail(bad);
    st.first = pin; st.holding = true;
    st.pending = s.after(250, () => { Object.assign(st, { confirming: true, input: '', holding: false }); repaintPin(s, () => pinPart(s)); });
    return;
  }
  if (pin !== st.first) return fail('처음 입력과 달라요. 처음부터 다시 만들어 주세요');
  st.holding = true;
  st.pending = s.after(250, () => {
    st.device = true; s.render();
    s.after(ui.still ? 0 : 1100, () => { signup.pin = pin; store.session.signedUp = true; nav.reset('signupDone'); });
  });
}
route('pinSetup', { ...pinSetup, id: 'A-06' });
route('pinSetupTyping', { ...pinSetup, id: 'A-06i', label: '간편 비밀번호 · 입력 중', demo: { input: '135' } });
route('pinSetupConfirm', { ...pinSetup, id: 'A-06b', label: '비밀번호 확인', demo: { confirming: true } });

// ───────────────────────── A-07 가입 완료 ─────────────────────────

route('signupDone', {
  id: 'A-07', label: '가입 완료', group: G, graph: 'out', white: true,
  view: s => html`
    ${centered('joy', `${signup.name || store.user.name}님, 가입을 축하해요!`, '계좌 · 카드 연결은 약 1분이면 끝나요', s.state.popped ? '' : 'pop au-pop-late')}
    ${cta(html`${btn('계좌 · 카드 연결하고 시작하기', { go: 'cardRegister' })}<div class="gap8"></div>${textBtn('나중에 할게요', { act: 'later', cls: 'sm au-wide' })}`)}`,
  rendered(s) { s.state.popped = true; },
  act: { later() { nav.reset('home'); } },
});
