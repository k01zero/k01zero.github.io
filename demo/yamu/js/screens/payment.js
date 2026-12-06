// 결제 — 결제 코드(P-06a 본인 확인 · P-06) · 결제 요청 확인(P-06c) · 결제 중(P-06d) · 거절(P-06e) · 결제 완료(P-07) · 거래 상세(P-08) · 취소 코드
// 원본 feature/payment(PayCode · WaitingSurface · PayDone · PaymentDetail · CancelCode) · feature/auth/StepUpUi(PinPad)
import { route, html, raw, cx, nav, bump, snack, sheet, dialog, ui } from '../core.js';
import { appbar, btn, textBtn, cta, tag, cardImg, yamu, money, keypad, shuffled, pinDots, check, seg, field, icon } from '../ui.js';
import * as store from '../store.js';
import * as P from '../data/payment.js';
import * as perf from '../data/perf.js';
import { won } from '../fmt.js';

const mockTag = () => tag('모의 결제', 'warning', 'pay-mock');
const mmss = sec => { const v = Math.max(0, sec); return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
const secsLeft = until => Math.max(0, Math.ceil((until - Date.now()) / 1000));
/** 즉시할인이면 실제로 빠진 금액, 아니면 결제 금액 */
const paidOf = r => (r.kind === 'INSTANT' && r.charged != null ? r.charged : r.amount);

// ── 코드 그림 — 테마와 무관하게 흰 바탕 위 검정 ──
function barcodeSvg(value) {
  const m = P.code128(value);
  let d = '';
  for (let x = 0; x < m.length;) {
    if (!m[x]) { x++; continue; }
    let w = 0; while (m[x + w]) w++;
    d += `M${x} 0h${w}v1h-${w}z`;
    x += w;
  }
  return raw(`<svg class="pay-bar" viewBox="0 0 ${m.length} 1" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="결제 바코드"><rect width="${m.length}" height="1" fill="#fff"/><path d="${d}" fill="#000"/></svg>`);
}
function qrSvg(value) {
  const q = P.qrMatrix(value), n = q.length;
  let d = '';
  q.forEach((row, y) => row.forEach((v, x) => { if (v) d += `M${x} ${y}h1v1h-1z`; }));
  return raw(`<svg class="pay-qr" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="결제 QR 코드"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`);
}

// ───────────────────────── P-06 결제 코드 · 취소 코드 ─────────────────────────

const codeDef = {
  id: 'P-06', label: '결제 코드', group: '결제', white: true, demo: { demo: true },
  setup(s) {
    P.unlockIfDue();
    const cancelId = s.def.name === 'cancelCode' ? Number(s.params.id ?? 1001) : null;
    s.state = { phase: 'auth', busy: false, code: null, cancelId, target: cancelId != null ? P.receiptOf(cancelId) : null };
  },
  view(s) {
    const st = s.state;
    const title = st.cancelId != null ? '결제 취소' : '결제하기';
    let body, bottom = '';
    if (st.phase === 'code') body = codeBody(s);
    else if (st.phase === 'expired') {
      body = html`<div class="pay-msg"><div class="t-title-l">시간이 지났어요</div><div class="t-body-m c3">새 코드를 받아 매장에 보여 주세요</div></div>`;
      bottom = cta(btn('새 코드 받기', { act: 'renew', loading: st.busy }));
    } else {
      body = html`<div class="pay-auth"><span class="pay-lock">${raw(icon('Lock', 32))}</span><div class="t-title-l">인증하면 결제 코드가 열려요</div><div class="t-body-m c3">매장 단말이 찍으면 결제 요청이 와요</div></div>`;
      bottom = cta(btn('결제 코드 열기', { act: 'open', loading: st.busy }));
    }
    return html`${appbar({ title, back: 'close', right: mockTag() })}<div class="body pay-col">${body}<div class="gap24"></div></div>${bottom}`;
  },
  mounted(s) {
    if (nav.top !== s) return;                       // 바로 가기로 아래에 깔릴 때(P-06a)는 인증 전 모습 그대로
    if (s.params.demo) { showCode(s, P.issueCode()); return; }
    // 화면이 열리면 바로 본인 확인(간편 비밀번호)
    s.state.busy = true; s.render();
    s.after(ui.still ? 0 : 120, () => { if (nav.top === s) openPin(s); });
  },
  resume(s, r) {
    if (r?.pin) { issue(s); return; }
    if (s.state.phase === 'auth' || s.state.busy) s.set({ busy: false });
  },
  leave(s) { if (s.def.name === 'payCode' || s.state.phase === 'code') P.closeCode(); },
  act: {
    open(s) { if (!s.state.busy) openPin(s); },
    renew(s) { renew(s); },
  },
};
route('payCode', codeDef);
route('cancelCode', { ...codeDef, id: undefined, label: '취소 코드', demo: { id: 1001 } });

function codeBody(s) {
  const { code, cancelId, target } = s.state;
  const left = ui.still ? code.life : secsLeft(code.expires);
  const hint = cancelId != null ? `${target ? `${target.merchant} ${won(paidOf(target))}원 ` : ''}결제를 취소하려면 매장에 이 코드를 보여 주세요` : '매장에서 스캔하면 바로 넘어가요';
  return html`
    <div class="pay-codecard">
      ${barcodeSvg(code.token)}
      <div class="pay-num"><span class="t-sub c3">결제번호</span><b class="pay-num-v">${P.groupCode(code.token)}</b></div>
      ${qrSvg(`yamu://pay/${code.token}`)}
    </div>
    <div class="pay-timer"><span class="t-body-m c3">남은 시간</span><b class="${cx('t-value pay-left', left <= 30 && 'cw')}">${mmss(left)}</b><button class="btn-compact sm" data-act="renew">새 코드</button></div>
    <div class="pay-hint t-title-m">${hint}</div>`;
}

function openPin(s) {
  s.state.busy = true;
  nav.go('payPin', { cancel: s.state.cancelId != null });
}
/** 인증 뒤 코드 발급(0.4초) */
function issue(s) {
  s.set({ busy: true });
  s.after(400, () => showCode(s, P.issueCode()));
}
/** 새 코드 — 10분 안이면 인증 없이, 아니면 다시 본인 확인 */
function renew(s) {
  if (s.state.busy) return;
  const c = P.reissueCode();
  if (!c) { openPin(s); return; }
  s.set({ busy: true });
  s.after(250, () => showCode(s, c));
}
function showCode(s, code) {
  [s.tickT, s.scanT].forEach(t => t && s.clear(t));
  s.set({ phase: 'code', code, busy: false });
  if (ui.still) return;                               // 확인용 스크린샷은 03:00에 멈춘 모습
  s.tickT = s.every(1000, () => {
    const left = secsLeft(code.expires);
    const el = s.q('.pay-left');
    if (el) { el.textContent = mmss(left); el.classList.toggle('cw', left <= 30); }
    if (left <= 0) { [s.tickT, s.scanT].forEach(t => s.clear(t)); s.set({ phase: 'expired' }); }
  });
  // 3초 뒤 가짜 가맹점이 찍음 — 결제 코드는 결제 요청, 취소 코드는 매장에서 취소
  s.scanT = s.after(3000, () => {
    if (nav.top !== s || s.state.phase !== 'code') return;
    [s.tickT].forEach(t => s.clear(t));
    if (s.state.cancelId != null) {
      P.cancelPayment(s.state.cancelId);
      bump();
      nav.pop();
      snack('결제를 취소했어요');
      return;
    }
    P.scanRequest();
    nav.go('payConfirm', {}, { replace: true });
  });
}

// ───────────────────────── P-06a 본인 확인(간편 비밀번호) ─────────────────────────

route('payPin', {
  id: 'P-06a', label: '결제 코드 인증', group: '결제', white: true, under: 'payCode',
  setup(s) {
    P.unlockIfDue();
    s.state = { input: '', error: P.isLocked() ? P.lockMessage() : null, busy: false, order: shuffled(), shake: false };
    if (P.isLocked()) s.after(P.pay.lockUntil - Date.now() + 50, () => { P.unlockIfDue(); s.set({ error: null }, 'head'); });
  },
  parts: {
    head(s) {
      const st = s.state;
      const cancel = !!s.params.cancel;
      return html`
        <h1 class="t-headline-s pay-pin-title">${cancel ? '간편 비밀번호로\n취소 코드를 열어요' : '간편 비밀번호로\n결제 코드를 열어요'}</h1>
        <p class="${cx('t-body-m', st.error ? 'ce' : 'c2')}" ${st.error ? raw('role="alert"') : ''}>${st.error || (cancel ? '인증하면 취소 코드가 보여요' : '인증하면 결제 코드가 보여요')}</p>
        ${pinDots(6, st.input.length, { error: !!st.error && st.input.length === 0, shake: st.shake })}`;
    },
    pad: s => keypad({ mode: 'pin', order: s.state.order }),
  },
  view(s) {
    return html`${appbar({ title: '본인 확인' })}<div class="body pay-pin">${s.part('head')}</div>${s.part('pad', 'class="pay-pad"')}`;
  },
  act: {
    key(s, el) {
      const st = s.state, k = el.dataset.key;
      if (st.busy || P.isLocked()) return;
      if (k === 'shuffle') { s.set({ order: shuffled() }, 'pad'); return; }
      const input = k === 'del' ? st.input.slice(0, -1) : st.input.length < 6 ? st.input + k : st.input;
      s.set({ input, error: null, shake: false }, 'head');
      if (input.length < 6) return;
      st.busy = true;
      s.after(500, () => {
        const r = P.verifyPin(input);
        if (r.ok) { st.busy = false; nav.pop({ pin: true }); return; }
        // 틀림 — 지우고 · 흔들고 · 다시 섞기
        Object.assign(st, { busy: false, input: '', error: r.error, shake: true, order: shuffled() });
        s.refresh('head'); s.refresh('pad');
        if (r.locked) s.after(P.pay.lockUntil - Date.now() + 50, () => { P.unlockIfDue(); s.set({ error: null, shake: false }, 'head'); });
      });
    },
  },
});

// ───────────────────────── P-06c 결제 요청 확인 · P-06e 거절 ─────────────────────────

const RING_R = 9, RING_C = 2 * Math.PI * RING_R;
const confirmDef = {
  id: 'P-06c', label: '결제 요청 확인', group: '결제', white: true,
  setup(s) {
    let req = P.pay.request;
    if (!req || req.done || (req.deadline < Date.now() && !req.expired)) req = P.scanRequest();
    s.req = req;
    s.state = { rejecting: false, anim: null };
  },
  parts: {
    list: s => requestList(s),
    foot: s => requestButtons(s),
  },
  view(s) {
    return html`${appbar({ title: '결제 확인', back: false, right: mockTag() })}<div class="body pay-req">${requestHead(s)}${s.part('list')}<div class="gap24"></div></div>${s.part('foot', 'class="pay-foot"')}`;
  },
  mounted(s) { startDeadline(s); },
  resume(s, r) {
    s.render();
    if (r?.declined) startDeadline(s);
  },
  back(s) {
    if (s.req.expired || s.req.done) { nav.pop(); return true; }
    askReject(s);
    return true;
  },
  act: {
    pick(s, el) {
      const req = s.req, id = Number(el.dataset.card);
      if (req.expired || req.declinedIds.includes(id) || req.selected === id) return;
      req.selected = id; req.months = null;
      s.state.anim = id;
      s.refresh('list'); s.refresh('foot');
      s.state.anim = null;
    },
    months(s, el) { s.req.months = Number(el.dataset.v) || null; s.refresh('list'); },
    approve(s) {
      const req = s.req;
      if (req.expired || s.state.rejecting) return;
      const c = req.cards.find(x => x.card === req.selected);
      if (!c || req.declinedIds.includes(c.card)) return;
      req.declined = null;
      nav.go('payProcessing', { card: c.card });
    },
    reject(s) { askReject(s); },
    close() { nav.pop(); },
  },
};
route('payConfirm', confirmDef);
route('payRejected', {
  ...confirmDef, id: 'P-06e', label: '결제 거절',
  mounted(s) { startDeadline(s); if (nav.top === s) s.after(ui.still ? 0 : 300, () => askReject(s)); },
});

function requestHead(s) {
  const req = s.req;
  const left = ui.still ? req.life : secsLeft(req.deadline);
  const timer = req.expired
    ? html`<div class="pay-due off">${ring(0, true)}<span class="t-title-s c2">확인 시간이 지났어요 · 결제되지 않았어요</span></div>`
    : html`<div class="pay-due">${ring(left / req.life)}<span class="t-sub c3">남은 시간</span><b class="${cx('t-value pay-due-v', left <= 10 ? 'cw' : 'cp')}">${mmss(left)}</b></div>`;
  return html`<div class="pay-req-head">
    <h1 class="t-headline-s">결제 요청이 왔어요</h1>
    ${money(req.amount, 't-amount-l pay-amt')}
    <div class="t-body-l c2">${req.merchant} · ${req.category}</div>
    ${timer}
  </div>`;
}
/** 남은 시간 링 — 12시에서 시계 방향으로 남은 몫 */
function ring(frac, grey = false) {
  return raw(`<svg class="${cx('pay-ring', grey && 'grey')}" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="${RING_R}" class="tr"/><circle cx="10" cy="10" r="${RING_R}" class="arc" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C * (1 - frac)}"/></svg>`);
}

function requestList(s) {
  const req = s.req;
  const sel = req.cards.find(c => c.card === req.selected);
  const gap = P.pickGap(req);
  const opts = sel && !req.declinedIds.includes(sel.card) ? sel.months : [];
  return html`
    ${sel ? html`<div class="${cx('pay-art', s.state.anim && 'swap')}">${cardImg(store.cardById(sel.card), 'full')}</div>` : ''}
    <div class="t-sub c3">이 결제에서 혜택이 큰 순서예요</div>
    <div class="pay-cards" role="radiogroup">${req.cards.map(c => cardRow(s, c))}</div>
    ${gap ? html`<div class="pay-gap t-sub c2">${gap.pickSelected ? '야무픽이 ' : '야무픽으로 내면 '}<b class="cp">${won(gap.won)}원</b>${gap.pickSelected ? ' 더 아껴요' : ' 더 아낄 수 있어요'}</div>` : ''}
    ${opts.length ? html`<div class="pay-months">${seg([[0, '일시불'], ...opts.map(m => [m, `${m}개월`])], req.months || 0, 'months')}</div>` : ''}
    ${req.declined ? html`<div class="pay-declined t-body-m ce" role="alert">${req.declined}</div>` : ''}`;
}

function cardRow(s, c) {
  const req = s.req;
  const declined = req.declinedIds.includes(c.card);
  const selected = req.selected === c.card;
  const chosen = selected && !declined;
  const large = (c.pick || chosen) && !declined;
  const shake = req.shakeCard === c.card;
  if (shake) req.shakeCard = null;                     // 한 번만 흔듦
  const kindTag = P.KIND_TAG[c.kind];
  return html`<div class="${cx('pay-crow', chosen && 'on', large && 'lg', declined && 'off', s.state.anim === c.card && 'grow', shake && 'shake')}" ${!declined && !req.expired ? raw(`data-act="pick" data-card="${c.card}"`) : ''} role="radio" aria-checked="${selected}">
    <div class="pay-crow-top">
      ${cardImg(store.cardById(c.card), 44)}
      <div class="pay-crow-main">
        ${c.pick ? html`<span class="pay-pick">야무픽</span>` : tag(`${c.rank}순위`)}
        <div class="${cx('pay-crow-name', large ? 't-card-title' : 't-title-s c2 ellipsis')}">${c.name}</div>
        ${declined ? html`<div class="t-sub c3">이 결제에서 거절된 카드예요</div>` : ''}
      </div>
      ${!large && !declined ? html`<div class="pay-crow-val">${c.benefit > 0 ? html`<b class="t-value c2">${won(c.benefit)}원</b>${kindTag ? html`<span class="t-body-s c3">${kindTag}</span>` : ''}` : html`<span class="t-sub c3">혜택 없음</span>`}</div>` : ''}
      ${!declined ? check(selected) : ''}
    </div>
    ${large ? html`<div class="pay-crow-ben">${kindTag ? tag(kindTag) : ''}<div class="${cx('t-card-title', c.pick && 'cp')}">${P.benefitHeadline(c) || '혜택 없음'}</div></div>` : ''}
  </div>`;
}

function requestButtons(s) {
  const req = s.req;
  if (req.expired) return cta(btn('닫기', { act: 'close' }));
  const c = req.cards.find(x => x.card === req.selected && !req.declinedIds.includes(x.card));
  const label = !c ? '결제할 카드를 골라 주세요' : req.declined ? `${c.brand}${perf.dirParticle(c.brand)} 다시 결제` : P.payButtonLabel(c, req.amount);
  return cta(html`${btn(label, { act: 'approve', disabled: !c || s.state.rejecting })}<div class="secondary">${textBtn('거절', { act: 'reject', cls: 'pay-reject' })}</div>`);
}

/** 확인 마감 — 링은 매끄럽게, 숫자는 1초마다. 10초 남으면 주황 */
function startDeadline(s) {
  const req = s.req;
  if (s.dueT) s.clear(s.dueT);
  if (ui.still || req.expired) return;
  s.dueT = s.every(100, () => {
    const ms = req.deadline - Date.now();
    const left = secsLeft(req.deadline);
    const arc = s.q('.pay-ring .arc'), v = s.q('.pay-due-v');
    if (arc) { arc.setAttribute('stroke-dashoffset', RING_C * (1 - Math.max(0, ms) / (req.life * 1000))); arc.classList.toggle('warn', left <= 10); }
    if (v) { v.textContent = mmss(left); v.classList.toggle('cw', left <= 10); v.classList.toggle('cp', left > 10); }
    if (ms <= 0) {
      s.clear(s.dueT);
      req.expired = true;
      if (P.pay.request === req) P.pay.request = null;
      if (s.alive) s.render();
    }
  });
}

async function askReject(s) {
  if (s.asking || s.req.expired) return;
  s.asking = true;
  const ok = await dialog({ title: '결제를 거절할까요?', text: '가맹점에는 결제되지 않았다고 표시돼요', ok: '거절', cancel: '닫기' });
  s.asking = false;
  if (!ok || !s.alive || s.req.expired) return;
  s.set({ rejecting: true }, 'foot');
  s.after(400, () => {
    s.req.done = true;
    if (P.pay.request === s.req) P.pay.request = null;
    nav.pop();
    snack('결제를 거절했어요');
  });
}

// ───────────────────────── P-06d 결제 중 ─────────────────────────

route('payProcessing', {
  id: 'P-06d', label: '결제 중', group: '결제', under: 'payConfirm', statusOnDark: true, demo: { demo: true },
  setup(s) {
    s.req = P.pay.request || P.requestOrDemo();
    s.card = s.req.cards.find(x => x.card === (s.params.card ?? s.req.selected)) || s.req.cards[0];
  },
  view(s) {
    return html`<div class="${cx('pay-wait', ui.still && 'still')}" role="status" aria-label="결제하고 있어요">
      <div class="pay-wait-in">
        <div class="pay-halo"></div>
        <div class="pay-disc">
          <span class="pay-yc"><img src="img/yamu/card.webp" alt=""></span>
          <svg class="pay-wring" viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="72" pathLength="1"/></svg>
        </div>
        <div class="pay-wait-title t-title-l">결제하고 있어요</div>
        <div class="pay-pill t-body-m">${s.card.brand} · ${won(s.req.amount)}원</div>
      </div>
    </div>`;
  },
  mounted(s) {
    if (nav.top !== s || (ui.still && s.params.demo)) return;
    s.after(900, () => finishApprove(s));
  },
  back() { return true; },   // 승인을 기다리는 동안은 아무 일도 없음
});

function finishApprove(s) {
  const req = s.req;
  if (req.deadline < Date.now()) {          // 승인 중 마감
    req.expired = true; P.pay.request = null;
    nav.pop({ expired: true });
    return;
  }
  const res = P.approve(req, s.card.card, req.months);
  if (res.declined) {
    const d = res.declined;
    req.declinedIds.push(s.card.card);
    const usable = c => !req.declinedIds.includes(c.card);
    const next = d.suggested && req.cards.some(c => c.card === d.suggested && usable(c)) ? d.suggested : req.cards.find(usable)?.card;
    req.declined = `${d.message} · ${d.left}번 더 할 수 있어요`;
    req.selected = next ?? req.selected;
    req.months = null;
    if (d.left > 0) req.shakeCard = s.card.card;
    nav.pop({ declined: true });
    return;
  }
  req.done = true;
  bump();
  // 결제 코드 · 확인 · 대기를 모두 걷고 결제 완료로
  const i = nav.stack.findIndex(x => x.name === 'payConfirm' || x.name === 'payRejected');
  const below = i > 0 ? nav.stack[i - 1].name : null;
  nav.go('payDone', { id: res.receipt.id }, below ? { popTo: below } : { replace: true });
}

// ───────────────────────── P-07 결제 완료 ─────────────────────────

const goHome = () => nav.tab('home');
route('payDone', {
  id: 'P-07', label: '결제 완료', group: '결제', white: true, demo: { id: 1001 },
  setup(s) {
    s.r = P.receiptOf(Number(s.params.id ?? 1001));
    s.roll = !!s.r.justPaid && s.r.perfCounted && s.r.perfBefore != null && s.r.perfTotalAfter != null && !ui.still;
    s.r.justPaid = false;
  },
  view(s) {
    const r = s.r;
    const canceled = !!r.canceled;
    const instant = r.kind === 'INSTANT' && r.charged < r.amount && !canceled ? `${won(r.amount)}원에서 ${won(r.amount - r.charged)}원 바로 할인` : null;
    return html`
      ${appbar({ title: '', back: 'close', backAct: 'home', right: mockTag() })}
      <div class="body pay-done">
        <div class="pay-done-head">
          ${yamu('pay', 'm', 'enter')}
          <h1 class="t-headline-s">${canceled ? '결제를 취소했어요' : '결제를 마쳤어요'}</h1>
          ${money(paidOf(r), 't-amount-l pay-amt')}
          ${instant ? html`<div class="t-body-m c2">${instant}</div>` : ''}
          <div class="t-body-m c3 pay-from">${r.merchant} · ${P.paidAtLabel(r.paidAt)}</div>
        </div>
        <div class="divider pay-mx"></div>
        <div class="pay-done-rows">
          ${canceled ? html`<div class="t-body-m c2" style="padding:12px 0">돌려받는 금액은 거래 상세에서 볼 수 있어요</div>` : receiptLines(s)}
        </div>
        <div class="pay-done-more"><button class="btn-compact" data-act="detail">거래 상세</button></div>
        <div class="gap24"></div>
      </div>
      ${cta(btn('홈으로', { act: 'home' }))}`;
  },
  mounted(s) { if (s.roll) flyChip(s); },
  resume(s) { s.render(); },
  back() { goHome(); return true; },
  act: {
    home: goHome,
    detail(s) { nav.go('paymentDetail', { id: s.r.id }); },
    perf(s) { nav.go('cardPerf', { card: s.r.card }); },
  },
});

function receiptLines(s) {
  const r = s.r;
  const rows = [];
  if (r.benefitName) rows.push(html`<div class="kv pay-kv48"><div class="k">${r.brand} ${r.benefitName}</div><div class="v cp">${won(r.benefit)}원 할인</div></div>`);
  if (r.check) {
    rows.push(html`<div class="kv pay-kv48"><div class="k">계좌에서 출금</div><div class="v">${won(r.charged)}원</div></div>`);
    if (r.balanceAfter != null) rows.push(html`<div class="kv pay-kv48"><div class="k">남은 잔액</div><div class="v">${won(r.balanceAfter)}원</div></div>`);
  } else if (r.billAmount != null) {
    const months = r.months ? ` · ${r.months}개월 할부` : '';
    rows.push(html`<div class="kv pay-kv48"><div class="k">${r.billDate.getMonth() + 1}월 ${r.billDate.getDate()}일 청구${months}</div><div class="v">${won(r.billAmount)}원</div></div>`);
  }
  if (!r.perfCounted) rows.push(html`<div class="kv pay-kv48"><div class="k">${r.perfMonth}월 실적</div><div class="v">이 결제는 빠져요</div></div>`);
  else {
    const total = r.perfTotalAfter, target = r.perfTarget;
    const sub = total != null && target != null ? `기준 ${won(target)}원 · ${total >= target ? '달성' : `${won(target - total)}원 남았어요`}` : null;
    const shown = s.roll ? r.perfBefore : total;
    rows.push(html`<div class="kv tap pay-kv52" data-act="perf">
      <div class="k"><div class="row" style="gap:6px">${r.brand} ${r.perfMonth}월 실적<span class="est" style="margin-left:0">추정치</span></div>${sub ? html`<div class="ks">${sub}</div>` : ''}</div>
      <div class="v pay-perf-v">${total != null ? `${won(shown)}원` : `+${won(r.perfRecognized)}원`}</div>${raw(icon('ChevronRight', 24, 'c3'))}
    </div>`);
  }
  return rows;
}

/** 실적 칩 '+15,000원' — 0.2초에 가맹점 줄에 나타나 0.35초부터 실적 합계로 날아가고, 1.3초에 합계의 바뀐 자리만 굴러감 */
function flyChip(s) {
  const r = s.r;
  const host = s.q('.pay-done'), from = s.q('.pay-from'), to = s.q('.pay-perf-v');
  if (!host || !from || !to) return;
  const k = ui.scale || 1;
  const hb = host.getBoundingClientRect(), fb = from.getBoundingClientRect(), tb = to.getBoundingClientRect();
  const chip = document.createElement('span');
  chip.className = 'pay-chip';
  chip.textContent = `+${won(r.perfRecognized)}원`;
  host.appendChild(chip);
  const cw = chip.offsetWidth, ch = chip.offsetHeight;
  const x0 = (fb.left + fb.width / 2 - hb.left) / k - cw / 2, y0 = (fb.top + fb.height / 2 - hb.top) / k + host.scrollTop - ch / 2;
  const x1 = (tb.left + tb.width / 2 - hb.left) / k - cw / 2, y1 = (tb.top + tb.height / 2 - hb.top) / k + host.scrollTop - ch / 2;
  chip.style.left = x0 + 'px'; chip.style.top = y0 + 'px';
  s.after(200, () => chip.classList.add('in'));
  s.after(350, () => { chip.classList.add('fly'); chip.style.transform = `translate(${x1 - x0}px, ${y1 - y0}px) scale(.9)`; });
  s.after(1000, () => chip.classList.add('out'));
  s.after(1300, () => { chip.remove(); rollNumber(s, s.q('.pay-perf-v'), r.perfBefore, r.perfTotalAfter); });
}
/** 바뀐 자리만 위로 굴러감(자리마다 45ms 늦게) */
function rollNumber(s, el, from, to) {
  if (!el) return;
  const a = won(from), b = won(to);
  if (a.length !== b.length) { el.textContent = `${b}원`; return; }
  let k = 0;
  el.innerHTML = [...b].map((ch, i) => (ch === a[i] ? ch : `<span class="pay-roll" aria-hidden="true"><span style="animation-delay:${(k++) * 45}ms">${a[i]}<br>${ch}</span></span>`)).join('') + '원';
  s.after(620 + k * 45 + 60, () => { el.textContent = `${b}원`; });   // 다 굴러가면 글자로
}

// ───────────────────────── P-08 거래 상세 ─────────────────────────

route('paymentDetail', {
  id: 'P-08', label: '거래 상세', group: '결제', white: true, bar: true, demo: { id: 1001 },
  setup(s) { s.r = P.receiptOf(Number(s.params.id ?? 1001), s.params); },   // 결제 내역 줄에서 열면 넘긴 값으로
  view(s) {
    const r = s.r;
    const sc = store.cardById(r.card);
    const canceled = !!r.canceled;
    const instant = r.kind === 'INSTANT' && r.charged < r.amount && !canceled ? `${won(r.amount)}원에서 ${won(r.amount - r.charged)}원 바로 할인` : null;
    return html`
      ${appbar({ title: '거래 상세', right: mockTag() })}
      <div class="body pay-dt">
        <div class="pay-dt-head">
          <div class="t-body-l c2">${r.merchant} · ${r.category} · ${P.paidAtLabel(r.paidAt)}</div>
          <div class="pay-dt-amt">${money(paidOf(r), 't-amount-l pay-amt')}${canceled ? tag('취소') : ''}</div>
          ${instant ? html`<div class="t-body-m c2" style="margin-top:6px">${instant}</div>` : ''}
        </div>
        <div class="divider pay-mx"></div>
        <div class="pay-dt-sec">
          <div class="kv sm"><div class="k">결제 카드</div><div class="v pay-dt-card">${cardImg(sc, 44)}<span class="pay-dt-cv"><span class="ellipsis">${r.cardName}</span><span class="pay-l4">•••• ${r.last4}</span></span></div></div>
          ${r.pickLabel || r.rank ? html`<div class="pay-rank t-sub c3">${r.pickLabel || `추천 ${r.rank}순위`}</div>` : ''}
          <div class="kv sm"><div class="k">승인번호</div><div class="v">${r.approvalNo}</div></div>
          <div class="pay-memo tap" data-act="memo" role="button"><span class="t-body-m c2">메모</span><span class="${cx('t-title-s pay-memo-v', r.memo ? 'c1' : 'cp')}">${r.memo || '메모 남기기'}</span>${raw(icon('ChevronRight', 24, 'c3'))}</div>
        </div>
        <div class="divider pay-mx"></div>
        ${canceled ? canceledLines(r) : benefitLines(r)}
        ${!canceled ? html`<div class="pay-dt-cancel">${textBtn('결제 취소', { act: 'cancel', cls: 'sm' })}</div>` : ''}
        <div class="gap24"></div>
      </div>`;
  },
  resume(s) { s.render(); },
  act: {
    memo(s) { openMemo(s); },
    cancel(s) { nav.go('cancelCode', { id: s.r.id }); },
  },
});

function benefitLines(r) {
  const total = r.perfTotalAfter, target = r.perfTarget;
  const perfV = !r.perfCounted ? '이 결제는 빠져요' : total != null && target != null ? `${won(total)} / ${won(target)}원` : `+${won(r.perfRecognized)}원`;
  return html`<div class="pay-dt-sec">
    <div class="pay-dt-title"><span class="t-title-m">혜택 · 실적</span><span class="est" style="margin-left:0">추정치</span></div>
    ${r.benefitName ? html`<div class="kv sm"><div class="k">${r.benefitName}</div><div class="v cp">${won(r.benefit)}원 할인</div></div>` : ''}
    <div class="kv sm"><div class="k">${r.brand} ${r.perfMonth}월 실적</div><div class="v">${perfV}</div></div>
  </div>`;
}
function canceledLines(r) {
  return html`<div class="pay-dt-sec">
    <div class="pay-dt-title"><span class="t-title-m">취소</span></div>
    <div class="kv sm"><div class="k">취소한 때</div><div class="v">${P.paidAtLabel(r.canceled.at)}</div></div>
    ${r.check ? html`<div class="kv sm"><div class="k">계좌로 돌려받음</div><div class="v">${won(r.charged)}원</div></div>` : html`<div class="kv sm"><div class="k">청구</div><div class="v">청구에서 빠져요</div></div>`}
    <div class="t-body-s c3" style="padding-top:8px">이 결제로 쌓인 실적과 혜택 한도는 되돌렸어요</div>
  </div>`;
}

/** 메모 — 나만 보는 한 줄(100자) */
function openMemo(s) {
  const r = s.r;
  const initial = r.memo || '';
  let text = initial, saving = false;
  const norm = v => v.trim().replace(/\s+/g, ' ');
  const h = sheet({
    title: '메모',
    body: () => html`
      <div class="t-body-m c2">나만 볼 수 있고 소비분석 · 추천에는 쓰지 않아요</div>
      <div class="gap16"></div>
      ${field({ label: '메모', value: text, placeholder: '예: 팀 회식 1/N 정산 예정', help: `${[...norm(text)].length}/100자`, maxlength: 100 })}
      <div class="gap20"></div>
      <div class="cta-pair">${initial ? btn('지우기', { neutral: true, act: 'clear' }) : ''}${btn('저장', { act: 'save', disabled: norm(text) === initial })}</div>`,
    acts: {
      save: () => save(text),
      clear: () => save(''),
    },
  });
  const inp = h.el.querySelector('input');
  const box = h.el.querySelector('.tf');
  inp.addEventListener('focus', () => box.classList.add('focus'));
  inp.addEventListener('blur', () => box.classList.remove('focus'));
  inp.addEventListener('input', () => {
    text = inp.value;
    h.el.querySelector('.tf .help').textContent = `${[...norm(text)].length}/100자`;
    const b = h.el.querySelector('[data-act="save"]');
    if (b) b.disabled = norm(text) === initial || saving;
  });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && norm(text) !== initial) save(text); });
  setTimeout(() => inp.focus(), 320);
  function save(v) {
    if (saving) return;
    saving = true;
    const b = h.el.querySelector(v ? '[data-act="save"]' : '[data-act="clear"]');
    if (b) { b.classList.add('loading'); b.innerHTML = '<span class="spin"></span>'; }
    setTimeout(() => {
      const t = norm(v);
      r.memo = t || null;
      h.close();
      bump();
      if (s.alive) s.render();
      snack(t ? '메모를 남겼어요' : '메모를 지웠어요');
    }, 400);
  }
}
