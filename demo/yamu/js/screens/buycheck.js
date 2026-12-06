// 이거 사도 될까? — 금액(I-01 · I-01i) · 조건(I-01b) · 결과(I-02) · 계획 저장(I-05). 원본 feature/forecast/BuyCheck · BuyCheckResult · BuyCheckChart
import { route, html, raw, cx, nav, bump, snack, sheet, ui } from '../core.js';
import { appbar, btn, cta, tag, keypad, field, seg, chip, check, kv, icon, yamu } from '../ui.js';
import { won, TODAY, sameDay, md, mdDow, mKo, mKoDow, koMoney } from '../fmt.js';
import * as F from '../data/forecast.js';
import { mountChart, legend, axisRow, dayKo, pickDate } from './forecast.js';

const G = '잔고예보·이거사도될까';
const ICO = (n, s, c) => raw(icon(n, s, c));
const MAX = 100_000_000_000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const signedWon = n => `${n > 0 ? '+' : ''}${won(n)}원`;

// ═════════ I-01 금액 ═════════
const inputDef = {
  group: G, white: true, under: 'forecast',
  setup(s) { s.state = { amount: +(s.params.amount || 0), title: s.params.title || '', focus: false }; },
  view(s) {
    const st = s.state;
    return html`
      ${appbar({ title: '이거 사도 될까?' })}
      <div class="body bc-in">
        <h1 class="t-headline-s bc-head">얼마짜리를 살지<br>알려 주세요</h1>
        <div class="t-body-s cp bc-lab">가격</div>
        <div class="bc-amt"><span class="${cx('bc-num', !st.amount && 'ph')}">${won(st.amount)}</span><i class="bc-caret"></i><span class="bc-sp"></span><span class="t-title-l c2 bc-won">원</span></div>
        <div class="t-body-s c3 bc-hint">${st.amount >= 10_000 ? koMoney(st.amount) : ''}</div>
        <div style="height:23px"></div>
        ${field({ label: '무엇을 사나요 (선택)', value: st.title, name: 'title', placeholder: '태블릿', maxlength: 30 })}
      </div>
      ${cta(btn('다음', { act: 'next', disabled: !st.amount }))}
      <div class="bc-pad">${keypad({ mode: 'amount', act: 'key' })}</div>`;
  },
  rendered(s) {
    const i = s.q('input[name="title"]'), tf = i.closest('.tf');
    i.addEventListener('focus', () => { tf.classList.add('focus'); s.el.classList.add('bc-typing'); });
    i.addEventListener('blur', () => { tf.classList.remove('focus'); s.el.classList.remove('bc-typing'); });
    i.addEventListener('input', () => { s.state.title = i.value; });
    i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); });
  },
  act: {
    key(s, el) {
      const k = el.dataset.key, st = s.state;
      let v = st.amount;
      if (k === 'del') v = Math.floor(v / 10);
      else if (k === '00') v = v * 100;
      else v = v * 10 + +k;
      if (v > MAX) return;
      st.amount = v;
      const n = s.q('.bc-num');
      n.textContent = won(v); n.classList.toggle('ph', !v);
      s.q('.bc-hint').textContent = v >= 10_000 ? koMoney(v) : '';
      s.q('.cta .btn').disabled = !v;
    },
    next(s) {
      const st = s.state;
      if (!st.amount) return;
      nav.go('buyCheckCond', { amount: st.amount, title: (st.title || '').trim() || null });
    },
  },
};
route('buyCheck', { ...inputDef, id: 'I-01', label: '이거사도 될까' });
// 금액을 넣은 모습(I-01i) — 같은 화면, 400,000원이 들어 있는 상태
route('buyCheckAmount', { ...inputDef, id: 'I-01i', label: '이거사도 될까 · 금액 입력', demo: { amount: 400_000 } });

// ── 조건 시트들(I-01b · I-02 같이 씀) ──
const radio = (title, sub, on, act, data = '', o = {}) => html`<div class="${cx('bc-radio tap', o.dim && 'dim')}" data-act="${act}" ${raw(data)} role="radio" aria-checked="${on}">${check(on)}<div class="bc-radio-m"><div class="t-title-m">${title}</div>${sub ? html`<div class="t-body-s c3">${sub}</div>` : ''}</div>${o.chev ? ICO('ChevronRight', 18, 'c3') : ''}</div>`;
function categorySheet(cur, onPick) {
  const h = sheet({
    body: html`<div class="t-title-l bc-sh-h">업종</div>
      ${F.CATEGORIES.filter(c => c.supported).map(c => radio(c.name, null, c.code === cur, 'cat', `data-v="${c.code}"`))}`,
    acts: { cat: el => { h.close(); onPick(el.dataset.v); } },
  });
}
function brandSheet(cat, cur, onPick) {
  const list = F.MERCHANTS[cat] || [];
  const h = sheet({
    body: html`<div class="t-title-l bc-sh-h">${F.categoryOf(cat)?.name} 브랜드</div>
      ${radio('고르지 않음', '업종 혜택만 계산해요', cur == null, 'brand', 'data-v=""')}
      ${list.length ? list.map(m => radio(m.name, null, m.id === cur, 'brand', `data-v="${m.id}"`)) : html`<div class="t-body-m c3 bc-sh-empty">이 업종에는 고를 브랜드가 없어요</div>`}`,
    acts: { brand: el => { h.close(); onPick(el.dataset.v ? +el.dataset.v : null); } },
  });
}
function cardSheet(cur, installment, onPick) {
  const h = sheet({
    body: html`<div class="t-title-l bc-sh-h">카드</div>
      ${installment ? html`<div class="t-body-s c3 bc-sh-sub">할부는 신용카드만 고를 수 있어요</div>` : ''}
      ${radio('혜택이 가장 큰 카드', '야무가 골라 드려요', cur == null, 'card', 'data-v=""')}
      ${F.SIM_CARDS.filter(c => !(installment && !c.credit)).map(c => radio(c.name, `${c.credit ? '신용카드' : '체크카드'}${c.inactive ? ' · 꺼 둔 카드' : ''}`, c.id === cur, 'card', `data-v="${c.id}"`, { dim: c.inactive }))}`,
    acts: { card: el => { h.close(); onPick(el.dataset.v ? +el.dataset.v : null); } },
  });
}
function monthsSheet(cur, onPick) {
  const h = sheet({
    body: html`<div class="t-title-l bc-sh-h">할부 개월</div><div style="height:12px"></div>
      <div class="chips">${F.INSTALLMENT_MONTHS.map(m => chip(`${m}개월`, m === cur, 'mon', { 'data-v': m }))}</div><div style="height:8px"></div>`,
    acts: { mon: el => { h.close(); onPick(+el.dataset.v); } },
  });
}
const cardName = id => (id == null ? null : F.simCard(id));

// ═════════ I-01b 조건 ═════════
route('buyCheckCond', {
  id: 'I-01b', label: '조건', group: G, white: true, under: 'buyCheck', demo: { amount: 400_000, category: 'HYPERMARKET' },
  setup(s) {
    const p = s.params;
    s.state = { amount: +p.amount || 0, title: p.title || null, category: p.category || null, merchant: null, channel: F.ONLINE_DEFAULT.includes(p.category) ? 'ONLINE' : 'OFFLINE', card: null, months: null, date: TODAY };
  },
  view(s) {
    const st = s.state;
    const shown = [...new Set([...F.POPULAR, ...(st.category ? [st.category] : [])])].map(F.categoryOf).filter(Boolean);
    const merchant = st.merchant && (F.MERCHANTS[st.category] || []).find(m => m.id === st.merchant);
    const c = cardName(st.card);
    const allowed = F.installmentAllowed(st.amount, st.card);
    const usable = F.SIM_CARDS.filter(x => !x.inactive).length;
    return html`
      ${appbar({ title: '이거 사도 될까?' })}
      <div class="body bc-cond">
        <div class="bc-fix"><span class="t-body-m c3">${[st.title, `${won(st.amount)}원`].filter(Boolean).join(' · ')}</span><button class="btn-text link bc-fix-btn" data-back>고치기</button></div>
        <h1 class="t-headline-s">어디서 어떻게 살지<br>알려 주세요</h1>
        <div style="height:24px"></div>
        <div class="t-body-s cp">어디서 (필수)</div>
        <div style="height:10px"></div>
        <div class="bc-chips">${shown.map(x => chip(x.name, x.code === st.category, 'cat', { 'data-v': x.code }))}${chip('전체 업종', false, 'allCat')}</div>
        <div style="height:8px"></div>
        <div class="${cx('bc-choice tap', !st.category && 'dim')}" data-act="brand" ${st.category ? '' : raw('aria-disabled="true"')}><span class="t-body-m c3 bc-choice-l">브랜드</span><span class="t-title-s">${merchant?.name || '고르지 않음'}</span><span class="bc-sp"></span>${ICO('ChevronRight', 18, 'c3')}</div>
        <div class="t-body-s c3">브랜드를 고르면 브랜드 혜택까지 계산해요</div>
        <div style="height:20px"></div><div class="divider"></div><div style="height:20px"></div>
        <div class="t-body-s cp">어떻게</div>
        <div style="height:10px"></div>
        ${seg([['OFFLINE', '매장에서'], ['ONLINE', '온라인으로']], st.channel, 'channel')}
        <div style="height:18px"></div>
        <div class="t-body-m c3">카드</div>
        ${radio('혜택이 가장 큰 카드', `내 카드 ${usable}장 중에서 골라 드려요`, st.card == null, 'best')}
        <div class="divider bc-div-in"></div>
        ${radio(c ? c.name : '직접 고르기', c ? (c.credit ? '신용카드' : '체크카드') : null, st.card != null, 'pickCard', '', { chev: true })}
        <div style="height:14px"></div>
        <div class="t-body-m c3">결제</div>
        <div style="height:8px"></div>
        ${allowed ? seg([['LUMP', '일시불'], ['INST', st.months ? `할부 ${st.months}개월` : '할부']], st.months ? 'INST' : 'LUMP', 'pay') : html`<div class="t-title-s">일시불</div>`}
        <div class="t-body-s c3 bc-note">할부는 신용카드로 5만 원 이상일 때만 볼 수 있어요</div>
        <div style="height:8px"></div>
        <div class="bc-date"><span class="t-body-m c3 bc-date-l">날짜</span><span class="t-title-m">${dayKo(st.date)}</span><span class="bc-sp"></span><button class="btn-text link bc-fix-btn" data-act="date">바꾸기</button></div>
        <div style="height:16px"></div>
      </div>
      ${cta(btn('사기 전후 비교하기', { act: 'compare' }))}`;
  },
  act: {
    cat(s, el) { pickCategory(s, el.dataset.v); },
    allCat(s) { categorySheet(s.state.category, v => pickCategory(s, v)); },
    brand(s) { if (s.state.category) brandSheet(s.state.category, s.state.merchant, v => s.set({ merchant: v })); },
    channel(s, el) { s.set({ channel: el.dataset.v }); },
    best(s) { s.set({ card: null }); },
    pickCard(s) { cardSheet(s.state.card, !!s.state.months, v => s.set({ card: v, months: v && !F.simCard(v)?.credit ? null : s.state.months })); },
    pay(s, el) {
      if (el.dataset.v === 'LUMP') { s.set({ months: null }); return; }
      monthsSheet(s.state.months, m => s.set({ months: m }));
    },
    date(s) { pickDate({ title: '구매일', value: s.state.date, min: TODAY, onPick: d => s.set({ date: d }) }); },
    compare(s) {
      const st = s.state;
      if (!st.category) { snack('어디서 살지 골라 주세요'); return; }
      nav.go('buyCheckResult', { amount: st.amount, title: st.title, category: st.category, merchant: st.merchant, channel: st.channel, card: st.card, months: st.months, date: st.date });
    },
  },
});
function pickCategory(s, code) {
  s.set({ category: code, merchant: null, channel: F.ONLINE_DEFAULT.includes(code) ? 'ONLINE' : 'OFFLINE' });
}

// ═════════ I-02 결과 ═════════
route('buyCheckResult', {
  id: 'I-02', label: '결과', group: G, under: 'buyCheckCond', demo: { amount: 400_000, category: 'HYPERMARKET', channel: 'OFFLINE' },
  setup(s) {
    const p = s.params;
    s.state = {
      q: { amount: +p.amount || 0, title: p.title || null, category: p.category, merchant: p.merchant ?? null, channel: p.channel || 'OFFLINE', card: p.card ?? null, months: p.months ?? null, date: p.date ? new Date(p.date) : TODAY },
      res: null, busy: true, day: 0, touched: false, intro: true,
    };
    if (ui.still) calc(s); else s.after(700, () => calc(s));
  },
  view(s) {
    const st = s.state, q = st.q, res = st.res, sim = res?.sim;
    const cat = F.categoryOf(q.category);
    const cardLabel = sim ? `${sim.card.name}${sim.card.recommended ? ' (추천)' : ''}` : q.card != null ? F.simCard(q.card)?.name : '혜택이 가장 큰 카드';
    return html`
      ${appbar({ title: '이거 사도 될까?' })}
      <div class="body pad-bottom bc-res">
        <div class="bc-rhead">
          <div class="t-headline-s">${[q.title, `${won(q.amount)}원`].filter(Boolean).join(' · ')}</div>
          <div class="bc-pills">
            <button class="bc-pill" data-act="pCard">${cardLabel}${ICO('ExpandMore', 16)}</button>
            <button class="bc-pill" data-act="pHow">${cat?.name || '업종'} · ${q.channel === 'ONLINE' ? '온라인' : '매장'} · ${q.months ? `할부 ${q.months}개월` : '일시불'}${ICO('ExpandMore', 16)}</button>
            <button class="bc-pill" data-act="pDate">${mKo(q.date)} 구매${ICO('ExpandMore', 16)}</button>
          </div>
        </div>
        ${!res ? html`<section class="card bc-load"><div class="t-title-m">야무가 계산 중이에요</div><div class="skeleton" style="height:28px;width:50%;margin-top:14px"></div><div class="skeleton" style="height:140px;margin-top:14px"></div></section>`
          : res.problem ? problemCard(res.problem)
          : html`<div class="${cx('bc-sim', st.busy && 'busy')}">${heroCard(s)}${scheduleCard(s)}${benefitCard(sim)}</div>`}
      </div>
      ${sim ? cta(q.months
        ? html`<div class="t-body-s c3 bc-cta-note">할부 구매는 가계부에 할부 칸이 없어 아직 계획으로 저장할 수 없어요</div>${btn('일시불로 다시 보기', { act: 'lump' })}`
        : btn(`${mKo(q.date)} 구매 계획으로 저장`, { act: 'save', disabled: st.busy }), { bg: true }) : ''}`;
  },
  parts: { simday: s => simDayPanel(s) },
  rendered(s) { if (s.el.isConnected) mountSim(s); },
  mounted(s) { mountSim(s); },
  act: {
    pCard(s) { const q = s.state.q; cardSheet(q.card, !!q.months, v => recalc(s, { card: v, months: v && !F.simCard(v)?.credit ? null : q.months })); },
    pHow(s) { howSheet(s); },
    pDate(s) { pickDate({ title: '구매일', value: s.state.q.date, min: TODAY, onPick: d => recalc(s, { date: d }) }); },
    lump(s) { recalc(s, { months: null }); },
    prev(s) { simPick(s, s.state.day - 1); },
    next(s) { simPick(s, s.state.day + 1); },
    sched(s, el) {
      const i = s.state.res?.sim?.days.findIndex(d => d.date.getTime() === +el.dataset.t);
      if (i >= 0) { simPick(s, i); s.q('.bc-chart')?.scrollIntoView({ behavior: ui.still ? 'auto' : 'smooth', block: 'center' }); }
    },
    problem(s, el) {
      const a = el.dataset.a, q = s.state.q;
      if (a === 'PICK_CATEGORY') nav.pop();
      else if (a === 'PICK_CARD' || a === 'OTHER_CARD') cardSheet(q.card, !!q.months, v => recalc(s, { card: v }));
      else if (a === 'PICK_DATE') pickDate({ title: '구매일', value: TODAY, min: TODAY, onPick: d => recalc(s, { date: d }) });
      else if (a === 'LUMP_SUM') recalc(s, { months: null });
      else if (a === 'BACK') nav.popTo('buyCheck');
      else recalc(s, {});
    },
    best(s) { recalc(s, { card: null }); },
    save(s) { savePlan(s); },
  },
});

function calc(s) {
  const st = s.state;
  st.res = F.simulate(st.q);
  st.busy = false;
  const sim = st.res.sim;
  if (sim) { const i = sim.days.findIndex(d => sameDay(d.date, st.q.date)); st.day = i >= 0 ? i : 0; }
  s.render();
}
/** 조건을 바꿔 다시 계산 — 그동안 결과를 흐리게 */
function recalc(s, patch) {
  Object.assign(s.state.q, patch);
  s.state.busy = true;
  if (!s.state.res?.sim) s.state.res = null;
  s.render();
  if (ui.still) calc(s); else s.after(450, () => calc(s));
}

function problemCard(p) {
  return html`<section class="card bc-prob">
    ${yamu('alert', 's', '')}
    <div class="t-title-l" style="margin-top:12px">${p.title}</div>
    <div class="t-body-m c2" style="margin-top:4px">${p.body}</div>
    <div style="height:18px"></div>
    ${btn(F.ACTION_LABEL[p.action] || '다시 시도', { act: 'problem', data: { 'data-a': p.action } })}
    ${p.toRecommended ? html`<button class="btn-text muted bc-prob-alt" data-act="best">혜택이 가장 큰 카드로 보기</button>` : ''}
  </section>`;
}

function afterTag(a) {
  const below = a.riskStart ? `${mKo(a.riskStart)}부터 안전 잔액 아래` : '안전 잔액 아래로 내려가요';
  if (a.status === 'SAFE') return tag('가장 낮을 때도 안전 잔액 위', 'success');
  return tag(below, a.min < 0 || a.status === 'DANGER' ? 'error' : 'warning');
}
function heroCard(s) {
  const sim = s.state.res.sim, b = sim.before, a = sim.after;
  const beyond = sim.schedule.find(w => w.beyond);
  const after = sim.days.map(d => d.after), t = F.alertState.value;
  const extra = [after.some(v => v >= 0 && v < t) && { label: '안전 잔액 아래', color: 'warning', width: 2.4 }, after.some(v => v < 0) && { label: '0원 아래', color: 'error', width: 2.4 }].filter(Boolean);
  return html`<section class="card bc-hero">
    <div class="bc-hero-top"><span class="t-title-s c2">구매 후 가장 낮을 때</span><span class="est">예측</span><span class="bc-sp"></span><span class="t-body-s c3">${sim.accountsLabel}</span></div>
    <div class="bc-min">${b.min !== a.min ? html`<s class="t-title-m c3">${won(b.min)}원</s>${ICO('ChevronRight', 18, 'c3')}<span class="${cx('amount t-amount-l', a.min < 0 ? 'ce' : 'cp')}">${won(a.min)}<span class="u">원</span></span>`
      : html`<span class="${cx('amount t-amount-l', a.min < 0 ? 'ce' : 'cp')}">${won(a.min)}<span class="u">원</span></span><span class="t-body-m c3">구매 전과 같아요</span>`}</div>
    <div class="bc-tagrow">${afterTag(a)}</div>
    <div class="t-body-m c2 bc-msg">${sim.message}</div>
    ${sim.shortfall ? html`<div class="bc-short"><div class="t-title-s">이 카드로 결제하면 ${F.shortName(sim.shortfall.account)} 계좌에 ${won(sim.shortfall.amount)}원이 부족해요</div><div class="t-body-s">가장 모자랄 때 ${mKoDow(sim.shortfall.date)}</div></div>` : ''}
    <div class="fc-chart no-drag bc-chart" role="img" aria-label="구매 전 · 후 잔액 그래프"></div>
    ${axisRow(beyond ? html`<span class="t-label-s fc-on-warn">${md(beyond.date)} 출금 →</span>` : html`<span class="t-label-s c1">${md(sim.to)}</span>`)}
    ${legend([{ label: '구매 전', color: 'text3', dashed: true, width: 1.8 }, { label: '구매 후', width: 2.4 }, ...extra])}
    <div style="height:14px"></div>
    ${s.part('simday')}
  </section>`;
}
/** 그날 일 — 구매 · 출금만 */
function simEvents(sim, d) {
  const out = [];
  if (sameDay(d, sim.query.date)) out.push({ label: `구매 (${sim.card.name})`, note: sim.card.credit ? '카드 결제' : null, amount: 0, short: '구매' });
  sim.schedule.forEach(w => { if (sameDay(w.date, d)) out.push({ label: w.label, amount: w.amount, short: w.label }); });
  return out;
}
function simDayPanel(s) {
  const sim = s.state.res.sim, d = sim.days[s.state.day], t = F.alertState.value;
  const z = F.zoneOf(d.after, t);
  const ev = simEvents(sim, d.date);
  const tone = v => (v < 0 ? 'ce' : v < t ? 'fc-on-warn' : 'fc-on-pri');
  return html`<div class="fc-day bc-day">
    <div class="fc-day-h">
      <span class="t-title-s">${dayKo(d.date)}</span>
      ${z === 'ZERO' ? tag('0원 아래', 'error') : z === 'SAFE' ? tag('안전 잔액 아래', 'warning') : ''}
    </div>
    <div class="fc-day-v">
      <div><div class="t-body-s c3">구매 전</div><div class="${cx('t-title-s', d.before < 0 ? 'ce' : 'c2')}">${won(d.before)}원</div></div>
      <div><div class="t-body-s c3">구매 후</div><div class="${cx('t-title-s', tone(d.after))}">${won(d.after)}원</div></div>
    </div>
    ${ev.length ? html`<div class="fc-day-ev">${ev.map(e => html`<div class="fc-day-r"><span class="t-body-m">${e.label}</span><span class="${cx('t-body-m', e.note && 'c2')}">${e.note || signedWon(e.amount)}</span></div>`)}</div>` : ''}
  </div>`;
}
function mountSim(s) {
  const sim = s.state.res?.sim;
  if (!sim) return;
  const host = s.q('.bc-chart');
  const idx = d => sim.days.findIndex(x => sameDay(x.date, d));
  const pIdx = idx(sim.query.date);
  const wIdx = [...new Set(sim.schedule.map(w => idx(w.date)).filter(i => i >= 0))];
  s.chart = mountChart(host, {
    lines: [
      { values: sim.days.map(d => d.before), dashed: true, zoned: false, color: 'text3', width: 1.8 },
      { values: sim.days.map(d => d.after), zoned: true, width: 2.4 },
    ],
    threshold: F.alertState.value,
    coins: wIdx.map(i => ({ i, r: 6.5, label: '출금' })),
    drops: true, incomeArrow: false, purchase: pIdx >= 0 ? pIdx : null,
    day: s.state.day, touched: s.state.touched, intro: s.state.intro,
    bubble: i => {
      const d = sim.days[i], ev = simEvents(sim, d.date);
      return { label: ev.length ? `${mdDow(d.date)} · ${ev[0].short}${ev.length > 1 ? ` 외 ${ev.length - 1}건` : ''}` : dayKo(d.date), value: d.after };
    },
    onPick: i => simPick(s, i),
  });
  s.state.intro = false;
}
function simPick(s, i) {
  const sim = s.state.res?.sim;
  if (!sim) return;
  i = clamp(i, 0, sim.days.length - 1);
  s.state.touched = true;
  s.chart?.touch(); s.chart?.set(i);
  if (i !== s.state.day) { s.state.day = i; s.refresh('simday'); }
}

function scheduleCard(s) {
  const sim = s.state.res.sim;
  return html`<section class="card bc-sched">
    <div class="bc-card-h"><h2 class="t-card-title">빠져나가는 날</h2>${sim.account ? html`<span class="t-body-s c3">${F.shortName(sim.account)}</span>` : ''}</div>
    ${sim.schedule.map((w, k) => html`${k ? html`<div class="divider"></div>` : ''}<div class="list-row dense ${w.beyond ? '' : 'tap'}" ${w.beyond ? '' : raw(`data-act="sched" data-t="${w.date.getTime()}"`)}><div class="main"><div class="ttl bc-ttl-tag">${w.label}${w.beyond ? tag('기간 밖') : ''}</div><div class="sub">${mKoDow(w.date)}</div></div><div class="val"><div class="v">${won(w.amount)}원</div></div></div>`)}
  </section>`;
}
function benefitCard(sim) {
  const b = sim.benefit, name = sim.card.name;
  return html`<section class="card bc-ben">
    <div class="bc-card-h"><h2 class="t-card-title">${name}${F.dirParticle(name)} 사면</h2>${sim.card.top ? tag('혜택 1순위', 'primary') : ''}</div>
    ${b.net > 0 ? html`
      <div class="bc-ben-row"><span class="t-body-m c2">받는 혜택</span><span class="t-title-l cp">${won(b.net)}원</span><span class="est">예측</span></div>
      <div style="height:8px"></div>
      ${b.lines.map(l => html`<div class="fc-step"><span class="t-body-m c2">${l.name}</span><span class="t-body-m c1">${won(l.amount)}원</span></div>`)}
      <div class="fc-step"><span class="t-body-m c2">청구 금액</span><span class="t-body-m c1">${won(b.charged)}원</span></div>`
      : html`<div class="t-body-m c2" style="margin-top:8px">받을 수 있는 혜택이 없어요</div>`}
  </section>`;
}

/** 어떻게 사나요 — 매장 · 온라인, 일시불 · 할부 */
function howSheet(s) {
  const q = s.state.q, st = { channel: q.channel, months: q.months };
  const allowed = F.installmentAllowed(q.amount, q.card);
  const h = sheet({
    body: () => html`<div class="t-title-l bc-sh-h">어떻게 사나요</div><div style="height:12px"></div>
      ${seg([['OFFLINE', '매장에서'], ['ONLINE', '온라인으로']], st.channel, 'hCh')}
      <div style="height:18px"></div><div class="t-body-m c3">결제</div><div style="height:8px"></div>
      ${allowed ? html`${seg([['LUMP', '일시불'], ['INST', '할부']], st.months ? 'INST' : 'LUMP', 'hPay')}
        ${st.months ? html`<div style="height:12px"></div><div class="chips">${F.INSTALLMENT_MONTHS.map(m => chip(`${m}개월`, m === st.months, 'hMon', { 'data-v': m }))}</div>` : ''}`
        : html`<div class="t-body-m c2">일시불 · 할부는 신용카드로 5만 원 이상일 때만 볼 수 있어요</div>`}
      <div style="height:20px"></div>
      ${btn('이대로 다시 보기', { act: 'hGo' })}`,
    acts: {
      hCh: el => { st.channel = el.dataset.v; h.update(); },
      hPay: el => { st.months = el.dataset.v === 'INST' ? (st.months || 2) : null; h.update(); },
      hMon: el => { st.months = +el.dataset.v; h.update(); },
      hGo: () => { h.close(); recalc(s, { channel: st.channel, months: st.months }); },
    },
  });
}

/** 계획으로 저장 → 흐름을 닫고 잔고예보 위에 저장 완료 */
function savePlan(s) {
  const sim = s.state.res?.sim;
  if (!sim || s.state.busy) return;
  const p = F.savePlan(sim);
  bump();
  const stack = nav.stack;
  if (stack.some(x => x.name === 'forecast')) { nav.go('buyCheckSaved', { plan: p.id }, { popTo: 'forecast' }); return; }
  const i = stack.findIndex(x => x.name.startsWith('buyCheck'));
  const below = stack[i - 1]?.name;
  nav.go('forecast', {}, below ? { popTo: below } : { replace: true });
  nav.go('buyCheckSaved', { plan: p.id });
}

// ═════════ I-05 계획 저장 완료 ═════════
route('buyCheckSaved', {
  white: true,
  view(s) {
    const p = F.planById(+s.params.plan);
    if (!p) return html`${appbar({ title: '이거 사도 될까?' })}<div class="body bc-saved">${yamu('done', 'm')}<div class="t-headline-s" style="margin-top:12px">계획을 찾을 수 없어요</div></div>${cta(btn('잔고예보에서 보기', { act: 'toForecast' }))}`;
    const thing = p.title === '구매 계획' ? '' : `${p.title}${F.objParticle(p.title)} `;
    return html`
      ${appbar({ title: '이거 사도 될까?' })}
      <div class="body bc-saved">
        ${yamu('done', 'm')}
        <div class="t-headline-s bc-saved-h">${mKo(p.date)}에 ${thing}<br>사기로 했어요</div>
        <div class="${cx('t-body-m', p.minBefore !== p.minAfter && p.minAfter < 0 ? 'ce' : 'c2')}" style="margin-top:6px">${p.minBefore === p.minAfter ? `가장 낮을 때 잔액은 ${won(p.minAfter)}원 그대로예요` : `가장 낮을 때 잔액이 ${won(p.minBefore)}원 → ${won(p.minAfter)}원이 돼요`}</div>
        <div style="height:24px"></div>
        ${kv('예정 지출', `${won(-p.amount)}원`, { cls: 'bc-kv' })}
      </div>
      ${cta(html`${btn('잔고예보에서 보기', { act: 'toForecast' })}<div class="secondary"><button class="btn-text muted sm" data-act="del">계획 지우기</button></div>`)}`;
  },
  act: {
    toForecast() { if (nav.stack.some(x => x.name === 'forecast')) nav.popTo('forecast'); else nav.go('forecast', {}, { replace: true }); },
    del(s) {
      F.deletePlan(+s.params.plan); bump();
      if (nav.stack.length > 1) nav.pop(); else nav.go('forecast', {}, { replace: true });
      snack('계획을 지웠어요 · 잔고예보를 다시 계산했어요');
    },
  },
});
