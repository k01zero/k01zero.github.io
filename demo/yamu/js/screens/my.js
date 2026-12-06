// 마이(M-01) · 계좌 관리 · 카드 관리 · 카드 순서 · 카드 상세 · 알림 설정 · 회원 정보 · 보안 · 청구 · 환급 · 탈퇴
// 원본 feature/my(MyScreens · AccountManage · CardDetail · CardOrder · Withdraw) · billing(BillingScreens · BillDetail) · auth(PinChange · StepUp)
import { route, routes, html, raw, cx, nav, bump, snack, sheet, dialog, ui } from '../core.js';
import { appbar, btn, cta, tag, cardImg, money, keypad, shuffled, pinDots, check, tabs, field, row, kv, icon } from '../ui.js';
import * as store from '../store.js';
import { won } from '../fmt.js';
import * as M from '../data/my.js';

const { my } = M;
const G = '마이';
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const md = d => `${d.getMonth() + 1}/${d.getDate()}`;
const gap = n => raw(`<div style="height:${n}px"></div>`);
const json = o => raw(JSON.stringify(o).replace(/'/g, '&#39;'));
const maskPhone = p => p.replace(/^(\d{3})-?\d{3,4}-?(\d{4})$/, '$1-****-$2');
/** 개발용 — 주소에 ?scroll=600이 있으면 처음 열 때 그만큼 내려 둠(캡처 비교) */
const DEV_SCROLL = +new URLSearchParams(location.search).get('scroll') || 0;
function devScroll(s) { if (DEV_SCROLL && !s.devScrolled && s.el.isConnected) { s.devScrolled = true; requestAnimationFrame(() => { const b = s.q('.body'); if (b) b.scrollTop = DEV_SCROLL; }); } }

// ── 같이 쓰는 조각 ──
/** SectionLabel — 13 SemiBold 회색, 위 28(첫 줄 16) · 아래 4 */
const label = (text, first = false) => html`<div class="${cx('my-label', first && 'first')}">${text}</div>`;
const plain = v => html`<span class="plain">${v}</span>`;
/** 제목 바로 뒤 태그('기본' · '기준' · '이 기기') */
const tagTitle = (name, t) => t ? html`<span class="my-tn">${name}</span>${tag(t)}` : name;
/** SwitchRow — 줄 전체가 스위치 하나. 스위치 자리 60 × 48 */
function swRow({ title, sub, on, act, disabled = false, id = null }) {
  return html`<div class="${cx('list-row', !sub && 'one', 'my-sw', act && !disabled && 'tap')}" ${act ? raw(`data-act="${act}"`) : ''} ${id != null ? raw(`data-id="${id}"`) : ''}
    role="switch" aria-checked="${String(on)}" ${disabled ? raw('aria-disabled="true"') : ''}>
    <div class="main"><div class="ttl">${title}</div>${sub ? html`<div class="sub">${sub}</div>` : ''}</div>
    <div class="trail"><span class="my-swslot"><span class="${cx('switch', on && 'on', disabled && 'my-dis')}" aria-hidden="true"></span></span></div></div>`;
}
/** 고르기 시트 — 앱 자동 잠금 · 결제 코드 인증 방식 */
function choiceSheet(title, options, selected, onSelect) {
  sheet({
    body: html`<div class="t-title-l my-chtitle">${title}</div>
      ${options.map(([v, text]) => row({ title: text, cls: 'one', act: 'pick', data: { 'data-v': JSON.stringify(v) }, trail: v === selected ? raw(icon('Check', 24, 'cp')) : '' }))}`,
    acts: { pick(el, ev, h) { h.close(); const v = JSON.parse(el.dataset.v); if (v !== selected) onSelect(v); } },
  });
}
/** 별칭 시트 — 12자까지, 비우면 기본 이름 */
function nickSheet({ title, value, placeholder, emptyHelp, onSave }) {
  let text = value || '', over = false;
  const tooLong = () => text.trim().length > M.NICK_MAX;
  const h = sheet({
    body: html`<div class="t-title-l">${title}</div>${gap(16)}
      ${field({ label: '별칭', value: text, placeholder, name: 'nick', help: `${M.nickCount(text)} · ${emptyHelp}`, error: M.nickError(text, false) })}
      ${gap(20)}${btn('저장', { act: 'save', disabled: tooLong() })}${gap(8)}`,
    acts: { save(el, ev, hh) { if (tooLong()) return; hh.close(); onSave(text.trim()); } },
  });
  const input = h.el.querySelector('input'), tf = h.el.querySelector('.tf'), help = h.el.querySelector('.help'), save = h.el.querySelector('.btn');
  const sync = () => {
    const err = M.nickError(text, over);
    tf.classList.toggle('error', !!err);
    help.textContent = err || `${M.nickCount(text)} · ${emptyHelp}`;
    save.disabled = tooLong();
  };
  input.addEventListener('input', () => {
    const next = input.value;
    // 12자를 넘는 새 글자는 받지 않고, 붙여 넣은 긴 글은 앞에서 자름(원본 nicknameInput)
    const acc = next.length <= M.NICK_MAX || next.length < text.length ? next : text.length >= M.NICK_MAX ? text : next.slice(0, M.NICK_MAX);
    over = acc !== next;
    if (over) input.value = acc;
    text = acc;
    sync();
  });
  input.addEventListener('focus', () => tf.classList.add('focus'));
  input.addEventListener('blur', () => tf.classList.remove('focus'));
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !tooLong()) { e.preventDefault(); h.close(); onSave(text.trim()); } });
  if (!ui.still) setTimeout(() => input.focus({ preventScroll: true }), 120);
}
/** 본인 확인(간편 비밀번호)으로 — 끝나면 resume(s, { pin: true, purpose })로 돌아옴 */
const stepUp = (purpose, extra = {}) => nav.go('myPin', { purpose, ...extra });

// ───────────────────────── M-01 마이(탭) ─────────────────────────

const ALL_FEATURES = [['잔고예보', 'forecast'], ['가계부', 'cashbook'], ['이거 사도 될까?', 'buyCheck'], ['남은 혜택 한도', 'limits'], ['혜택 리포트', 'benefitReport'], ['결제 내역', 'payments']];
const TERM_DOCS = [['서비스 이용약관', 'SERVICE'], ['개인정보 수집·이용', 'PRIVACY'], ['전자금융거래 이용약관', 'E_FINANCE'], ['마케팅 정보 수신', 'MARKETING'], ['위치기반서비스 이용약관', 'LOCATION']];

route('my', {
  id: 'M-01', label: '마이', group: G, tab: 'my', bar: true,
  setup(s) { s.state.taps = 0; },
  view(s) {
    const u = store.user;
    return html`
      ${appbar({ title: '마이', back: false, bell: store.unreadCount() })}
      <div class="body my-home">
        <section class="card my-prof" data-go="profile" role="button">
          <div class="grow"><div class="t-title-l">${u.name}님</div><div class="t-body-m c3" style="margin-top:4px">${maskPhone(u.phone)}</div></div>
          ${raw(icon('ChevronRight', 24, 'c3'))}
        </section>
        <section class="card my-menu">
          ${row({ title: '카드 관리', trail: plain(`${store.cards.length}장`), chev: true, go: 'cardManage', cls: 'one' })}
          ${row({ title: '계좌 관리', trail: plain(`${store.accounts.length}개`), chev: true, go: 'accounts', cls: 'one' })}
          ${row({ title: '청구 · 환급', chev: true, go: 'billing', cls: 'one' })}
          ${row({ title: '알림 설정', trail: plain(M.notiOn() ? '켜짐' : '꺼짐'), chev: true, go: 'notiSettings', cls: 'one' })}
          ${row({ title: '보안 · 인증', trail: plain(M.securityRowLabel()), chev: true, go: 'security', cls: 'one' })}
        </section>
        <section class="card my-menu">
          <h2 class="t-card-title my-menu-title">모든 기능</h2>
          ${ALL_FEATURES.map(([t, go]) => row({ title: t, chev: true, go, cls: 'one' }))}
        </section>
        <section class="card my-menu">
          ${row({ title: '고객센터', trail: plain('준비 중'), cls: 'one' })}
          ${row({ title: '약관 및 정책', chev: true, act: 'policy', cls: 'one' })}
          ${row({ title: '로그아웃', act: 'logout', cls: 'one' })}
        </section>
        <div class="my-ver t-body-s c3 no-ripple" data-act="ver">YAMU v0.1.0</div>
      </div>`;
  },
  rendered(s) { devScroll(s); },
  mounted(s) { devScroll(s); },
  resume(s, r) {
    s.render();
    if (r?.pin && r.purpose === 'demo') demoSheet();
  },
  act: {
    policy() {
      sheet({
        body: html`<div class="t-title-l">약관 및 정책</div>${gap(8)}
          ${TERM_DOCS.map(([t, doc]) => row({ title: t, chev: true, act: 'doc', cls: 'one', data: { 'data-doc': doc } }))}${gap(20)}`,
        acts: {
          doc(el, ev, h) {
            h.close();
            // 약관 전문은 가입 기능의 전문 화면(A-04a)을 같이 씀
            if (routes.termDoc) nav.go('termDoc', { doc: el.dataset.doc });
            else snack('약관 전문을 열 수 없어요');
          },
        },
      });
    },
    logout() {
      // 첫 화면으로 — 이 폰에 남은 기기로 '로그인'에서 간편 비밀번호를 넣으면 다시 들어옴
      nav.reset('welcome');
      snack('로그아웃했어요');
    },
    // 숨은 시연 모드 — 버전 글자 7번 + 본인 확인
    ver(s) {
      const now = Date.now();
      s.state.taps = now - (s.state.lastTap || 0) < 1500 ? s.state.taps + 1 : 1;
      s.state.lastTap = now;
      if (s.state.taps >= 7) { s.state.taps = 0; stepUp('demo'); }
    },
  },
});
function demoSheet() {
  sheet({
    body: h => html`<div class="t-title-l">시연 모드</div>${gap(12)}
      ${swRow({ title: '화면 캡처 허용', sub: '간편 비밀번호 · 결제 코드 · 카드 번호 화면도 녹화 · 미러링돼요 · 24시간 뒤 저절로 꺼져요', on: my.demoCapture, act: 'cap' })}${gap(20)}`,
    acts: { cap(el, ev, h) { my.demoCapture = !my.demoCapture; h.update(); } },
  });
}

// ───────────────────────── M-01b 계좌 관리 ─────────────────────────

const bankMark = a => html`<span class="my-bank" aria-hidden="true">${a.short}</span>`;

route('accounts', {
  id: 'M-01b', label: '계좌 관리', group: G, white: true, bar: true, under: 'my',
  view(s) {
    const saving = s.state.saving;
    return html`
      ${appbar({ title: '계좌 관리' })}
      <div class="body my-pad">
        ${store.accounts.length ? html`
          ${label(`연결 계좌 ${store.accounts.length}개`, true)}
          ${store.accounts.map(a => row({
            lead: bankMark(a), title: tagTitle(M.accountName(a), a.primary && '기준'), sub: M.accountSub(a),
            trail: plain(`${won(a.balance)}원`), chev: true, act: saving ? null : 'pick', data: { 'data-id': a.id }, cls: 'my-tagrow',
          }))}
          ${gap(12)}
          <p class="t-body-s c3">${saving ? '저장하는 중이에요' : '기준 계좌는 홈에 먼저 보여요'}</p>` : html`<div class="my-empty t-body-m c3">연결한 계좌가 없어요</div>`}
        ${gap(24)}
      </div>`;
  },
  act: {
    pick(s, el) {
      const a = store.accounts.find(x => x.id === Number(el.dataset.id));
      if (!a || s.state.saving) return;
      sheet({
        body: html`<div class="t-title-l">${M.accountName(a)}</div><div class="t-body-m c3">${M.numberLabel(a)}</div>${gap(8)}
          ${row({ title: '별칭 바꾸기', trail: plain(a.alias || '없음'), chev: true, act: 'rename', cls: 'one' })}
          ${a.primary
            ? row({ title: '기준 계좌', sub: '다른 계좌를 기준으로 정하면 바뀌어요', trail: plain('지금 이 계좌') })
            : row({ title: '기준 계좌로 정하기', sub: '홈에 이 계좌를 먼저 보여 줘요', chev: true, act: 'primary' })}${gap(8)}`,
        acts: {
          rename(e, ev, h) {
            h.close();
            nickSheet({
              title: '계좌 별칭', value: a.alias, placeholder: M.numberLabel(a), emptyHelp: '비우면 기본 이름으로 보여요',
              onSave: v => save(s, () => { a.alias = v || null; }),
            });
          },
          primary(e, ev, h) { h.close(); save(s, () => store.accounts.forEach(x => { x.primary = x === a; })); },
        },
      });
    },
  },
});
/** 저장하는 동안은 줄을 막고 아래 글자로 알림 */
function save(s, apply) {
  s.set({ saving: true });
  s.after(ui.still ? 0 : 500, () => { apply(); bump(); s.set({ saving: false }); });
}

// ───────────────────────── M-02 카드 관리 ─────────────────────────

const NEEDS_DEFAULT_CARD = '자동 선택을 끄려면 먼저 기본 카드를 정해 주세요 · 카드를 눌러 정할 수 있어요';
const NEEDS_CARD_FIRST = '자동 선택을 끄려면 카드를 추가하고 기본 카드로 정해 주세요';

route('cardManage', {
  id: 'M-02', label: '카드 관리', group: G, white: true, bar: true, under: 'my',
  view(s) {
    const gone = my.removing;
    const list = store.cards.map(c => ({ c }));
    if (gone) list.splice(Math.min(gone.index, list.length), 0, { c: gone.card, gone: true });
    return html`
      ${appbar({ title: '카드 관리', right: html`<button class="icon-btn" data-go="cardAdd" aria-label="카드 추가">${raw(icon('AddCard'))}</button>` })}
      <div class="body my-pad">
        ${label('결제', true)}
        ${swRow({ title: '결제 카드 자동 선택', sub: '혜택이 가장 큰 카드로 결제', on: my.autoSelect, act: 'auto' })}
        <div class="my-cardshead">${label(`내 카드 ${list.length}장`)}${list.length > 1 ? html`<button class="btn-text link my-link" data-go="cardOrder">순서 바꾸기</button>` : ''}</div>
        ${!list.length ? html`<div class="my-empty"><p class="t-body-m c3">연결한 카드가 없어요</p>${gap(12)}<button class="btn-compact" data-go="cardAdd">카드 추가</button></div>` : ''}
        ${list.map(({ c, gone }) => row({
          lead: cardImg(c, 88), title: tagTitle(M.cardName(c), c.isDefault && '기본'), chev: true,
          go: gone ? null : 'cardDetail', params: { card: c.id }, cls: cx('my-tagrow', 'my-cardrow', gone && 'my-gone'),
        }))}
        ${gap(24)}
      </div>`;
  },
  mounted(s) { fadeRemoved(s); },
  resume(s) { s.render(); fadeRemoved(s); },
  act: {
    auto(s) {
      const on = !my.autoSelect;
      if (!on && !M.defaultCard()) { snack(store.cards.length ? NEEDS_DEFAULT_CARD : NEEDS_CARD_FIRST); return; }
      const setAuto = v => { my.autoSelect = v; bump(); if (s.alive) s.render(); };
      setAuto(on);
      snack(on ? '결제 카드 자동 선택을 켰어요' : '결제 카드 자동 선택을 껐어요 · 기본 카드로 결제해요', { action: '실행 취소', onAction: () => setAuto(!on) });
    },
  },
});
/** 방금 해제한 카드 — 화면이 바뀐 뒤 제자리에서 흐려지고 줄이 빠짐 */
function fadeRemoved(s) {
  if (!my.removing) return;
  s.after(ui.still ? 0 : 420, () => { my.removing = null; s.render(); });
}

// ───────────────────────── M-02g 카드 순서 ─────────────────────────

route('cardOrder', {
  id: 'M-02g', label: '카드 순서', group: G, white: true, under: 'cardManage',
  setup(s) { s.state = { order: store.cards.map(c => c.id), saving: false }; },
  parts: {
    list(s) {
      const o = s.state.order;
      return html`${o.map((id, i) => {
        const c = store.cardById(id), name = M.cardName(c);
        return html`<div class="list-row my-ord-row" data-i="${i}">
          <span class="t-title-m c3 my-ord-n">${i + 1}</span>${cardImg(c, 44)}
          <div class="main"><div class="ttl">${name}</div><div class="sub">·${c.last4}</div></div>
          <div class="trail my-ord-btns">
            <button class="icon-btn" data-act="up" data-i="${i}" ${i > 0 ? '' : raw('disabled')} aria-label="${name} 위로">${raw(icon('ExpandLess'))}</button>
            <button class="icon-btn" data-act="down" data-i="${i}" ${i < o.length - 1 ? '' : raw('disabled')} aria-label="${name} 아래로">${raw(icon('ExpandMore'))}</button>
          </div></div>`;
      })}`;
    },
    foot: s => cta(btn('이 순서로 저장', { act: 'save', disabled: !changed(s), loading: s.state.saving })),
  },
  view(s) {
    return html`
      ${appbar({ title: '카드 순서', back: 'close' })}
      <div class="body my-pad">
        <p class="t-body-m c2 my-ord-intro">다른 조건이 모두 같을 때 위 카드부터 골라요 · 내 카드 목록도 이 순서예요</p>
        ${s.part('list', 'class="my-ord no-drag"')}
        ${gap(24)}
      </div>
      ${s.part('foot')}`;
  },
  rendered(s) { bindOrderDrag(s); },
  back(s) {
    if (s.state.saving) return true;
    if (!changed(s)) return false;
    dialog({ title: '바꾼 순서를 버릴까요?', ok: '버리기', cancel: '계속 고치기' }).then(ok => { if (ok && s.alive) nav.pop(); });
    return true;
  },
  act: {
    up(s, el) { move(s, Number(el.dataset.i), -1); },
    down(s, el) { move(s, Number(el.dataset.i), 1); },
    save(s) {
      if (!changed(s) || s.state.saving) return;
      s.state.saving = true; s.refresh('foot');
      s.after(ui.still ? 0 : 450, () => {
        const byId = new Map(store.cards.map(c => [c.id, c]));
        store.cards.splice(0, store.cards.length, ...s.state.order.map(id => byId.get(id)));
        bump();
        nav.pop();
        snack('카드 순서를 저장했어요');
      });
    },
  },
});
const changed = s => s.state.order.some((id, i) => store.cards[i]?.id !== id);
function move(s, i, d) {
  const o = s.state.order, j = i + d;
  if (j < 0 || j >= o.length || s.state.saving) return;
  [o[i], o[j]] = [o[j], o[i]];
  s.refresh('list'); s.refresh('foot');
  s.q(`.my-ord [data-act="${d < 0 ? 'up' : 'down'}"][data-i="${j}"]:not(:disabled)`)?.focus({ preventScroll: true });
}
/** 줄을 눌러 끌면 순서가 바뀜 — 마우스 · 터치 모두 */
function bindOrderDrag(s) {
  const box = s.q('.my-ord');
  if (!box || box.dataset.bound) return;
  box.dataset.bound = '1';
  box.addEventListener('pointerdown', e => {
    if (e.button !== 0 || s.state.saving || e.target.closest('button')) return;
    const rowEl = e.target.closest('.my-ord-row');
    if (!rowEl) return;
    const rows = [...box.querySelectorAll('.my-ord-row')];
    const from = rows.indexOf(rowEl);
    const tops = rows.map(r => r.offsetTop), hs = rows.map(r => r.offsetHeight);
    const mids = tops.map((t, i) => t + hs[i] / 2);
    const y0 = e.clientY, k = ui.scale || 1;
    let started = false, to = from;
    const onMove = ev => {
      let dy = (ev.clientY - y0) / k;
      if (!started) {
        if (Math.abs(dy) < 6) return;
        started = true;
        rowEl.classList.add('lift'); box.classList.add('dragging');
      }
      ev.preventDefault();
      dy = Math.max(tops[0] - tops[from], Math.min(tops[rows.length - 1] + hs[rows.length - 1] - tops[from] - hs[from], dy));
      rowEl.style.transform = `translateY(${dy}px)`;
      const c = mids[from] + dy;
      to = mids.filter((m, i) => i !== from && m < c).length;
      rows.forEach((r, i) => {
        if (i === from) return;
        const shift = from < to && i > from && i <= to ? -hs[from] : from > to && i >= to && i < from ? hs[from] : 0;
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
      if (!started) return;
      box.classList.remove('dragging');
      if (to !== from) { const o = s.state.order; o.splice(to, 0, o.splice(from, 1)[0]); }
      s.refresh('list'); s.refresh('foot');
    };
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
  });
}

// ───────────────────────── M-03 카드 상세 ─────────────────────────

route('cardDetail', {
  id: 'M-03', label: '카드 상세', group: G, white: true, bar: true, under: 'cardManage', demo: { card: 15 },
  setup(s) { s.state = { unregistering: false }; },
  view(s) {
    const id = Number(s.params.card ?? 15);
    const c = store.cards.find(x => x.id === id);
    if (!c) return html`${appbar({ title: '카드 상세' })}<div class="body my-pad"><div class="my-empty"><p class="t-body-m c3">이미 해제했거나 찾을 수 없는 카드예요</p>${gap(12)}<button class="btn-compact" data-back>돌아가기</button></div></div>`;
    const name = M.cardName(c), acct = store.accounts.find(a => a.id === c.account);
    const next = M.cardNextWithdrawal(id);
    const auto = my.autoSelect, rec = M.isRec(c);
    const lastActive = rec && !store.cards.some(x => x.id !== id && M.isRec(x));
    const bills = { card: id };
    return html`
      ${appbar({ title: '카드 상세' })}
      <div class="body my-pad my-cd">
        ${gap(8)}
        <div class="my-cd-art">${cardImg(c, 'full')}</div>
        ${gap(16)}
        <div class="my-cd-name"><span class="t-title-l ellipsis">${name}</span>${c.isDefault ? tag('기본') : ''}</div>
        ${label('카드 정보')}
        ${row({ title: '별칭', trail: html`<span class="plain my-nick">${c.alias || '없음'}</span>`, chev: true, act: 'nick', cls: 'one' })}
        ${c.alias ? kv('상품', html`<span class="my-prod">${c.name}</span>`, { sm: true }) : ''}
        ${kv('카드 번호', `•••• ${c.last4}`, { sm: true })}
        ${kv('결제일', c.check ? '결제 즉시 출금' : c.payDay ? `매월 ${c.payDay}일` : '확인할 수 없어요', { sm: true })}
        ${acct ? kv(c.check ? '연결 계좌' : '결제 계좌', M.numberLabel(acct), { sm: true, go: 'accounts', chev: true, cls: 'my-kvchev' }) : ''}
        ${c.check ? '' : next
          ? kv('다음 출금', `${next.out.getMonth() + 1}월 ${next.out.getDate()}일 · ${won(M.billAmount(next))}원`, { sm: true, go: 'billing', params: bills, chev: true, cls: 'my-kvchev' })
          : row({ title: '청구서', trail: plain('보기'), chev: true, go: 'billing', params: bills, cls: 'one' })}
        ${label('실적')}
        ${row({ title: '이번 달 실적', trail: plain('자세히 보기'), chev: true, go: 'cardPerf', params: { card: id }, cls: 'one' })}
        ${label('결제')}
        ${swRow({
          title: '자동 선택에 포함', on: rec && auto, act: 'rec', disabled: lastActive || !auto,
          sub: !auto ? '결제 카드 자동 선택이 꺼져 있어요 · 카드 관리에서 켤 수 있어요' : lastActive ? '자동 선택에 포함된 마지막 카드라 뺄 수 없어요' : '끄면 결제 카드를 고를 때 빠져요',
        })}
        ${swRow({
          title: '기본 카드', on: !!c.isDefault, act: 'def', disabled: !(c.isDefault || rec),
          sub: !rec ? '자동 선택에 포함한 카드만 고를 수 있어요' : !auto && c.isDefault ? '자동 선택이 꺼져 있어 이 카드로 결제해요' : !auto ? '자동 선택이 꺼져 있어 기본 카드로 결제해요' : '혜택이 같을 때만 먼저 골라요 · 혜택이 더 큰 카드가 있으면 그 카드로 결제해요',
        })}
        ${gap(16)}
        <div class="center-text"><button class="${cx('btn-text sm my-danger', s.state.unregistering && 'busy')}" data-act="unreg" ${s.state.unregistering ? raw('aria-disabled="true"') : ''}>${s.state.unregistering ? '해제하는 중' : '카드 해제'}</button></div>
        ${gap(24)}
      </div>`;
  },
  rendered(s) { devScroll(s); },
  mounted(s) { devScroll(s); },
  resume(s, r) {
    if (r?.pin && r.purpose === 'card') { unregister(s); return; }
    if (s.state.unregistering) { s.state.unregistering = false; s.render(); unregTray(s); return; }   // 비밀번호를 취소하면 트레이가 그대로
    s.render();
  },
  act: {
    nick(s) {
      const c = cardOf(s);
      nickSheet({
        title: '카드 별칭', value: c.alias, placeholder: c.name, emptyHelp: '비우면 상품 이름으로 보여요',
        onSave: v => { c.alias = v || null; bump(); s.render(); },
      });
    },
    rec(s) {
      const c = cardOf(s), on = !M.isRec(c);
      c.recommended = on;
      if (!on && c.isDefault) { c.isDefault = false; snack('자동 선택에서 빼면서 기본 카드 지정도 풀었어요'); }
      bump(); s.render();
    },
    async def(s) {
      const c = cardOf(s);
      if (!c.isDefault) {
        const other = M.defaultCard();
        if (other) {
          const to = M.cardName(c), from = M.cardName(other);
          if (!await dialog({ title: `${to}${M.dir(to)} 바꿀까요?`, text: `지금 기본 카드는 ${from}${M.cop(from)}`, ok: '바꾸기' })) return;
        }
        store.cards.forEach(x => { x.isDefault = x === c; });
      } else if (!my.autoSelect) {
        if (!await dialog({ title: '기본 카드를 풀까요?', text: '기본 카드가 없으면 결제 카드 자동 선택이 다시 켜져요', ok: '풀기' })) return;
        c.isDefault = false; my.autoSelect = true;
        snack('기본 카드를 풀어서 결제 카드 자동 선택이 다시 켜졌어요');
      } else c.isDefault = false;
      bump();
      if (s.alive) s.render();
    },
    unreg(s) { if (!s.state.unregistering) unregTray(s); },
  },
});
const cardOf = s => store.cards.find(x => x.id === Number(s.params.card ?? 15));
/** M-03c 해제 트레이 — 실제 카드 해지로 오해하지 않게 첫 줄에 적음 */
function unregTray(s) {
  const c = cardOf(s);
  if (!c) return;
  const name = M.cardName(c);
  const lastActive = M.isRec(c) && !store.cards.some(x => x.id !== c.id && M.isRec(x));
  sheet({
    body: html`<div class="t-title-l">${name}${M.obj(name)} 해제할까요?</div>${gap(12)}
      <div class="t-title-s">카드사 카드는 해지되지 않아요</div>${gap(8)}
      <p class="t-body-m c2">결제 카드 추천과 목록에서 빠지고, 결제 내역은 남아요</p>${gap(4)}
      <p class="t-body-m c2">다시 쓰려면 카드를 다시 등록해야 해요</p>${gap(4)}
      ${M.hasOpenBill(c.id) ? html`<p class="t-body-m cw">출금이 끝나지 않은 청구는 해제해도 결제일에 그대로 출금돼요</p>` : ''}
      ${lastActive ? html`${gap(4)}<p class="t-body-m cw">자동 선택에 포함된 마지막 카드예요 · 해제하면 결제 코드를 열 수 없어요</p>` : ''}
      ${gap(20)}${btn('카드 해제하기', { act: 'ok' })}${gap(8)}${btn('취소', { neutral: true, act: 'cancel' })}${gap(8)}`,
    acts: {
      ok(el, ev, h) { h.close(); s.set({ unregistering: true }); stepUp('card'); },
      cancel(el, ev, h) { h.close(); },
    },
  });
}
/** 본인 확인 뒤 해제 — 카드 관리로 돌아가 그 줄이 제자리에서 사라짐 */
function unregister(s) {
  const c = cardOf(s);
  s.state.unregistering = true; s.render();
  s.after(ui.still ? 0 : 500, () => {
    const name = M.cardName(c), index = store.cards.indexOf(c);
    if (index >= 0) store.cards.splice(index, 1);
    // 그 카드의 혜택 한도도 같이 빠짐(홈 · 혜택 한도가 없는 카드를 그리지 않게)
    for (let i = store.limits.length - 1; i >= 0; i--) if (store.limits[i].card === c.id) store.limits.splice(i, 1);
    if (store.todayCard.card === c.id && store.cards[0]) store.todayCard.card = store.cards[0].id;
    my.removing = { card: c, index };
    bump();
    nav.pop();
    snack(`${name}${M.obj(name)} 해제했어요`);
  });
}

// ───────────────────────── M-04 알림 설정 ─────────────────────────

route('notiSettings', {
  id: 'M-04', label: '알림 설정', group: G, white: true, bar: true, under: 'my',
  view(s) {
    const n = my.noti;
    return html`
      ${appbar({ title: '알림 설정' })}
      <div class="body my-pad">
        ${swRow({ title: '앱 알림', sub: '휴대폰 알림 허용', on: n.app, act: 'app' })}
        ${n.app ? '' : html`<p class="t-body-s cw">휴대폰 알림이 꺼져 있어 아래 알림이 오지 않아요</p>`}
        ${label('알림 종류')}
        ${swRow({ title: '실적 마감 알림', on: n.performance, act: 'kind', id: 'performance' })}
        ${swRow({ title: '잔액 부족 예측', sub: `기준 ${M.manWon(n.threshold)}`, on: n.balance, act: 'kind', id: 'balance' })}
        ${swRow({ title: '결제 · 청구 알림', sub: '결제 결과 · 청구 확정 · 출금 · 미납 · 환급', on: n.payment, act: 'kind', id: 'payment' })}
        ${gap(24)}
      </div>`;
  },
  act: {
    // 원본은 휴대폰 알림 설정을 엶 — 웹에서는 그 자리에서 허용을 바꿈
    app(s) { my.noti.app = !my.noti.app; s.render(); },
    kind(s, el) { const k = el.dataset.id; my.noti[k] = !my.noti[k]; bump(); s.render(); },
  },
});

// ───────────────────────── M-06 회원 정보 ─────────────────────────

route('profile', {
  id: 'M-06', label: '회원 정보', group: G, white: true, bar: true, under: 'my',
  view(s) {
    const u = store.user;
    return html`
      ${appbar({ title: '회원 정보' })}
      <div class="body my-pad">
        ${label('기본 정보', true)}
        <div class="my-kvf"><span class="k">이름</span><span class="v">${u.name}</span>${raw(icon('Lock', 24, 'c3'))}</div>
        <div class="my-kvf"><span class="k">휴대폰</span><span class="v">${maskPhone(u.phone)}</span></div>
        ${label('로그인한 기기')}
        ${M.devices.map(d => row({
          title: tagTitle(d.name, d.current && '이 기기'), sub: d.sub, cls: cx('my-tagrow', !d.sub && 'one'),
          trail: d.current ? '' : html`<button class="btn-compact sm" data-act="revoke" data-id="${d.id}">로그아웃</button>`,
        }))}
        ${gap(16)}
        <div class="center-text"><button class="btn-text sm muted" data-go="withdraw">회원 탈퇴</button></div>
        ${gap(24)}
      </div>`;
  },
  resume(s, r) {
    s.render();
    if (!r?.pin || r.purpose !== 'device') return;
    const i = M.devices.findIndex(d => d.id === r.device);
    if (i < 0) return;
    const [d] = M.devices.splice(i, 1);
    s.render();
    s.after(0, () => snack(`${d.name}에서 로그아웃했어요`));   // 화면 전환이 스낵바를 닫은 뒤에 띄움
  },
  act: { revoke(s, el) { stepUp('device', { device: Number(el.dataset.id) }); } },
});

// ───────────────────────── M-07b 회원 탈퇴 ─────────────────────────

route('withdraw', {
  label: '회원 탈퇴', group: G, white: true, under: 'profile',
  setup(s) { s.state = { confirmed: false, working: false }; },
  view(s) {
    return html`
      ${appbar({ title: '회원 탈퇴' })}
      <div class="body my-pad">
        ${gap(8)}
        <h1 class="t-headline-s">탈퇴하면 되돌릴 수 없어요</h1>
        ${label('탈퇴하면 이렇게 돼요')}
        ${kv('카드 · 계좌 연결', '모두 풀려요', { sm: true })}
        ${kv('이름 · 휴대폰 · 기기 정보', '지워져요', { sm: true })}
        ${kv('결제 · 청구 기록', '볼 수 없어요', { sm: true })}
        ${kv('카드사 카드 · 은행 계좌', '그대로예요', { sm: true })}
        ${gap(16)}
        <p class="t-body-m c2">다시 가입할 수 있지만 지금 기록은 이어지지 않아요</p>
        ${gap(24)}
      </div>
      ${cta(btn('탈퇴하기', { act: 'open', disabled: s.state.working }))}`;
  },
  back(s) { return s.state.working; },   // 탈퇴하는 동안은 나가지 않음
  resume(s, r) {
    if (r?.pin && r.purpose === 'withdraw') {
      s.state.working = true; s.render();
      const h = withdrawTray(s);
      s.after(ui.still ? 0 : 600, () => { h.close(); nav.reset('welcome'); snack('탈퇴했어요'); });
      return;
    }
    s.render();
    if (s.state.tray) withdrawTray(s);   // 비밀번호를 취소하면 트레이가 그대로
  },
  act: { open(s) { withdrawTray(s); } },
});
/** 탈퇴 확인 트레이 — 확인 체크 · 탈퇴하기(진행 표시) · 취소 */
function withdrawTray(s) {
  const st = s.state;
  st.tray = true;
  return sheet({
    dismissible: !st.working,
    onClose: () => { if (!st.leaving) st.tray = false; },
    body: () => html`<div class="t-title-l">탈퇴할까요?</div>${gap(8)}
      <p class="t-body-m c2">출금이 끝나지 않은 청구나 입금되지 않은 환급이 있으면 탈퇴할 수 없어요</p>${gap(12)}
      <div class="my-check ${st.working ? 'off' : 'tap'}" data-act="confirm" role="checkbox" aria-checked="${String(st.confirmed)}">${check(st.confirmed)}<span class="t-title-s">위 내용을 확인했어요</span></div>
      ${gap(20)}${btn('탈퇴하기', { act: 'go', disabled: !st.confirmed, loading: st.working })}${gap(8)}${btn('취소', { neutral: true, act: 'cancel', disabled: st.working })}${gap(8)}`,
    acts: {
      confirm(el, ev, h) { if (st.working) return; st.confirmed = !st.confirmed; h.update(); },
      go(el, ev, h) { if (!st.confirmed || st.working) return; st.leaving = true; h.close(); st.leaving = false; stepUp('withdraw'); },
      cancel(el, ev, h) { if (!st.working) h.close(); },
    },
  });
}

// ───────────────────────── M-08 보안 · 인증 ─────────────────────────

route('security', {
  id: 'M-08', label: '보안·인증', group: G, white: true, bar: true, under: 'my',
  view(s) {
    const sec = my.security;
    const chooser = text => html`${plain(text)}${raw(icon('ExpandMore', 24, 'c3'))}`;
    return html`
      ${appbar({ title: '보안 · 인증' })}
      <div class="body my-pad">
        ${label('잠금 · 인증', true)}
        ${row({ title: '간편 비밀번호 바꾸기', chev: true, act: 'pin', cls: 'one my-h64' })}
        ${sec.biometricAvailable
          ? swRow({ title: '지문 인증 사용', on: sec.biometricOn, act: 'bio', disabled: s.state.busy })
          : html`<div class="list-row tap my-sw" data-act="enroll"><div class="main"><div class="ttl">지문 인증 사용</div><div class="sub">이 휴대폰에 등록된 지문이 없어요 · 눌러서 등록</div></div>
              <div class="trail"><span class="switch my-dis" aria-hidden="true"></span></div></div>`}
        ${row({ title: '앱 자동 잠금', trail: chooser(M.autoLockLabel(sec.autoLock)), act: 'autoLock', cls: 'one my-h64' })}
        ${row({ title: '결제 코드 열 때 인증', trail: chooser(M.codeAuthPinOnly() ? M.CODE_AUTH_PIN_ONLY : M.CODE_AUTH_BIOMETRIC), act: 'codeAuth', cls: 'one my-h64' })}
        ${gap(24)}
      </div>`;
  },
  resume(s, r) {
    if (r?.pin && r.purpose === 'bio') { my.security.biometricOn = !!r.on; bump(); }
    s.state.busy = false;
    s.render();
  },
  act: {
    pin() { stepUp('pinChange', { next: 'pinChange' }); },
    // 원본은 휴대폰의 지문 등록 화면을 엶 — 웹에서는 등록한 것으로 바로 바꿈
    async enroll(s) {
      if (!await dialog({ title: '지문 등록', text: '시연에서는 휴대폰 설정 대신 여기서 지문을 등록한 것으로 해요', ok: '등록', cancel: '닫기' })) return;
      my.security.biometricAvailable = true;
      if (s.alive) s.render();
    },
    bio(s) {
      if (s.state.busy) return;
      s.state.busy = true;
      stepUp('bio', { on: !my.security.biometricOn });
    },
    autoLock(s) { choiceSheet('앱 자동 잠금', M.AUTO_LOCK_CHOICES, my.security.autoLock, v => { my.security.autoLock = v; s.render(); }); },
    codeAuth(s) {
      const opts = my.security.biometricOn ? [[false, M.CODE_AUTH_BIOMETRIC], [true, M.CODE_AUTH_PIN_ONLY]] : [[true, M.CODE_AUTH_PIN_ONLY]];
      choiceSheet('결제 코드 열 때 인증', opts, M.codeAuthPinOnly(), v => { my.security.pinOnly = v; bump(); s.render(); });
    },
  },
});

// ───────────────────────── 본인 확인(간편 비밀번호) ─────────────────────────

const PIN_TITLE = { card: '간편 비밀번호로\n카드를 해제해요', withdraw: '간편 비밀번호로\n탈퇴를 확인해요' };
const PIN_MAX_FAILS = 5, PIN_LOCK_MS = 30 * 60_000;
const locked = () => my.pinLockUntil > Date.now();

route('myPin', {
  label: '본인 확인', group: G, white: true, under: 'security',
  setup(s) {
    s.state = { input: '', error: locked() ? '5번 틀려서 잠겼어요 · 30분 뒤에 다시 시도해 주세요' : null, shake: false, busy: false, order: shuffled() };
  },
  parts: {
    head(s) {
      const st = s.state;
      return html`<div class="my-pin">
        <h1 class="t-headline-s my-pre">${PIN_TITLE[s.params.purpose] || '간편 비밀번호를\n넣어 주세요'}</h1>
        <p class="${cx('t-body-m', st.error ? 'ce' : 'c2')}" aria-live="polite">${st.error || '앱을 열 때 쓰는 6자리예요'}</p>
        ${pinDots(6, st.input.length, { error: !!st.error && !st.input.length, shake: st.shake })}
      </div>`;
    },
    pad: s => keypad({ mode: 'pin', order: s.state.order }),
  },
  view(s) { return html`${appbar({ title: '본인 확인' })}<div class="body">${s.part('head')}</div>${s.part('pad')}`; },
  act: {
    key(s, el) {
      const st = s.state, k = el.dataset.key;
      if (st.busy || locked()) return;
      if (k === 'shuffle') { st.order = shuffled(); s.refresh('pad'); return; }
      st.input = k === 'del' ? st.input.slice(0, -1) : st.input.length < 6 ? st.input + k : st.input;
      st.error = null; st.shake = false;
      s.refresh('head');
      if (st.input.length < 6) return;
      st.busy = true;
      s.after(ui.still ? 0 : 400, () => {
        st.busy = false;
        if (st.input === store.user.pin) {
          my.pinFails = 0;
          const p = s.params;
          if (p.next) nav.go(p.next, {}, { replace: true });
          else nav.pop({ ...p, pin: true });
          return;
        }
        my.pinFails += 1;
        const left = PIN_MAX_FAILS - my.pinFails;
        if (left <= 0) { my.pinFails = 0; my.pinLockUntil = Date.now() + PIN_LOCK_MS; }
        Object.assign(st, {
          input: '', shake: true, order: shuffled(),
          error: left <= 0 ? '5번 틀려서 잠겼어요 · 30분 뒤에 다시 시도해 주세요' : `간편 비밀번호가 맞지 않아요 · ${left}번 더 틀리면 30분 동안 잠겨요`,
        });
        s.refresh('head'); s.refresh('pad');
      });
    },
  },
});

// ───────────────────────── 간편 비밀번호 바꾸기 ─────────────────────────

/** 같은 숫자 · 연속 숫자(오름 · 내림)는 못 씀 */
function weakPin(p) {
  const d = [...p].map(Number);
  const pairs = d.slice(1).map((x, i) => x - d[i]);
  return pairs.every(x => x === 0) || pairs.every(x => x === 1) || pairs.every(x => x === -1);
}

route('pinChange', {
  label: '간편 비밀번호 바꾸기', group: G, white: true, under: 'security',
  setup(s) { s.state = { input: '', first: '', confirming: false, error: null, shake: false, holding: false, order: shuffled() }; },
  parts: {
    head(s) {
      const st = s.state;
      return html`<div class="my-pin start">
        <h1 class="t-headline-s my-pre">${st.confirming ? '한 번 더 입력해 주세요' : '새 간편 비밀번호 6자리를\n만들어 주세요'}</h1>
        <p class="${cx('t-body-m', st.error ? 'ce' : 'c2')}" aria-live="polite">${st.error || '앱을 열 때 써요'}</p>
        ${pinDots(6, st.input.length, { error: !!st.error && !st.input.length, shake: st.shake })}
      </div>`;
    },
    pad: s => keypad({ mode: 'pin', order: s.state.order, grey: true }),
  },
  view(s) { return html`${appbar({ title: '간편 비밀번호 바꾸기' })}<div class="body">${s.part('head')}</div>${s.part('pad', 'class="my-kp"')}`; },
  // 확인 단계에서 뒤로 — 첫 입력부터 다시
  back(s) {
    const st = s.state;
    if (!st.confirming && !(st.holding && st.first)) return false;
    Object.assign(st, { input: '', first: '', confirming: false, error: null, shake: false, holding: false });
    s.refresh('head');
    return true;
  },
  act: {
    key(s, el) {
      const st = s.state, k = el.dataset.key;
      if (st.holding) return;
      if (k === 'shuffle') { st.order = shuffled(); s.refresh('pad'); return; }
      st.input = k === 'del' ? st.input.slice(0, -1) : st.input.length < 6 ? st.input + k : st.input;
      st.error = null; st.shake = false;
      s.refresh('head');
      if (st.input.length < 6) return;
      const fail = msg => {
        Object.assign(st, { input: '', first: '', confirming: false, error: msg, shake: true, holding: true, order: shuffled() });
        s.refresh('head'); s.refresh('pad');
        s.after(360, () => { st.holding = false; st.shake = false; });
      };
      if (!st.confirming) {
        if (weakPin(st.input)) return fail('쉬운 번호는 쓸 수 없어요');
        st.first = st.input; st.holding = true;
        s.after(ui.still ? 0 : 250, () => { Object.assign(st, { confirming: true, input: '', holding: false }); s.refresh('head'); });
        return;
      }
      if (st.input !== st.first) return fail('처음 입력과 달라요. 처음부터 다시 만들어 주세요');
      st.holding = true;
      s.after(ui.still ? 0 : 400, () => {
        store.user.pin = st.input;
        nav.pop();
        snack('간편 비밀번호를 바꿨어요');
      });
    },
  },
});

// ───────────────────────── M-09 청구 · 환급 ─────────────────────────

/** 흰 줄 하나 — 제목 · 상태 태그 / 둘째 줄 · 금액 / 금액 아래 작은 줄 */
function billingRow({ title, line, amount, note, tagText, tone = '', dimmed = false, lead = '', act, data = {} }) {
  const attrs = Object.entries(data).map(([k, v]) => `data-${k}="${v}"`).join(' ');
  return html`<div class="${cx('my-brow', act && 'tap', dimmed && 'dim')}" ${act ? raw(`data-act="${act}" role="button"`) : ''} ${raw(attrs)}>
    ${lead}
    <div class="l"><div class="row my-brow-t"><span class="t-title-s ellipsis">${title}</span>${tagText ? tag(tagText, tone) : ''}</div>${line ? html`<div class="t-body-s c3">${line}</div>` : ''}</div>
    <div class="r"><b class="t-title-s">${amount}</b>${note ? html`<span class="t-body-s c3">${note}</span>` : ''}</div>
  </div>`;
}
const billRow = b => {
  const [text, tone] = M.BILL_STATE[b.state];
  const c = store.cardById(b.card);
  return billingRow({ title: M.cardName(c), lead: cardImg(c, 44), line: M.billLine(b), amount: `${won(M.billAmount(b))}원`, note: M.billNote(b), tagText: text, tone, act: 'bill', data: { id: b.id } });
};
const msgCard = text => html`<section class="card my-msg"><p class="t-body-m c3">${text}</p></section>`;

route('billing', {
  id: 'M-09', label: '청구·환급', group: G, bar: true, under: 'my',
  setup(s) { s.state = { tab: 0, shown: M.REFUND_PAGE, more: false }; },
  view(s) {
    const card = s.params.card != null ? Number(s.params.card) : null;
    const filtered = card != null;
    const tab = filtered ? 0 : s.state.tab;
    return html`
      ${appbar({ title: filtered ? '카드 청구서' : '청구 · 환급' })}
      ${filtered ? '' : tabs([[0, '청구서'], [1, '환급']], tab, 'tab')}
      <div class="body my-bill">${tab === 0 ? billsTab(card) : refundsTab(s)}</div>`;
  },
  rendered(s) { devScroll(s); },
  mounted(s) { devScroll(s); },
  act: {
    tab(s, el) { const t = Number(el.dataset.v); if (t !== s.state.tab) { s.state.tab = t; s.render(); s.q('.body').scrollTop = 0; } },
    bill(s, el) { nav.go('billDetail', { id: Number(el.dataset.id) }); },
    refund(s, el) {
      const r = M.refunds.find(x => x.id === Number(el.dataset.id));
      if (!r) return;
      if (r.bill) nav.go('billDetail', { id: r.bill });
      else nav.go('paymentDetail', { id: r.payment, merchant: r.merchant, amount: r.amount, card: r.cardId, canceled: true });
    },
    more(s) {
      if (s.state.more) return;
      s.set({ more: true });
      s.after(ui.still ? 0 : 500, () => s.set({ more: false, shown: s.state.shown + M.REFUND_PAGE }));
    },
  },
});
function billsTab(card) {
  const list = M.billsOf(card);
  if (card != null && !store.cards.some(c => c.id === card)) return html`${gap(8)}${msgCard('이미 해제했거나 찾을 수 없는 카드예요')}`;
  if (!list.length) return html`${gap(8)}${msgCard(card != null ? '이 카드는 아직 청구서가 없어요' : '아직 청구서가 없어요\n신용카드로 결제하면 이용기간마다 청구서가 생겨요')}`;
  const next = M.nextBill(list), unpaid = list.filter(b => b.state === 'UNPAID').length;
  const months = [];
  list.forEach(b => { let g = months.find(x => x.month === b.month); if (!g) months.push(g = { month: b.month, bills: [] }); g.bills.push(b); });
  return html`${gap(8)}
    ${next || unpaid ? html`<section class="card">
      ${next ? html`<div class="t-body-m c2">다음 출금 · ${M.koreanDay(next.out)}</div>
        <div class="row" style="gap:6px;margin-top:4px">${money(M.billAmount(next), 't-amount-l hang-l')}${M.billEstimate(next) ? html`<span class="tag">예상</span>` : ''}</div>` : ''}
      ${unpaid ? html`${next ? gap(8) : ''}<p class="t-body-m ce">미납 청구서 ${unpaid}건 · 다시 출금하지 않아요</p>` : ''}
    </section>` : ''}
    ${months.map(g => html`<div class="my-grphd t-title-s">${g.month}월 청구</div><div class="my-grp">${g.bills.map(billRow)}</div>`)}
    <p class="my-foot t-body-s c3">끝난 청구서는 최근 3개월까지 보여요</p>`;
}
function refundsTab(s) {
  const sum = M.refundSummary();
  const list = M.refunds.slice(0, s.state.shown);
  return html`${gap(8)}
    ${sum.count ? html`<section class="card">
      <div class="t-body-m c2">입금 전 환급 ${sum.count}건</div>
      <div style="margin-top:4px">${money(sum.amount, 't-amount-l hang-l')}</div>
      ${sum.estimated ? html`<div class="t-body-s c3">그중 ${won(sum.estimated)}원은 출금 뒤 금액이 정해져요</div>` : ''}
      <div class="t-body-s c3">기간과 상관없이 입금 전인 환급을 모두 셌어요</div>
    </section>` : ''}
    <div class="my-grp">${list.map(r => {
      const [text, tone] = M.refundTag(r);
      return billingRow({ title: r.merchant, line: M.refundLine(r), amount: `${won(r.amount)}원`, tagText: text, tone, dimmed: r.status === 'CANCELED', act: 'refund', data: { id: r.id } });
    })}</div>
    ${M.refunds.length > s.state.shown ? html`<div class="center-text" style="padding-top:8px"><button class="btn-text link" data-act="more">${s.state.more ? '불러오는 중…' : '더 보기'}</button></div>` : ''}
    <p class="my-foot t-body-s c3">최근 3개월 환급이에요</p>`;
}

// ── 청구서 상세 ──
route('billDetail', {
  label: '청구서', group: G, bar: true, under: 'billing', demo: { id: 201 },
  view(s) {
    const b = M.bills.find(x => x.id === Number(s.params.id ?? 201));
    if (!b) return html`${appbar({ title: '청구서' })}<div class="body">${gap(8)}${msgCard('찾을 수 없는 청구서예요')}</div>`;
    const c = store.cardById(b.card) || {};
    const acct = store.accounts.find(a => a.id === c.account);
    const [text, tone] = M.BILL_STATE[b.state];
    const est = M.billEstimate(b);
    const attempted = ['PAID', 'UNPAID', 'CANCELED'].includes(b.state);
    const itemAmount = M.billItemAmount(b), final = itemAmount - b.discount;
    const usages = b.items;
    return html`
      ${appbar({ title: `${b.month}월 청구서` })}
      <div class="body my-bd">
        ${gap(8)}
        <section class="card">
          <div class="row" style="gap:8px">${cardImg(c, 44)}<span class="t-body-m c2 ellipsis">${M.cardName(c)} ·${c.last4}</span></div>
          ${gap(8)}
          <div class="row" style="gap:6px">${money(M.billAmount(b), 't-amount-l hang-l')}${est ? html`<span class="tag">예상</span>` : ''}</div>
          ${b.original ? html`<div class="t-body-s c3">원래 청구액 ${won(b.original)}원</div>` : ''}
          ${gap(12)}
          <div class="row" style="gap:8px">${tag(text, tone)}<span class="t-body-m c2 grow">${M.billStatusLine(b)}</span></div>
          ${b.state === 'UNPAID' ? html`${gap(8)}<p class="t-body-m cw">미납이 풀릴 때까지 이 카드는 결제 카드로 고르지 않아요</p>` : ''}
        </section>
        <section class="card">
          <h3 class="t-title-s my-ct">출금</h3>
          ${kv(attempted ? '출금일' : '출금 예정일', M.koreanDay(b.out), { sm: true })}
          ${+b.out !== +b.pay ? html`<p class="t-body-s c3">결제일 ${M.koreanDay(b.pay)}이 휴일이라 다음 영업일에 출금해요</p>` : ''}
          ${kv('출금 계좌', acct ? M.numberLabel(acct) : '연결된 계좌가 없어요', { sm: true })}
          ${kv('이용기간', `${md(b.from)} ~ ${md(b.to)}`, { sm: true })}
        </section>
        <section class="card">
          <h3 class="t-title-s my-ct">금액</h3>
          ${kv('이용 금액', `${won(itemAmount)}원`, { sm: true })}
          ${b.discount ? kv(html`${est ? '청구할인(예상)' : '청구할인'}<div class="ks">${M.cardName(c)} 청구할인</div>`, `−${won(b.discount)}원`, { sm: true }) : ''}
          ${est ? kv('예상 청구액', `${won(final)}원`, { sm: true }) : kv('청구액', `${won(final)}원`, { sm: true })}
          ${b.unpaid != null ? kv('남은 미납액', `${won(b.unpaid)}원`, { sm: true, vstyle: b.unpaid > 0 ? 'color:var(--error)' : '' }) : ''}
        </section>
        <section class="card flush my-bdlist">
          <h3 class="t-title-s my-ct">이용 내역 ${usages.length}건</h3>
          ${usages.map(([m, d, amount, st, plan]) => billingRow({
            title: m, line: `${md(d)} · ${plan || '일시불'}`, amount: `${won(amount)}원`, tagText: M.USAGE_TAG[st], dimmed: st === 'EXCLUDED',
          }))}
          ${usages.some(u => u[3] === 'EXCLUDED') ? html`<p class="t-body-s c3 my-bdnote">청구 제외 가운데 청구가 확정된 뒤 취소한 건은 이용 금액에 남아 있어요</p>` : ''}
        </section>
        ${b.refunds?.length ? html`<section class="card flush my-bdlist">
          <h3 class="t-title-s my-ct">환급</h3>
          ${b.refunds.map(([m, amount, st]) => { const [t, tn] = M.REFUND_STATE_LABEL[st]; return billingRow({ title: `${m} 환급`, amount: `${won(amount)}원`, tagText: t, tone: tn, dimmed: st === 'CANCELED' }); })}
        </section>` : ''}
        ${gap(24)}
      </div>`;
  },
});
