// 계좌 · 카드 연결 — 원본 feature/auth/SignupFlow(계좌 고르기 · 1원) · feature/link(CardRegister · CashflowConfirm · IncomeSheet · FirstAnalysis)
// + 가입 첫날 홈(H-01d, FakeHomeRepository FIRST_DAY). 카드 등록은 원본처럼 한 화면 안에서 단계(번호 → 확인 → 결제 계좌 → 완료)가 바뀝니다.
import { route, routes, html, raw, cx, nav, bump, snack, sheet, dialog, ui } from '../core.js';
import { appbar, btn, textBtn, cta, keypad, check, cardImg, money, kv, row, tag, yamu, icon } from '../ui.js';
import * as store from '../store.js';
import { won, TODAY, md, dayOfMonth } from '../fmt.js';
import * as A from '../data/auth.js';
import { top, tf, setField, bindInputs, digits, smsBanner, showBanner, hideBanner, codeBoxes, ime, setIme, typeKey, mmss, since, pinBody } from './auth.js';
const { signup } = A;

const GL = '계좌·카드연결';

/** 받침에 맞는 을/를 */
const obj = s => s + A.objectParticle(s);
/** 원본 toWon — 음수는 '−' */
const toWon = (n, plus = false) => (n < 0 ? '−' : plus && n > 0 ? '+' : '') + Math.abs(n).toLocaleString('ko-KR');
/** 찾는 중 — 카드 캐릭터 + 한 문장 */
const searching = msg => html`<div class="au-searching">${yamu('card', 'm')}<p class="t-body-l c2">${msg}</p></div>`;
/** 은행 원 — 짧은 글자('KB') */
const bankMark = short => html`<span class="au-bank">${short.slice(0, 2)}</span>`;
/** 고르는 줄(SelectRow) — 은행 원 · 이름 ·끝자리 · 오른쪽 둥근 체크 */
const selRow = ({ act, id, short, title, suffix, sub, on }) => html`<button class="${cx('au-sel', sub && 'two')}" data-act="${act}" data-id="${id}" role="checkbox" aria-checked="${String(!!(on))}">
  <span class="au-slot">${bankMark(short)}</span>
  <span class="au-sel-main"><span class="au-sel-t"><span class="t-title-m ellipsis">${title}</span>${suffix ? html`<span class="t-body-m c3">${suffix}</span>` : ''}</span>${sub ? html`<span class="t-sub c3">${sub}</span>` : ''}</span>
  ${check(on)}
</button>`;
/** 가입 단계를 마치고 앱으로 — 카드를 등록했으면 가입 첫날 홈, 아니면 홈 */
function finishOnboarding() { nav.reset(signup.cards.length ? 'homeFirstDay' : 'home'); }

// ───────────────────────── C-01 계좌 고르기 ─────────────────────────

route('accountSelect', {
  id: 'C-01', label: '계좌 선택', group: GL, graph: 'out', white: true, under: 'identity', demo: { pick: ['kb'] },
  setup(s) {
    const pick = s.params.pick;
    if (pick) signup.verified = true;
    Object.assign(s.state, { loading: !pick, selected: pick ? [...pick] : [], primary: pick?.[0] || null, sending: false, error: null });
  },
  mounted(s) { if (s.state.loading) s.after(400, () => s.set({ loading: false })); },
  view(s) {
    const st = s.state;
    const many = st.selected.length > 1;
    return html`
      ${top('회원가입', { step: [3, A.SIGNUP_STEPS, '계좌 연결'] })}
      <div class="body au-pad">
        <div class="gap20"></div>
        <h1 class="t-headline-s">연결할 계좌를 골라 주세요</h1>
        <div class="gap8"></div>
        <p class="t-body-m c2">고른 계좌 중 대표 계좌로 1원을 보내 내 계좌인지 확인해요</p>
        <div class="gap16"></div>
        ${st.loading ? searching('내 명의 계좌를 찾고 있어요') : html`
          ${A.CANDIDATES.map(c => selRow({ act: 'toggle', id: c.id, short: c.short, title: c.name, suffix: `·${c.last4}`, sub: c.id === st.primary && many ? '대표 계좌 · 1원을 받아요' : null, on: st.selected.includes(c.id) }))}
          ${many ? html`<div class="gap24"></div><div class="t-title-m">1원 받을 대표 계좌</div><div class="gap4"></div><div class="t-sub c3">1원은 대표 계좌 한 곳으로만 보내요</div>
            ${st.selected.map(id => A.candidate(id)).map(c => html`<button class="au-radio-row" data-act="primary" data-id="${c.id}" role="radio" aria-checked="${String(!!(c.id === st.primary))}">
              <span class="au-slot">${bankMark(c.short)}</span><span class="t-title-m grow">${c.name} ·${c.last4}</span><i class="${cx('au-radio', c.id === st.primary && 'on')}"></i></button>`)}` : ''}
          ${st.error ? html`<div class="gap16"></div><p class="t-body-m ce">${st.error}</p>` : ''}`}
        <div class="gap24"></div>
      </div>
      ${cta(btn('1원 보내기', { act: 'send', disabled: !st.primary, loading: st.sending }))}`;
  },
  act: {
    toggle(s, el) {
      const st = s.state, id = el.dataset.id;
      if (st.sending) return;
      st.selected = st.selected.includes(id) ? st.selected.filter(x => x !== id) : [...st.selected, id];
      st.primary = st.selected.includes(st.primary) ? st.primary : st.selected[0] || null;
      st.error = null; s.render();
    },
    primary(s, el) { if (s.state.selected.includes(el.dataset.id)) s.set({ primary: el.dataset.id }); },
    send(s) {
      const st = s.state;
      if (!st.primary || st.sending) return;
      st.sending = true; s.render();
      s.after(500, () => {
        st.sending = false;
        Object.assign(signup, { accounts: [...st.selected], primary: st.primary, oneWonAt: Date.now(), oneWonTries: 0 });
        s.render();
        nav.go('oneWon');
      });
    },
  },
});

// ───────────────────────── C-02 1원 인증 ─────────────────────────

const oneWonBanner = () => `[${A.candidate(signup.primary || 'kb').bank}] 입금 1원 YAMU${A.ONE_WON_CODE}`;
const oneWon = {
  label: '1원 인증', group: GL, graph: 'out', white: true, under: 'accountSelect',
  setup(s) {
    const p = s.params;
    if (p.elapsed != null) Object.assign(signup, { verified: true, accounts: signup.accounts.length ? signup.accounts : ['kb'], primary: signup.primary || 'kb', oneWonAt: Date.now() - p.elapsed * 1000, oneWonTries: 0 });
    if (!signup.oneWonAt) signup.oneWonAt = Date.now();
    Object.assign(s.state, { code: p.code || '', codeError: false, error: null, needResend: false, confirming: false, resending: false, ime: true });
    if (!p.code) showBanner(s, oneWonBanner(), null);   // 1원 알림은 저절로 닫지 않음
  },
  view(s) {
    const c = A.candidate(signup.primary || 'kb');
    return html`
      ${smsBanner(s)}
      ${top('회원가입', { step: [3, A.SIGNUP_STEPS, '계좌 연결'] })}
      <div class="body au-pad">
        <div class="gap20"></div>
        <h1 class="t-headline-s au-pre">${`${c.bank} ·${c.last4} 계좌로\n1원을 보냈어요`}</h1>
        <div class="gap8"></div>
        <p class="t-body-m c2">입금자명 YAMU 뒤 숫자 4자리를 넣어 주세요</p>
        <div class="au-gap28"></div>
        ${s.part('code')}
        <div class="gap24"></div>
      </div>
      ${s.part('cta')}
      ${ime()}`;
  },
  parts: {
    code(s) {
      const st = s.state;
      const el = since(signup.oneWonAt), left = A.ONE_WON_VALID_SECONDS - el, wait = A.RESEND_AFTER_SECONDS - el;
      return html`${codeBoxes(st.code, 4, { error: st.codeError, label: '입금자명 숫자 4자리' })}
        <div class="gap8"></div>
        <div class="au-timer"><span class="${cx('t-sub grow', left > 0 ? 'c3' : 'ce')}">${st.needResend ? '' : left > 0 ? `남은 시간 ${mmss(left)}` : '시간이 지났어요 · 1원을 다시 받아 주세요'}</span>${wait > 0 ? html`<span class="t-sub c3">${wait}초 뒤 다시 받기</span>` : html`<button class="quiet-link" data-act="resend">${st.resending ? '보내고 있어요…' : '1원 다시 받기'}</button>`}</div>
        ${st.error ? html`<div class="gap16"></div><p class="t-body-m ce">${st.error}</p>` : ''}`;
    },
    cta(s) {
      const st = s.state;
      return cta(btn('확인', { act: 'confirm', disabled: st.code.length !== 4 || st.needResend, loading: st.confirming }));
    },
  },
  rendered(s) {
    s.el.classList.toggle('au-ime-on', !!s.state.ime);
    if (s.state.banner) s.state.bannerSeen = true;
  },
  mounted(s) { if (!ui.still) s.every(1000, () => s.refresh('code')); },
  act: {
    fill(s) { Object.assign(s.state, { code: A.ONE_WON_CODE, codeError: false, error: null }); hideBanner(s); s.refresh('code'); s.refresh('cta'); },
    codeFocus(s) { setIme(s, true); },
    imeHide(s) { setIme(s, false); },
    ime(s, el) {
      const st = s.state, k = el.dataset.key;
      if (st.confirming) return;
      if (!st.ime) setIme(s, true);
      if (k === 'ok') { if (st.code.length === 4) s.def.act.confirm(s); else setIme(s, false); return; }
      st.code = typeKey(st.code, k, 4); st.codeError = false; st.error = null;
      s.refresh('code'); s.refresh('cta');
    },
    resend(s) {
      const st = s.state;
      if (st.resending || st.confirming) return;
      st.resending = true; s.refresh('code');
      s.after(500, () => {
        Object.assign(st, { resending: false, code: '', codeError: false, needResend: false, error: null });
        Object.assign(signup, { oneWonAt: Date.now(), oneWonTries: 0 });
        showBanner(s, oneWonBanner(), null); s.render();
      });
    },
    confirm(s) {
      const st = s.state;
      if (st.confirming || st.needResend || st.code.length !== 4) return;
      st.confirming = true; st.error = null; s.refresh('cta');
      s.after(500, () => {
        st.confirming = false;
        const code = st.code;
        const expired = () => { Object.assign(st, { code: '', needResend: true, error: '시간이 지났어요 · 1원을 다시 받아 주세요' }); hideBanner(s); s.render(); };
        if (code === A.ONE_WON_EXPIRED) return expired();
        if (code === A.ONE_WON_RESTART) {   // 가입 진행이 끊김 — 본인인증부터, 넣은 칸은 그대로
          signup.verified = false;
          signup.notice = '본인인증한 지 30분이 지나 다시 확인해야 해요\n넣으신 정보는 그대로 두었어요 · 인증번호만 다시 받아 주세요';
          hideBanner(s); nav.go('identity', {}, { popTo: 'terms' }); return;
        }
        if (code !== A.ONE_WON_CODE) {
          signup.oneWonTries = (signup.oneWonTries || 0) + 1;
          if (signup.oneWonTries >= 3) return expired();
          Object.assign(st, { code: '', codeError: true, error: `입력한 숫자가 입금자명 뒤 숫자와 달라요 · ${3 - signup.oneWonTries}번 더 넣어 볼 수 있어요` });
          showBanner(s, oneWonBanner(), null); return s.render();
        }
        signup.linked = true;
        hideBanner(s);
        nav.go('pinSetup', {}, { popTo: 'identity' });
      });
    },
  },
};
route('oneWon', { ...oneWon, id: 'C-02', demo: { elapsed: 4 } });
route('oneWonFilled', { ...oneWon, id: 'C-02c', label: '1원 숫자 채움', demo: { elapsed: 12, code: '1004' } });

// ───────────────────────── C-03 카드 등록(번호 → 확인 → 결제 계좌 → 완료) ─────────────────────────

const group4 = v => v.replace(/(\d{4})(?=\d)/g, '$1 ');
const expiryShow = v => v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}` : v;
const expiryError = v => {
  if (!/^(0[1-9]|1[0-2])\d{2}$/.test(v)) return '유효기간을 MM/YY로 넣어 주세요(예: 08/29)';
  const y = 2000 + +v.slice(2), m = +v.slice(0, 2);
  return y * 12 + m < TODAY.getFullYear() * 12 + TODAY.getMonth() + 1 ? '유효기간이 지난 카드예요' : null;
};
const numberError = v => /^\d{16}$/.test(v) ? null : '카드 번호 16자리를 넣어 주세요';
/** 연결된 계좌(가입 중이면 고른 계좌, 앱 안이면 store 계좌 전부) */
const linkedIds = add => add ? A.CANDIDATES.map(c => c.id) : A.linkedAccounts().map(c => c.id);
const payDayText = c => c.payDay ? `매월 ${c.payDay}일` : c.check ? '결제 즉시 출금' : '확인할 수 없어요';
const accountLabel = c => { const a = A.candidate(c.account); return `${a.bankShort} ·${a.last4}`; };
const registeredIds = add => add ? store.cards.map(c => c.id) : signup.cards;

function registerDef(add) {
  const title = add ? '카드 추가' : '카드 등록';
  const head = (s, close = false) => top(title, { back: close ? 'close' : true, step: add ? null : [1, 2] });
  return {
    graph: add ? 'main' : 'out', white: true,
    setup(s) {
      const p = s.params;
      Object.assign(s.state, {
        step: 'input', number: p.number || '', expiry: p.expiry || '', showErrors: false, inputError: null, looking: false,
        card: null, nickname: '', overflow: false, registering: false, registered: null,
        accLoading: false, accSel: [], linking: false, focus: p.focus || null, swap: false, pop: false,
      });
      if (p.step && p.card) {   // 바로 가기: 확인 · 완료 단계로
        s.state.step = p.step; s.state.card = A.cardInfo(p.card);
        if (p.step === 'done') { s.state.registered = p.card; if (!add && !signup.cards.includes(p.card)) signup.cards.push(p.card); }
      }
    },
    view(s) {
      const st = s.state;
      return { input: inputStep, confirm: confirmStep, accounts: accountsStep, done: doneStep }[st.step](s, add, head, title);
    },
    rendered(s) {
      const st = s.state;
      if (st.step === 'input') {
        bindInputs(s, {
          number: i => { st.number = digits(i.value, 16); i.value = group4(st.number); st.inputError = null; liveErrors(s); clearInputError(s); },
          expiry: i => { st.expiry = digits(i.value, 4); i.value = expiryShow(st.expiry); st.inputError = null; liveErrors(s); clearInputError(s); },
          enter: name => { if (name === 'number') s.q('input[name="expiry"]')?.focus(); else { s.q('input[name="expiry"]')?.blur(); s.def.act.lookup(s); } },
        });
      } else if (st.step === 'confirm') {
        bindInputs(s, {
          nick: i => {
            const old = st.nickname, v = i.value;
            st.overflow = v.length > 12 && v.length >= old.length;
            st.nickname = v.length <= 12 || v.length < old.length ? v : old.length >= 12 ? old : v.slice(0, 12);
            if (i.value !== st.nickname) i.value = st.nickname;
            setField(s, 'nick', { error: st.overflow ? '12자까지 쓸 수 있어요' : '', help: `${st.nickname.length}/12자` });
          },
        });
      }
      st.swap = false; st.pop = false;
    },
    back(s) {
      const st = s.state;
      if (st.step === 'input') { if (!st.registered) return false; return toStep(s, 'done'), true; }
      if (st.step === 'confirm') { if (!st.registering) restart(s); return true; }
      if (st.step === 'accounts') { if (!st.linking) toStep(s, 'confirm'); return true; }
      if (add) return false;   // 완료 — 닫기
      finishOnboarding(); return true;
    },
    resume(s, r) {
      const st = s.state;
      if (r?.stepUp === 'card') return doRegister(s, add);
      if (r?.stepUp === 'account') return doLink(s);
      st.registering = false; st.linking = false;
      s.render();
    },
    act: {
      lookup(s) {
        const st = s.state;
        if (st.looking) return;
        if (numberError(st.number) || expiryError(st.expiry)) { st.showErrors = true; liveErrors(s); return; }
        st.looking = true; st.showErrors = false; st.inputError = null; s.render();
        s.after(600, () => {
          st.looking = false;
          const res = lookupCard(st.number, add);
          if (res.error) { st.inputError = res.error; return s.render(); }
          Object.assign(st, { number: '', expiry: '', card: res.card, nickname: '', overflow: false, focus: null });
          toStep(s, 'confirm');
        });
      },
      skip() { finishOnboarding(); },
      reenter(s) { restart(s); },
      register(s) {
        const st = s.state;
        if (st.registering) return;
        st.registering = true; s.render();
        nav.go('cardStepUp', { purpose: 'card', card: st.card.id });
      },
      openAccounts(s) {
        const st = s.state;
        Object.assign(st, { accLoading: true, accSel: [] });
        toStep(s, 'accounts');
        s.after(400, () => { st.accLoading = false; st.accSel = [st.card.account].filter(id => !linkedIds(add).includes(id)); s.render(); });
      },
      accToggle(s, el) {
        const st = s.state, id = el.dataset.id;
        if (st.linking) return;
        st.accSel = st.accSel.includes(id) ? st.accSel.filter(x => x !== id) : [...st.accSel, id];
        s.render();
      },
      linkAccounts(s) {
        const st = s.state;
        if (!st.accSel.length || st.linking) return;
        st.linking = true; s.render();
        nav.go('cardStepUp', { purpose: 'account', count: st.accSel.length });
      },
      another(s) { Object.assign(s.state, { number: '', expiry: '', showErrors: false, inputError: null, focus: null }); toStep(s, 'input'); },
      finish(s) {
        if (add) { nav.pop(); return; }
        nav.go('incomeFixed');
      },
    },
  };
}
/** 단계 바꾸기 — 완료로 들어갈 때만 화면 교체 페이드 */
function toStep(s, step) { s.state.step = step; s.state.swap = step === 'done'; s.render(); const b = s.q('.body'); if (b) b.scrollTop = 0; }
/** 확인 토큰을 버리고 번호 입력으로 — 번호는 이미 지웠으니 다시 넣음 */
function restart(s, message = null) {
  Object.assign(s.state, { card: null, nickname: '', overflow: false, registering: false, linking: false, showErrors: false, inputError: message, focus: null });
  toStep(s, 'input');
}
/** 형식 오류는 처음 누른 뒤부터 칸마다 바로 */
function liveErrors(s) {
  const st = s.state;
  if (!st.showErrors) return;
  setField(s, 'number', { error: numberError(st.number) || '' });
  setField(s, 'expiry', { error: expiryError(st.expiry) || '' });
}
function clearInputError(s) { const e = s.q('.au-input-err'); if (e) e.remove(); }

/** 가짜 카드사 조회 — 9410 0000 0000 + 끝 4자리 */
function lookupCard(number, add) {
  const tail = number.slice(12);
  if (number.startsWith(A.CARD_PREFIX) && A.CARD_ERRORS[tail]) return { error: A.CARD_ERRORS[tail] };
  const id = number.startsWith(A.CARD_PREFIX) ? A.cardByLast4(tail) : null;
  if (!id) return { error: A.CARD_ERRORS.notFound };
  if (registeredIds(add).includes(id)) return { error: A.CARD_ERRORS.already };
  return { card: A.cardInfo(id) };
}

/** 간편 비밀번호 확인 뒤 등록 */
function doRegister(s, add) {
  const st = s.state, c = st.card;
  st.registering = true; s.render();
  s.after(700, () => {
    if (add) {
      if (!store.cards.some(x => x.id === c.id)) {
        const card = store.cardById(c.id);
        if (st.nickname.trim()) card.nick = st.nickname.trim();
        store.cards.push(card); bump();
      }
    } else if (!signup.cards.includes(c.id)) signup.cards.push(c.id);
    Object.assign(st, { registering: false, registered: c.id, nickname: '', pop: true });
    toStep(s, 'done');
  });
}
/** 간편 비밀번호 확인 뒤 결제 계좌 연결 → 확인 단계로 */
function doLink(s) {
  const st = s.state;
  st.linking = true; s.render();
  s.after(500, () => {
    signup.accounts = [...new Set([...(signup.accounts.length ? signup.accounts : ['kb']), ...st.accSel])];
    st.linking = false;
    toStep(s, 'confirm');
    snack(st.accSel.includes(st.card.account) ? '계좌를 연결했어요' : '계좌를 연결했어요 · 이 카드의 결제 계좌는 아직이에요');
  });
}

function inputStep(s, add, head) {
  const st = s.state;
  const e = st.showErrors ? { number: numberError(st.number), expiry: expiryError(st.expiry) } : {};
  const skip = !add && !st.registered;
  return html`
    ${head(s)}
    <div class="body au-pad">
      <div class="gap20"></div>
      <h1 class="t-headline-s">카드 번호를 넣어 주세요</h1>
      <div class="gap8"></div>
      <p class="t-body-m c2">본인 명의 카드만 등록할 수 있어요 · CVC와 카드 비밀번호는 묻지 않아요</p>
      <div class="gap24"></div>
      ${tf({ label: '카드 번호', name: 'number', value: group4(st.number), placeholder: '숫자 16자리', inputmode: 'numeric', error: e.number, focus: st.focus === 'number', hint: add ? '시연: 9410 0000 0000 5527(하나 트래블로그)' : '시연: 9410 0000 0000 + 끝 4자리(1021 톡톡 · 3310 현대 · 7782 롯데 · 4410 삼성 · 5096 신한 · 8823 노리2)' })}
      <div class="gap20"></div>
      ${tf({ label: '유효기간', name: 'expiry', value: expiryShow(st.expiry), placeholder: 'MM/YY', inputmode: 'numeric', error: e.expiry, focus: st.focus === 'expiry', hint: '시연: 12/29' })}
      ${st.inputError ? html`<div class="au-input-err"><div class="gap16"></div><p class="t-body-m ce">${st.inputError}</p></div>` : ''}
      <div class="gap24"></div>
    </div>
    ${cta(html`${btn('카드 확인하기', { act: 'lookup', loading: st.looking })}${skip ? html`<div class="gap8"></div>${textBtn('나중에 할게요', { act: 'skip', cls: 'sm au-wide' })}` : ''}`)}`;
}

function confirmStep(s, add, head) {
  const st = s.state, c = st.card;
  const missing = !linkedIds(add).includes(c.account);
  const acc = accountLabel(c);
  return html`
    ${head(s)}
    <div class="body au-pad">
      <div class="gap20"></div>
      <h1 class="t-headline-s">이 카드가 맞나요?</h1>
      <div class="gap16"></div>
      <div class="au-art" style="max-width:320px">${cardImg(c, 'full')}</div>
      <div class="gap16"></div>
      ${kv('카드사', c.issuer, { sm: true })}
      ${kv('상품', c.name, { sm: true })}
      ${kv('카드 번호', `9410-****-****-${c.last4}`, { sm: true })}
      ${kv('결제일', payDayText(c), { sm: true })}
      ${kv(c.check ? '연결 계좌' : '결제 계좌', acc, { sm: true })}
      ${kv('지난 실적', c.fresh ? '이전 거래가 없어요' : '이어 받아요', { sm: true })}
      <div class="gap16"></div>
      ${missing
        ? html`<p class="t-body-m ce">이 카드의 결제 계좌(${acc})를 먼저 연결해 주세요 · 연결하면 이 화면으로 돌아와요</p>`
        : tf({ label: '카드 별칭(선택)', name: 'nick', value: st.nickname, placeholder: c.name, help: `${st.nickname.length}/12자`, error: st.overflow ? '12자까지 쓸 수 있어요' : '', focus: st.focus === 'nick' })}
      <div class="gap24"></div>
    </div>
    ${cta(missing ? btn('결제 계좌 연결하기', { act: 'openAccounts' }) : btn('간편 비밀번호로 등록하기', { act: 'register', loading: st.registering }))}`;
}

function accountsStep(s, add, head) {
  const st = s.state, c = st.card;
  const list = A.CANDIDATES.filter(x => !linkedIds(add).includes(x.id));
  return html`
    ${head(s)}
    <div class="body au-pad">
      <div class="gap20"></div>
      <h1 class="t-headline-s">연결할 계좌를 골라 주세요</h1>
      <div class="gap8"></div>
      <p class="t-body-m c2">이 카드는 ${accountLabel(c)} 계좌에서 출금돼요</p>
      <div class="gap16"></div>
      ${st.accLoading ? searching('내 명의 계좌를 찾고 있어요') : list.map(x => selRow({ act: 'accToggle', id: x.id, short: x.short, title: x.name, suffix: `·${x.last4}`, sub: x.id === c.account ? '이 카드의 결제 계좌' : null, on: st.accSel.includes(x.id) }))}
      <div class="gap24"></div>
    </div>
    ${st.accLoading ? '' : cta(btn(st.accSel.length ? `계좌 ${st.accSel.length}개 연결하기` : '연결할 계좌를 골라 주세요', { act: 'linkAccounts', disabled: !st.accSel.length, loading: st.linking }))}`;
}

function doneStep(s, add, head) {
  const st = s.state, c = A.cardInfo(st.registered) || st.card;
  return html`
    ${head(s, true)}
    <div class="${cx('body au-pad', st.swap && 'au-swap')}">
      <div class="gap20"></div>
      ${yamu('card', 'm', st.pop ? 'pop au-pop-late' : '')}
      <div class="gap12"></div>
      <h1 class="t-headline-s au-pre">${`${obj(c.name)}\n등록했어요`}</h1>
      <div class="au-gap6"></div>
      <div class="t-sub c3">${c.issuer} ·${c.last4}</div>
      <div class="gap20"></div>
      <div class="au-art" style="max-width:240px">${cardImg(c, 'full')}</div>
      <div class="gap20"></div>
      ${kv('결제일', payDayText(c), { sm: true, cls: 'au-kv32' })}
      ${kv('지난달 실적', c.fresh ? '확인할 수 없어요' : `${won(c.recognized)}원`, { sm: true, cls: 'au-kv32' })}
    </div>
    ${cta(html`${btn(add ? '완료' : '월급 · 고정 지출 확인하기', { act: 'finish' })}<div class="gap8"></div>${textBtn('다른 카드 등록', { act: 'another', cls: 'sm au-wide' })}`)}`;
}

route('cardRegister', { ...registerDef(false), id: 'C-03', label: '카드 등록', group: GL, under: 'signupDone' });
route('cardRegisterFilled', { ...registerDef(false), id: 'C-03i', label: '카드 등록 · 입력', group: GL, under: 'signupDone', demo: { number: '9410000000001021', expiry: '1229', focus: 'expiry' } });
route('cardConfirm', { ...registerDef(false), id: 'C-03b', label: '카드 확인', group: GL, under: 'signupDone', demo: { step: 'confirm', card: 11 } });
route('cardDone', { ...registerDef(false), id: 'C-04', label: '카드 등록 완료', group: GL, under: 'signupDone', demo: { step: 'done', card: 11 } });
route('cardAdd', { ...registerDef(true), id: 'C-11', label: '카드 추가', group: GL });
// 카드 관리(마이 기능)가 있으면 그 위에 — 다른 모듈이 나중에 불려도 되게 그때그때 찾음
Object.defineProperty(routes.cardAdd, 'under', { get: () => routes.cardManage ? 'cardManage' : routes.my ? 'my' : undefined, enumerable: true });

// ───────────────────────── C-03c 본인 확인(간편 비밀번호) ─────────────────────────

route('cardStepUp', {
  id: 'C-03c', label: '카드 등록 인증', group: GL, graph: 'out', white: true, under: 'cardConfirm', demo: { purpose: 'card', card: 11 },
  setup(s) { Object.assign(s.state, { order: [1, 2, 0, 7, 3, 9, 8, 4, 6, 5], input: '', error: null, shake: false, left: 5, holding: false }); },
  view(s) {
    return html`
      ${appbar({ title: '본인 확인' })}
      <div class="body" data-part="pin">${stepUpBody(s)}</div>
      <div class="au-kp">${keypad({ mode: 'pin', order: s.state.order })}</div>`;
  },
  rendered(s) { s.state.shake = false; },
  act: {
    key(s, el) {
      const st = s.state, k = el.dataset.key;
      if (st.holding || st.left <= 0) return;
      if (k === 'shuffle') { st.order = shuffle(); return s.render(); }
      st.input = typeKey(st.input, k, 6); st.error = null;
      const host = s.q('[data-part="pin"]'); if (host) host.innerHTML = String(stepUpBody(s));
      if (st.input.length < 6) return;
      st.holding = true;
      s.after(250, () => {
        st.holding = false;
        if (st.input === store.user.pin || (signup.pin && st.input === signup.pin)) { nav.pop({ stepUp: s.params.purpose || 'card' }); return; }
        st.left -= 1; st.input = ''; st.shake = true; st.order = shuffle();
        st.error = st.left > 0 ? `간편 비밀번호가 맞지 않아요 · ${st.left}번 더 틀리면 30분 동안 잠겨요` : '5번 틀려서 잠겼어요 · 30분 뒤에 다시 시도해 주세요';
        s.render();
      });
    },
  },
});
function stepUpBody(s) {
  const p = s.params, st = s.state;
  const card = p.card && A.cardInfo(p.card);
  const title = p.purpose === 'account' ? '간편 비밀번호로\n계좌를 연결해요' : '간편 비밀번호로\n카드를 등록해요';
  const sub = p.purpose === 'account' ? `계좌 ${p.count || 1}개` : card ? `${card.name} ·${card.last4}` : '앱을 열 때 쓰는 6자리예요';
  return pinBody({ title, sub, filled: st.input.length, error: st.error, shake: st.shake });
}
const shuffle = () => { const a = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ───────────────────────── B-06 월급 · 고정 지출 ─────────────────────────

route('incomeFixed', {
  id: 'B-06', label: '월급·고정 지출', group: GL, graph: 'out', white: true, under: 'cardDone',
  setup(s) { Object.assign(s.state, { loading: true, saving: false }); },
  mounted(s) { s.after(ui.still ? 0 : 600, () => s.set({ loading: false })); },
  view(s) {
    const st = s.state, home = !!s.params.fromHome;
    const bills = signup.cards.includes(15) ? [{ title: '신한카드 대금', amount: 150_000, day: 20 }] : [];
    const income = signup.income;
    const accounts = A.linkedAccounts();
    const noFixed = !bills.length;
    const head = st.loading ? ['고정 지출을\n찾고 있어요', null]
      : noFixed && !income ? ['찾은 고정 지출이\n아직 없어요', '월급을 넣어 두면 월급날까지 예보해 드려요']
      : noFixed ? ['찾은 고정 지출이\n아직 없어요', '나중에 잔고예보에서 넣을 수 있어요']
      : !income ? ['고정 지출을\n채워 뒀어요', '다르면 눌러서 고치고 월급은 직접 넣어 주세요']
      : ['고정 지출을\n채워 뒀어요', '다르면 눌러서 고쳐요'];
    const label = home ? '등록하기' : noFixed && !income ? '첫 분석 보기' : '등록하고 첫 분석 보기';
    const val = (v, cls = '') => html`<div class="val"><div class="${cx('v', cls)}">${v}</div></div>`;
    const acc = income && accounts.find(a => a.accountId === income.accountId);
    return html`
      ${top('월급·고정 지출', { step: home ? null : [2, 2] })}
      <div class="body au-pad">
        <div class="gap16"></div>
        <h1 class="t-headline-s au-pre">${head[0]}</h1>
        ${head[1] ? html`<div class="au-gap6"></div><p class="t-body-m c3">${head[1]}</p>` : ''}
        <div class="gap12"></div>
        ${st.loading ? html`${[0, 1, 2, 3].map(() => html`<div class="skeleton au-sk48"></div>`)}` : html`
          <div class="au-grp">월급</div>
          ${row({ title: income ? `월급 (${A.monthlyDayLabel(income.day)})` : '월급', sub: !income ? '넣어 두면 월급날까지 예보해요' : accounts.length > 1 && acc ? `${acc.name} ··${acc.last4}` : '', trail: val(income ? toWon(income.amount, true) : '정하기', 'cp'), act: 'income', cls: cx('au-row', (!income || accounts.length > 1) ? '' : 'one') })}
          ${bills.length ? html`<div class="gap20"></div><div class="au-grp">고정 지출</div>${bills.map((b, i) => html`${i ? html`<div class="divider"></div>` : ''}${row({ title: `${b.title} (${A.monthlyDayLabel(b.day)})`, trail: val(toWon(-b.amount)), cls: 'au-row one' })}`)}` : ''}
          <div class="gap20"></div>
          <div class="au-grp">생활비</div>
          ${row({ title: '하루 생활비', trail: val(signup.dailyCost != null ? `${won(signup.dailyCost)}원` : '정하기', signup.dailyCost == null ? 'cp' : ''), act: 'daily', cls: 'au-row one' })}`}
        <div class="gap24"></div>
      </div>
      ${st.loading ? '' : cta(btn(label, { act: 'confirm', loading: st.saving }))}`;
  },
  act: {
    income(s) { incomeSheet(s); },
    daily(s) { dailySheet(s); },
    confirm(s) {
      const st = s.state;
      if (st.saving) return;
      st.saving = true; s.render();
      s.after(800, () => {
        st.saving = false; s.render();
        if (s.params.fromHome) { bump(); nav.pop(); return; }
        nav.go('firstAnalysis');
      });
    },
  },
});

/** 월급 넣기 시트 — 금액(쉼표 · 읽는 말) · 매월 받는 날(31은 말일) · 받는 계좌 */
function incomeSheet(s) {
  const cur = signup.income;
  const accounts = A.linkedAccounts();
  const f = { amount: cur ? String(cur.amount) : '', day: cur ? String(cur.day) : '', accountId: cur?.accountId ?? accounts[0].accountId, tried: false };
  const amountErr = () => !f.amount ? '금액을 넣어 주세요' : +f.amount < 1 ? '1원 이상 넣어 주세요' : +f.amount > 100_000_000_000 ? '1,000억 원까지 넣을 수 있어요' : null;
  const dayErr = () => +f.day >= 1 && +f.day <= 31 ? null : '1~31 사이로 넣어 주세요';
  const accRows = () => accounts.map(a => row({ title: `${a.name} ··${a.last4}`, trail: a.accountId === f.accountId ? html`<div class="val"><div class="v cp">선택</div></div>` : '', act: 'pick', data: { 'data-id': a.accountId }, dense: true, cls: 'au-row' }));
  const h = sheet({
    title: '월급',
    body: html`<div class="au-sheet">
      <div class="gap16"></div>
      ${tf({ label: '금액(원)', name: 'amount', value: f.amount ? won(+f.amount) : '', inputmode: 'numeric', help: A.incomeCaption(+f.amount) })}
      <div class="gap16"></div>
      ${tf({ label: '매월 받는 날', name: 'day', value: f.day, placeholder: '예: 25', inputmode: 'numeric', help: '31을 넣으면 매월 말일이에요' })}
      <div class="gap16"></div>
      <div class="t-body-s c2">받는 계좌</div>
      <div class="au-acc">${accRows()}</div>
      <div class="gap20"></div>
      ${btn('저장', { act: 'save' })}
      ${cur ? html`<div class="gap8"></div>${btn('월급 넣지 않기', { act: 'remove', neutral: true })}` : ''}
    </div>`,
    acts: {
      pick(el) { f.accountId = +el.dataset.id; h.el.querySelector('.au-acc').innerHTML = String(html`${accRows()}`); },
      save() {
        f.tried = true; recheck();
        if (amountErr() || dayErr()) return;
        signup.income = { amount: +f.amount, day: +f.day, accountId: f.accountId };
        h.close(); s.render();
      },
      remove() { signup.income = null; h.close(); s.render(); },
    },
  });
  const recheck = () => {
    if (!f.tried) return;
    sheetField(h, 'amount', amountErr() || '', A.incomeCaption(+f.amount));
    sheetField(h, 'day', dayErr() || '');
  };
  bindSheet(h, {
    amount: i => { f.amount = i.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 12); i.value = f.amount ? won(+f.amount) : ''; sheetField(h, 'amount', f.tried ? amountErr() || '' : '', A.incomeCaption(+f.amount)); },
    day: i => { f.day = digits(i.value, 2); i.value = f.day; if (f.tried) sheetField(h, 'day', dayErr() || ''); },
  });
}
/** 하루 생활비 시트 — 비우면 '정하기' */
function dailySheet(s) {
  let v = signup.dailyCost != null ? String(signup.dailyCost) : '';
  const err = () => v && +v > 2_000_000_000 ? '20억 원까지 넣을 수 있어요' : null;
  const h = sheet({
    title: '하루 생활비',
    body: html`<div class="au-sheet"><div class="gap16"></div>
      ${tf({ label: '금액(원)', name: 'cost', value: v, inputmode: 'numeric', help: '하루에 쓸 목표 금액이에요' })}
      <div class="gap20"></div>${btn('저장', { act: 'save' })}</div>`,
    acts: {
      save() { if (err()) return; signup.dailyCost = v ? +v : null; h.close(); s.render(); },
    },
  });
  bindSheet(h, { cost: i => { v = i.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10); i.value = v; sheetField(h, 'cost', err() || ''); } });
}
function sheetField(h, name, error, help) {
  const el = h.el.querySelector(`.tf[data-f="${name}"]`);
  if (!el) return;
  const hp = el.querySelector('.help');
  if (help !== undefined) hp.dataset.help = help;
  el.classList.toggle('error', !!error);
  hp.textContent = error || hp.dataset.help || '';
}
function bindSheet(h, on) {
  h.el.querySelectorAll('.au-tf input').forEach(inp => {
    const box = inp.closest('.tf');
    inp.addEventListener('focus', () => box.classList.add('focus'));
    inp.addEventListener('blur', () => box.classList.remove('focus'));
    inp.addEventListener('input', () => on[inp.name]?.(inp));
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
  });
}

// ───────────────────────── B-07 첫 분석 ─────────────────────────

route('firstAnalysis', {
  id: 'B-07', label: '첫 분석', group: GL, graph: 'out', white: true, under: 'incomeFixed',
  setup(s) { s.state.loading = true; },
  mounted(s) { s.after(ui.still ? 0 : 900, () => s.set({ loading: false })); },
  view(s) {
    const st = s.state;
    return html`
      <div class="body au-pad">
        <div class="au-gap32"></div>
        ${yamu('chart', 'm')}
        <div class="gap12"></div>
        <h1 class="t-headline-s">${st.loading ? '야무가 계산 중이에요' : '첫 분석이 나왔어요'}</h1>
        <div class="gap24"></div>
        ${st.loading ? html`${[0, 1, 2].map(() => html`<div class="skeleton au-sk56"></div>`)}` : analysis()}
        <div class="gap24"></div>
      </div>
      ${cta(html`${btn('알림 켜고 시작하기', { act: 'notify' })}<div class="gap8"></div>${textBtn('알림 없이 홈으로', { act: 'home', cls: 'au-wide' })}`)}`;
  },
  back() { nav.reset('homeFirstDay'); return true; },
  act: {
    async notify() {
      await dialog({ title: 'YAMU에서 알림을 보내도록 허용하시겠습니까?', ok: '허용', cancel: '허용 안함' });
      nav.reset('homeFirstDay');
    },
    home() { nav.reset('homeFirstDay'); },
  },
});
function analysis() {
  const f = A.firstDayForecast();
  const inc = signup.income;
  const payday = inc ? nextPayday(inc.day) : null;
  const cards = A.firstDayCards();
  const todo = cards.includes(A.FIRST_TODO.card) ? A.FIRST_TODO : null;
  const today = cards.includes(A.TODAY_CARD.card) ? A.TODAY_CARD : null;
  return html`
    <div class="au-fc-label"><span class="t-title-s c2">${inc ? '월급 전 가장 낮을 때' : '지금 잔액'}</span></div>
    <div class="gap4"></div>
    ${money(inc ? f.min : f.now, 't-amount-l hang-l')}
    ${inc ? html`<div class="gap8"></div>${tag(`월급날(${md(payday)})까지 부족 없음`, 'success')}` : ''}
    ${todo ? html`<div class="au-gap28"></div><div class="row" style="gap:6px"><span class="t-title-m">${todo.title}</span>${!inc ? tag('잠정') : ''}</div><div class="gap2"></div><div class="t-sub c3">${todo.tag}</div>` : ''}
    ${today ? html`<div class="au-divider"></div>
      <div class="row"><div class="grow"><div class="t-title-m">오늘 쓸 카드</div><div class="t-sub c3">${today.text}</div></div><span class="t-value cp ellipsis au-today">${today.name}</span></div>` : ''}`;
}
/** 오늘 뒤 첫 월급날(31은 그달 말일) */
function nextPayday(day) {
  const y = TODAY.getFullYear(), m = TODAY.getMonth();
  const d = dayOfMonth(y, m, day);
  return d > TODAY ? d : dayOfMonth(y, m + 1, day);
}

// ───────────────────────── H-01d 가입 첫날 홈 ─────────────────────────

store.onPayment(() => { signup.firstDayOver = true; });   // 첫 결제를 하면 그다음부터는 보통 홈

const firstDay = {
  label: '홈 가입 첫날', group: '홈·알림', tab: 'home', bar: true, graph: 'out',
  setup() { store.session.firstDay = true; },
  view(s) {
    const name = signup.name || store.user.name;
    const month = TODAY.getMonth() + 1;
    const f = A.firstDayForecast();
    const cards = A.firstDayCards();
    const limits = store.limits.filter(l => cards.includes(l.card) && l.left > 0 && l.status !== 'NEAR_END').sort((a, b) => b.left - a.left);
    const conds = cards.filter(id => A.CONDITIONS[id]).map(id => ({ id, rec: A.CONDITIONS[id][0], target: A.CONDITIONS[id][1] })).sort((a, b) => (a.target - a.rec) - (b.target - b.rec));
    const man = n => n % 10_000 ? `${Math.floor(n / 1_000) / 10}만` : `${n / 10_000}만`;
    const tiles = [
      ...limits.map(l => { const c = store.cardById(l.card); return html`<button class="au-tile" data-go="limits">${cardImg(c, 'full')}<span class="t-sub c3 ellipsis">${c.name}</span><span class="t-body-m ellipsis">${l.name}</span><span class="t-value cp au-tile-v">${won(l.left)}원 남음</span></button>`; }),
      ...conds.map(x => { const c = store.cardById(x.id); return html`<button class="au-tile" data-go="cardPerf" data-params='${raw(JSON.stringify({ card: x.id }))}'>${cardImg(c, 'full')}<span class="t-sub c3 ellipsis">${c.name}</span><span class="t-body-m ellipsis">다음 달 혜택 조건</span><span class="au-tile-bar"><i style="width:${Math.min(100, x.rec / x.target * 100)}%"></i></span><span class="t-sub c2">${man(x.rec)} / ${man(x.target)}원</span></button>`; }),
    ];
    return html`
      ${appbar({ back: false, logo: true, bell: 0 })}
      <div class="body pad-bottom au-fd">
        <div class="au-greet">
          <h1 class="t-headline-s">${name}님, ${month}월 혜택을 모아 봤어요</h1>
          <div class="t-sub c3">${month}/1~${month}/${TODAY.getDate()}</div>
        </div>
        <div class="au-hero on-hero tap" data-go="benefitReport" role="button" aria-label="${month}월 이용 혜택 확정 0원. 혜택 리포트 보기">
          <div class="au-hero-head"><span class="ttl">${month}월 이용 혜택</span><span class="more">자세히${raw(icon('ChevronRight', 20))}</span></div>
          <div class="au-hero-amt amount t-amount-hero">0<span class="u">원</span></div>
          <div class="au-hero-chips"><span class="au-hchip">이번 달 YAMU 결제로 생긴 혜택이 아직 없어요</span></div>
          <div class="au-hero-extra"></div>
        </div>
        <section class="card au-fc">
          <h2 class="t-card-title">잔고예보</h2>
          <div class="au-fc-row"><span>지금 잔고</span><b class="au-fc-amt">${won(f.now)}원</b></div>
          <div class="au-fc-row"><span>30일 안 가장 낮을 때</span><b class="${cx('au-fc-amt', f.min < 0 ? 'ce' : 'cp')}">${won(f.min)}원</b></div>
          ${signup.income ? '' : html`<button class="au-fc-hint" data-go="incomeFixed" data-params='{"fromHome":true}'><span>월급날을 알려 주면 월급 전 잔고도 볼 수 있어요</span>${raw(icon('ChevronRight'))}</button>`}
          ${btn('잔고예보 보기', { hero: true, go: 'forecast', style: 'margin-top:16px' })}
        </section>
        ${tiles.length ? html`<section class="card flush au-missed">
          <h2 class="t-card-title">놓치기 아까운 혜택</h2>
          <div class="hscroll au-tiles">${tiles}</div>
          <div class="au-missed-cta">${btn('남은 혜택 모두 보기', { go: 'limits' })}</div>
        </section>` : ''}
      </div>`;
  },
  rendered(s) {
    // H-01d-2는 맨 아래까지 내린 모습 — 히어로 높이가 정해질 때마다 다시 내림
    const toEnd = s.params.end ? () => { const b = s.q('.body'); if (b) b.scrollTop = b.scrollHeight; } : null;
    fitHero(s, toEnd);
  },
  resume(s) {
    if (signup.firstDayOver) { setTimeout(() => nav.reset('home'), 0); return; }   // 결제를 하고 돌아오면 보통 홈으로
    s.render();
  },
};
/**
 * '놓치기 아까운 혜택' 카드 머리가 첫 화면에 48dp 보이도록 히어로를 늘림(최대 200) — 원본 heroExtraFor.
 * 늘린 만큼 카드가 내려가므로 지금 값에 차이만 더함. 글꼴이 늦게 와 높이가 바뀌어도 다시 맞춤
 */
function fitHero(s, after = null) {
  const body = s.q('.body'), ex = s.q('.au-hero-extra'), missed = s.q('.au-missed');
  if (!body || !ex) return;
  if (!missed) { ex.style.height = '0px'; after?.(); return; }
  const run = () => {
    if (!s.alive || !body.clientHeight) return;
    const cur = parseFloat(ex.style.height) || 0;
    const next = Math.max(0, Math.min(200, cur + body.clientHeight - 48 - missed.offsetTop));
    if (Math.abs(next - cur) > 1) ex.style.height = next + 'px';
    after?.();
  };
  run();
  requestAnimationFrame(run);
  document.fonts?.ready?.then(run);
}
route('homeFirstDay', { ...firstDay, id: 'H-01d' });
route('homeFirstDayEnd', { ...firstDay, id: 'H-01d-2', label: '홈 가입 첫날 · 아래', demo: { end: true } });
