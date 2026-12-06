// 잔고예보 · 가계부 · 이거 사도 될까? 가짜 계산 — 원본 debug/data/FakeForecast.kt(build · simulate · 가계부 · 결제 연결)를 옮겼습니다.
// 값을 바꾸는 함수는 store.hooks.forecastBrief가 읽는 계산도 같이 바뀌므로, 부른 뒤 core.bump()로 아래 화면을 새로 그리게 합니다.
import { TODAY, addDays, sameDay, daysBetween, dayOfMonth, md, mKo, dow } from '../fmt.js';
import * as store from '../store.js';

const DAILY_LIVING = 3_000;          // 계좌마다 하루 생활비(시드)
export const dk = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate());
export const signed = e => (e.income ? e.amount : -e.amount);

// ── 예보 기간 · 계좌 고르기(앱을 켜 둔 동안만 기억) ──
export const PERIODS = [
  { key: 'NEXT_INCOME', label: '월급날까지', days: null },
  { key: 'DAYS_7', label: '7일', days: 7 },
  { key: 'DAYS_14', label: '14일', days: 14 },
  { key: 'DAYS_30', label: '30일', days: 30 },
];
export const periodOf = k => PERIODS.find(p => p.key === k) || PERIODS[0];
/** 잔고예보에서 고른 기간 · 계좌 — F-01 · F-02가 같이 본다. accountIds null이면 전체 */
export const sel = { period: null, accountIds: null };

/** 안전 잔액(잔액 알림 기준) */
export const alertState = { value: 100_000 };

// ── 월급 — 시드 사용자는 오늘 + 25일(매월 24일), 280만 원, KB ·1234 ──
export const salary = { day: addDays(TODAY, 25).getDate(), amount: 2_800_000, account: 1 };
/** [after] 다음 날부터 가장 가까운 월급날 */
export function nextIncome(after = TODAY) {
  if (!salary.amount) return null;
  let d = dayOfMonth(after.getFullYear(), after.getMonth(), salary.day);
  if (d <= after) d = dayOfMonth(after.getFullYear(), after.getMonth() + 1, salary.day);
  return d;
}

// ── 가계부 항목 ──
let nextId = 9001;
const monthly = (id, title, amount, date) => ({ id, income: false, title, amount, date, repeat: 'MONTHLY', day: date.getDate(), end: null, account: 1, card: null });
const cardItem = (id, title, amount, date) => ({ id, income: false, title, amount, date, repeat: 'NONE', day: null, end: null, account: null, card: 11 });
export const items = [
  monthly(7001, '월세', 250_000, addDays(TODAY, 9)),
  monthly(7002, '통신비', 35_000, addDays(TODAY, 11)),
  monthly(7003, '구독료 (OTT·음악)', 15_000, addDays(TODAY, 16)),
  cardItem(7010, '헬스장', 55_000, addDays(TODAY, -3)),
  cardItem(7011, '병원', 18_000, addDays(TODAY, -6)),
  cardItem(7013, '택시', 14_000, addDays(TODAY, -4)),
  cardItem(7012, '미용실', 25_000, addDays(TODAY, 2)),
];
const overrides = new Map();   // '항목|회차' → { title, amount, date } (이번 회차만 고친 값)
const excluded = new Set();    // '항목|회차' — 이번 회차만 지운 것
const okey = (id, occ) => `${id}|${dk(occ)}`;
export const itemById = id => items.find(i => i.id === id);

/** 반복 회차 — 끝나는 날 · until까지 */
function occurrences(it, until) {
  const lim = it.end && it.end < until ? it.end : until;
  if (it.repeat === 'NONE') return [it.date];
  const out = [];
  if (it.repeat === 'WEEKLY') { for (let d = it.date; d <= lim; d = addDays(d, 7)) out.push(d); return out; }
  for (let k = 0; k < 600; k++) {
    const d = dayOfMonth(it.date.getFullYear(), it.date.getMonth() + k, it.day);
    if (d > lim) break;
    if (d >= it.date) out.push(d);
  }
  return out;
}

/** 기간 안 가계부 회차(고친 회차는 고친 값) — 날짜 · 항목 순 */
export function entriesBetween(from, to) {
  const until = addMonths(to, 1);
  const out = [];
  for (const it of items) for (const occ of occurrences(it, until)) {
    const k = okey(it.id, occ);
    if (excluded.has(k)) continue;
    const o = overrides.get(k) || {};
    const date = o.date || occ;
    if (date < from || date > to) continue;
    out.push({
      itemId: it.id, income: it.income, title: o.title ?? it.title, amount: o.amount ?? it.amount, occ, date,
      repeat: it.repeat, day: it.repeat === 'MONTHLY' ? it.day : null, end: it.end, account: it.account, card: it.card,
    });
  }
  return out.sort((a, b) => a.date - b.date || a.itemId - b.itemId);
}
export const isRecurring = e => e.repeat !== 'NONE';
/** 카드 예정 지출 — 결제와 연결할 수 있는 회차 */
export const isMatchable = e => !e.income && e.card != null;
export const cardAccount = id => store.cardById(id)?.account ?? (store.accounts.find(a => a.primary)?.id || 1);
export const entryAccount = e => e.account ?? (e.card != null ? cardAccount(e.card) : store.accounts.find(a => a.primary)?.id);
/** '매월 8일' · '매월 말일' · '매주 화요일' */
export function repeatLabel(e) {
  if (e.repeat === 'MONTHLY') return `매월 ${e.day >= 31 ? '말일' : `${e.day}일`}`;
  if (e.repeat === 'WEEKLY') return `매주 ${dow(e.occ || e.date)}요일`;
  return null;
}

// ── 결제 연결(지난 카드 예정 지출) ──
const fakePayments = [
  { id: 5101, merchant: '애플짐 역삼점', amount: 55_000, ago: 3, card: 11 },
  { id: 5102, merchant: 'GS25 역삼점', amount: 4_800, ago: 2, card: 16 },
  { id: 5103, merchant: '스타벅스 강남R점', amount: 6_500, ago: 1, card: 11 },
  { id: 5104, merchant: '준오헤어 강남점', amount: 25_000, approved: 22_500, ago: 1, card: 12 },
  { id: 5105, merchant: '연세내과의원', amount: 18_000, ago: 6, card: 11 },
  { id: 5106, merchant: '카카오T', amount: 14_000, ago: 4, card: 11, canceled: true },
  { id: 5107, merchant: '쿠팡', amount: 32_000, ago: 9, card: 11 },
].map(p => ({ ...p, date: addDays(TODAY, -p.ago) }));
const matches = new Map([
  [okey(7011, addDays(TODAY, -6)), { id: 801, payment: 5105 }],
  [okey(7013, addDays(TODAY, -4)), { id: 802, payment: 5106 }],
]);
const payById = id => fakePayments.find(p => p.id === id);
const paidOff = e => { const m = matches.get(okey(e.itemId, e.occ)); return !!m && payById(m.payment)?.canceled === false; };
/** 연결 상태 — { merchant, amount, review(결제 취소됨) } | null */
export function matchOf(e) {
  const m = matches.get(okey(e.itemId, e.occ));
  if (!m) return null;
  const p = payById(m.payment);
  return { merchant: p.merchant, amount: p.approved ?? p.amount, review: !!p.canceled, warnings: warnings(e, p) };
}
const sameAmount = (e, p) => e.amount === p.amount || e.amount === p.approved;
const apart = (e, p) => daysBetween(e.date, p.date);
function reasons(e, p) { return [sameAmount(e, p) && '금액 같음', e.card === p.card && '같은 카드', Math.abs(apart(e, p)) <= 3 && '예정일 근처'].filter(Boolean); }
function warnings(e, p) { return [!sameAmount(e, p) && '금액이 달라요', e.card !== p.card && '다른 카드로 결제했어요', Math.abs(apart(e, p)) > 7 && '예정일과 7일 넘게 떨어져 있어요'].filter(Boolean); }
/** 연결할 결제 후보 — 앞뒤 7일, 점수(금액 3 · 카드 2) 순 */
export function candidatesFor(e) {
  const taken = new Set([...matches.values()].map(m => m.payment));
  const score = p => (sameAmount(e, p) ? 3 : 0) + (e.card === p.card ? 2 : 0);
  return fakePayments.filter(p => !taken.has(p.id) && !p.canceled && Math.abs(apart(e, p)) <= 7)
    .sort((a, b) => score(b) - score(a) || Math.abs(apart(e, a)) - Math.abs(apart(e, b)))
    .map(p => ({ id: p.id, merchant: p.merchant, amount: p.approved ?? p.amount, date: p.date, credit: !store.cardById(p.card)?.check, reasons: reasons(e, p), warnings: warnings(e, p) }));
}
export function confirmMatch(e, paymentId) { matches.set(okey(e.itemId, e.occ), { id: nextId++, payment: paymentId }); }
export function unlinkMatch(e) { matches.delete(okey(e.itemId, e.occ)); }
/** 지난 7일 카드 예정 지출 — 최근 날부터 */
export const pastCardEntries = () => entriesBetween(addDays(TODAY, -7), addDays(TODAY, -1)).filter(isMatchable).sort((a, b) => b.date - a.date || a.itemId - b.itemId);

// ── 이거 사도 될까? 저장한 계획 ──
export const plans = [];       // { id, title, amount, payDate, date, card, minBefore, minAfter }
export const planById = id => plans.find(p => p.id === id);
const spendAccount = () => (store.accounts.find(a => a.id === 2) || store.accounts.find(a => a.primary) || store.accounts[0])?.id ?? 2;

// ── 예보 계산 ──
function flows(to) {
  const t = TODAY;
  const list = [
    { acct: 2, date: addDays(t, 4), amount: -150_000, type: 'CARD_BILLING', conf: 'EXPECTED', title: '신한카드 청구' },
    { acct: 2, date: addDays(t, 4), amount: -36_000, type: 'CARD_SPENDING_ESTIMATE', conf: 'CONSERVATIVE', title: `생활카드 · ${md(addDays(t, 1))}~${md(addDays(t, 3))} 3일 × 일평균 12,000원` },
  ];
  for (const e of entriesBetween(t, to)) {
    if (paidOff(e)) continue;
    list.push({ acct: entryAccount(e), date: e.date, amount: signed(e), type: e.income ? 'SCHEDULED_INCOME' : 'SCHEDULED_OUTFLOW', conf: 'CONFIRMED', title: e.title, itemId: e.itemId });
  }
  if (store.accounts.some(a => a.id === salary.account)) {
    for (let d = nextIncome(t); d && d <= to; d = nextIncome(d)) list.push({ acct: salary.account, date: d, amount: salary.amount, type: 'SCHEDULED_INCOME', conf: 'CONFIRMED', title: '월급' });
  }
  const pa = spendAccount();
  for (const p of plans) list.push({ acct: pa, date: p.payDate, amount: -p.amount, type: 'SCHEDULED_OUTFLOW', conf: 'CONFIRMED', title: p.title, planId: p.id });
  return list;
}
/** 서버 흐름 → 화면 이벤트(카드 사용 예상은 이름을 고정하고 근거 문장을 보조 줄로) */
function eventOf(f) {
  const est = f.type === 'CARD_SPENDING_ESTIMATE';
  return {
    type: f.type, title: f.title, amount: f.amount, conf: f.conf, date: f.date, planId: f.planId, itemId: f.itemId,
    label: est ? '카드 사용 예상' : f.title, basis: est ? f.title : null,
    isEstimate: est || f.conf === 'CONSERVATIVE', isExpected: f.conf === 'EXPECTED',
  };
}

/**
 * 잔고예보 — 날마다 두 선(AI 생활비 제외 = expected, 반영 = conservative) · 위험 구간 · 요약.
 * selection { period, accountIds }, extra: 더 넣을 흐름(가상 구매)
 */
export function build(selection = sel, extra = []) {
  const all = store.accounts.map(a => a.id);
  const ids = selection.accountIds ? all.filter(id => selection.accountIds.includes(id)) : all;
  const accts = store.accounts.filter(a => ids.includes(a.id));
  const period = periodOf(selection.period);
  const income = nextIncome();
  const isNextIncome = !period.days && !!income;
  const to = period.days ? addDays(TODAY, period.days) : income ? addDays(income, -1) : addDays(TODAY, 30);
  const alert = alertState.value;
  const fl = [...flows(to), ...extra].filter(f => ids.includes(f.acct) && f.date >= TODAY && f.date <= to);
  const daily = DAILY_LIVING * accts.length;
  const start = accts.reduce((s, a) => s + a.balance, 0);
  const n = daysBetween(TODAY, to) + 1;
  let exp = start, est = 0;
  const days = Array.from({ length: n }, (_, i) => {
    const d = addDays(TODAY, i);
    const todays = fl.filter(f => sameDay(f.date, d));
    todays.forEach(f => { if (f.conf === 'CONFIRMED' || f.conf === 'EXPECTED') exp += f.amount; else est += f.amount; });
    return { date: d, expected: exp, conservative: exp - daily * i + est, events: todays.map(eventOf) };
  });
  const worst = days.map(d => d.conservative);
  // 위험 구간 — expected가 기준 미만이면 DANGER, conservative만 미만이면 WARNING. 같은 선이 이어지면 한 구간
  const lineOf = p => (p.expected < alert ? 'EXPECTED' : p.conservative < alert ? 'CONSERVATIVE' : null);
  const windows = [];
  for (let i = 0; i < days.length;) {
    const line = lineOf(days[i]);
    if (!line) { i++; continue; }
    let j = i;
    while (j + 1 < days.length && lineOf(days[j + 1]) === line) j++;
    const val = p => (line === 'EXPECTED' ? p.expected : p.conservative);
    const part = days.slice(i, j + 1);
    const lowest = Math.min(...part.map(val));
    const lowestDate = part.find(p => val(p) === lowest).date;
    const allowed = line === 'EXPECTED' ? ['CONFIRMED', 'EXPECTED'] : ['CONFIRMED', 'EXPECTED', 'CONSERVATIVE'];
    const causes = fl.filter(f => f.amount < 0 && allowed.includes(f.conf) && f.date >= days[i].date && f.date <= days[j].date)
      .map(f => ({ type: f.type, label: f.type === 'CARD_SPENDING_ESTIMATE' ? '카드 사용 예상' : f.title, title: f.title, amount: f.amount, date: f.date }));
    if (line === 'CONSERVATIVE' && daily > 0) causes.push({ type: 'LIVING_COST_ESTIMATE', label: '예상 생활비', title: '예상 생활비', amount: -daily * daysBetween(TODAY, lowestDate), date: lowestDate });
    windows.push({ from: days[i].date, to: days[j].date, level: line === 'EXPECTED' ? 'DANGER' : 'WARNING', line, lowest, shortfall: alert - lowest, causes });
    i = j + 1;
  }
  const min = Math.min(...worst);
  const status = windows.some(w => w.level === 'DANGER') ? 'DANGER' : windows.length ? 'WARNING' : 'SAFE';
  const span = n - 1;
  const t2 = addDays(to, 2), t5 = addDays(to, 5);
  const beyond = [
    ids.includes(1) && { date: t2, type: 'CARD_BILLING', title: `톡톡카드 ${t2.getMonth() + 1}월 청구`, amount: -180_000, conf: 'EXPECTED' },
    ids.includes(2) && { date: t5, type: 'CARD_BILLING', title: `생활카드 ${t5.getMonth() + 1}월 청구`, amount: -320_000, conf: 'EXPECTED' },
    ids.includes(2) && { date: t5, type: 'CARD_SPENDING_ESTIMATE', title: '생활카드 · 이용기간 마감까지 10일 × 일평균 12,000원', amount: -120_000, conf: 'CONSERVATIVE' },
  ].filter(Boolean).map(eventOf);
  return {
    from: TODAY, to, isNextIncome, horizonDays: span, incomeDate: isNextIncome ? income : null,
    accountIds: ids, coversAll: ids.length === all.length, accounts: accts,
    currentBalance: start, alertThreshold: alert, hasConservative: true,
    status, minBalance: min, minBalanceDate: days[worst.indexOf(min)].date, endBalance: worst[worst.length - 1],
    days, riskWindows: windows, riskFrom: windows.length ? windows[0].from : null,
    living: { projected: daily * span, applied: daily * span, daily },
    beyond, period: selection.period,
  };
}

/** 지금 보는 잔고예보(고른 기간 · 계좌) */
export const forecast = () => build(sel);
const DAYS_30_ALL = { period: 'DAYS_30', accountIds: null };

// 홈 '잔고예보' 카드 — 30일 · 전체 계좌의 가장 낮을 때
store.hooks.forecastBrief = () => {
  const f = build(DAYS_30_ALL);
  return { now: f.currentBalance, min: f.minBalance, minDate: f.minBalanceDate };
};

// ── 화면 문구에 쓰는 계산 ──
export const rideValue = d => d.conservative ?? d.expected;
export const zoneOf = (v, t) => (v < 0 ? 'ZERO' : t != null && v < t ? 'SAFE' : 'OK');
/** 계좌 이름표 — 'KB국민은행 ··1234' · '계좌 2개 전체' */
export const shortName = a => `${a.bank} ··${a.last4}`;
export function accountLabel(f) {
  if (f.accounts.length === 1) return shortName(f.accounts[0]);
  return f.coversAll ? `계좌 ${f.accounts.length}개 전체` : `계좌 ${f.accounts.length}개`;
}
export const periodLabel = f => (f.period ? periodOf(f.period).label : f.isNextIncome ? '월급날까지' : `${f.horizonDays}일`);
export const cashflowPeriod = f => (f.incomeDate ? '월급 전까지' : `${f.horizonDays}일 동안`);
export const upcoming = f => f.days.flatMap(d => d.events).filter(e => e.amount !== 0);
export const scheduledOutflows = f => upcoming(f).filter(e => e.amount < 0 && !e.isEstimate);

/** 두 선 계산 줄 — [AI 생활비 제외 묶음, 반영 묶음] */
export function lineGroups(f) {
  const ev = upcoming(f);
  const steps = (list, name) => {
    const m = new Map();
    list.forEach(e => { const k = name(e); if (!m.has(k)) m.set(k, []); m.get(k).push(e); });
    return [...m].map(([label, l]) => ({ label: l.length > 1 ? `${label} ${l.length}건` : label, amount: l.reduce((s, e) => s + e.amount, 0) }))
      .sort((a, b) => a.label.startsWith('기타') - b.label.startsWith('기타'));
  };
  const without = steps(ev.filter(e => e.conf !== 'CONSERVATIVE'), e =>
    e.type === 'SCHEDULED_INCOME' ? '예정 수입' : e.type === 'SCHEDULED_OUTFLOW' ? '예정 지출'
      : e.type === 'CARD_BILLING' && e.conf === 'CONFIRMED' ? '확정된 카드 청구' : e.type === 'CARD_BILLING' ? '진행 중인 카드 청구' : '기타');
  const withLiving = [{ label: '예상 생활비', note: 'AI 예측', amount: -f.living.applied }]
    .concat(steps(ev.filter(e => e.conf === 'CONSERVATIVE'), e => (e.type === 'CARD_SPENDING_ESTIMATE' ? '앞으로 쓸 신용카드 금액' : '기타 추정')));
  const last = f.days[f.days.length - 1];
  return [{ steps: without, end: last.expected }, { steps: withLiving, end: last.conservative }];
}

/** 위험 원인 보조 줄 */
export function causeSub(c) {
  if (c.type === 'CARD_SPENDING_ESTIMATE') return c.title;
  if (c.type === 'LIVING_COST_ESTIMATE') return `${mKo(c.date)}까지 · AI 예측`;
  return mKo(c.date);
}

// ── F-02 가계부 줄 ──
/** 가계부 회차 + 카드 청구(읽기 전용) + 저장한 구매 계획 — 날짜순 */
export function cashflowRows(f) {
  const to = f.incomeDate || f.to;
  const inScope = e => f.accountIds.includes(entryAccount(e));
  const rows = entriesBetween(TODAY, to).filter(inScope).map(e => ({
    date: e.date, title: e.title, amount: signed(e), entry: e,
    sub: [mdDowKo(e.date), repeatLabel(e), e.card != null && !e.income ? '카드 결제' : null].filter(Boolean).join(' · '),
    deletable: e.date >= TODAY && !matches.has(okey(e.itemId, e.occ)),
  }));
  upcoming(f).filter(e => e.type === 'CARD_BILLING').forEach(e => rows.push({ date: e.date, title: e.title, amount: e.amount, sub: mdDowKo(e.date) }));
  upcoming(f).filter(e => e.planId).forEach(e => rows.push({ date: e.date, title: e.title, amount: e.amount, plan: e.planId, sub: `${mdDowKo(e.date)} · 구매 계획`, deletable: true }));
  return rows.sort((a, b) => a.date - b.date || (a.entry?.itemId ?? 1e9) - (b.entry?.itemId ?? 1e9));
}
const mdDowKo = d => `${md(d)} (${dow(d)})`;

// ── 가계부 고치기 ──
/** 새 항목 — form { income, title, amount, date, repeat, monthEnd, end, account, card } */
export function createItem(form) {
  if (form.title === 'INVALID') return { error: { title: '서버가 거절한 이름이에요(시험값)' } };
  const it = { id: nextId++, income: form.income, title: form.title, amount: form.amount, date: form.date, repeat: form.repeat,
    day: form.repeat === 'MONTHLY' ? (form.monthEnd ? 31 : form.date.getDate()) : null, end: form.repeat === 'NONE' ? null : form.end, account: form.account, card: form.card };
  items.push(it);
  return { ok: it };
}
/** 고치기 — scope 'THIS_ONLY'(이번 회차만) | 'FUTURE'(이후 전부) */
export function updateItem(entry, form, scope) {
  if (form.title === 'PAID') return { error: '이미 결제된 회차가 있어 바꿀 수 없어요' };
  const it = itemById(entry.itemId);
  if (!it) return { error: '그사이 바뀌었거나 지워진 항목이에요 · 목록에서 다시 골라 주세요' };
  if (scope === 'THIS_ONLY' && it.repeat !== 'NONE') {
    overrides.set(okey(it.id, entry.occ), { title: form.title, amount: form.amount, date: form.date });
    return { ok: true };
  }
  const rule = { title: form.title, amount: form.amount, date: form.date, repeat: form.repeat,
    day: form.repeat === 'MONTHLY' ? (form.monthEnd ? 31 : form.date.getDate()) : null, end: form.repeat === 'NONE' ? null : form.end,
    account: form.account, card: form.income ? null : form.card };
  const cutoff = entry.occ;
  if (cutoff <= it.date) Object.assign(it, rule);
  else { it.end = addDays(cutoff, -1); items.push({ id: nextId++, income: it.income, ...rule }); }
  return { ok: true };
}
/** 지우기 — scope 'THIS_ONLY' | 'ALL'(오늘부터 전부) */
export function deleteItem(entry, scope) {
  const it = itemById(entry.itemId);
  if (!it) return;
  if (scope === 'THIS_ONLY' && it.repeat !== 'NONE') { excluded.add(okey(it.id, entry.occ)); return; }
  if (it.date >= TODAY) items.splice(items.indexOf(it), 1);
  else it.end = addDays(TODAY, -1);
}
export function setSalary({ amount, day, account }) { Object.assign(salary, { amount, day, account }); }

// ── 생활비 예측(F-01b) ──
export function livingDetail(f) {
  const d = f.living.daily;
  const months = [-3, -2, -1].map((k, i) => ({ month: new Date(TODAY.getFullYear(), TODAY.getMonth() + k, 1).getMonth() + 1, amount: d * 30 * [93, 108, 99][i] / 100 }));
  return {
    periodLabel: f.isNextIncome ? '월급 전까지' : `${f.horizonDays}일 동안`,
    projected: f.living.projected, from: addDays(TODAY, 1), to: f.to, dailyTarget: 5_000,
    daily: d, monthly: d * 30, months,
    pace: { thisMonthDaily: d * 1.2, averageDaily: d, overPercent: 20, flagged: false },
    accounts: f.accounts.map(a => ({ name: a.name, daily: DAILY_LIVING, projected: DAILY_LIVING * f.horizonDays })),
    excluded: [
      '매달 같은 가맹점 · 같은 금액으로 나간 정기 결제는 뺐어요',
      '신용카드 결제는 청구 출금으로 따로 세요',
      '분류하지 못한 결제는 뺐어요',
      '할부 · 100만 원 넘는 결제 · 평소보다 10배 넘게 큰 결제는 뺐어요',
    ],
  };
}

// ── 이거 사도 될까?(I-01b · I-02) ──
export const CATEGORIES = [
  ['HOSPITAL', '병원'], ['DENTAL_CLINIC', '치과'], ['KOREAN_MEDICINE_CLINIC', '한의원'], ['VETERINARY_CLINIC', '동물병원'],
  ['HYPERMARKET', '대형마트'], ['SUPERMARKET', '슈퍼마켓'], ['HEALTH_BEAUTY_STORE', '헬스·뷰티 매장'], ['ACADEMY', '학원'],
  ['BAKERY', '베이커리·제과점'], ['BOOKSTORE', '서점'], ['BUFFET_RESTAURANT', '뷔페'], ['CAR_REPAIR', '자동차 정비'],
  ['CHINESE_RESTAURANT', '중식'], ['CITY_BUS', '시내버스'], ['COFFEE_SHOP', '카페'], ['CONVENIENCE_STORE', '편의점'],
  ['DELIVERY_APP', '배달앱'], ['FAST_FOOD', '패스트푸드'], ['GAS_STATION', '주유소'], ['GENERAL_RESTAURANT', '일반음식점'],
  ['HAIR_SALON', '미용실'], ['JAPANESE_RESTAURANT', '일식'], ['KOREAN_RESTAURANT', '한식'], ['LAUNDRY', '세탁소'],
  ['MEMBERSHIP_SUBSCRIPTION', '유료 멤버십'], ['MOVIE_THEATER', '영화관'], ['ONLINE_MARKETPLACE', '온라인 쇼핑'], ['OTHER', '기타'],
  ['PHARMACY', '약국'], ['STREAMING_SERVICE', '스트리밍'], ['SUBWAY', '지하철'], ['TAXI', '택시'], ['TELECOMMUNICATION', '통신'],
  ['WESTERN_RESTAURANT', '양식'],
].map(([code, name]) => ({ code, name, supported: !['ACADEMY', 'CITY_BUS', 'SUBWAY', 'TAXI'].includes(code) }))
  .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
export const categoryOf = code => CATEGORIES.find(c => c.code === code);
export const POPULAR = ['HYPERMARKET', 'ONLINE_MARKETPLACE', 'CONVENIENCE_STORE', 'COFFEE_SHOP', 'DELIVERY_APP', 'HEALTH_BEAUTY_STORE', 'GENERAL_RESTAURANT'];
export const ONLINE_DEFAULT = ['ONLINE_MARKETPLACE', 'DELIVERY_APP', 'STREAMING_SERVICE', 'MEMBERSHIP_SUBSCRIPTION'];
export const MERCHANTS = {
  HYPERMARKET: [{ id: 201, name: '이마트' }, { id: 202, name: '홈플러스' }, { id: 203, name: '롯데마트' }],
  COFFEE_SHOP: [{ id: 211, name: '스타벅스' }, { id: 212, name: '투썸플레이스' }],
  ONLINE_MARKETPLACE: [{ id: 221, name: '쿠팡' }, { id: 222, name: '11번가' }],
};
/** 가짜 카드 — 혜택은 업종 · 채널마다 비율 하나 */
export const SIM_CARDS = [
  { id: 11, name: '생활카드', credit: true, payDay: 20, rate: cat => (['HYPERMARKET', 'SUPERMARKET', 'CONVENIENCE_STORE'].includes(cat) ? ['생활 업종 1% 청구할인', 0.01] : ['기본 0.5% 포인트', 0.005]) },
  { id: 12, name: '여행카드', credit: true, payDay: 14, rate: (cat, ch) => (ch === 'ONLINE' ? ['온라인 결제 5% 할인', 0.05] : ['기본 0.3% 포인트', 0.003]) },
  { id: 16, name: '알뜰체크', credit: false, payDay: null, rate: cat => (cat === 'COFFEE_SHOP' ? ['카페 10% 캐시백', 0.1] : ['기본 0.2% 캐시백', 0.002]) },
  { id: 17, name: '예전카드', credit: true, payDay: 25, inactive: true, rate: () => ['없음', 0] },
];
export const simCard = id => SIM_CARDS.find(c => c.id === id);
export const INSTALLMENT_MIN = 50_000;
export const INSTALLMENT_MONTHS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
/** 할부를 볼 수 있는지 — 5만 원 이상, 고른 카드가 신용카드(안 골랐으면 쓸 수 있는 신용카드가 있을 때) */
export const installmentAllowed = (amount, cardId) => amount >= INSTALLMENT_MIN && (cardId ? !!simCard(cardId)?.credit : SIM_CARDS.some(c => c.credit && !c.inactive));

/** 신용카드 청구 — 사용일이 그달 5일 이하면 그달 결제일, 아니면 다음 달. 할부는 다음 달들로 */
function withdrawals(card, date, amount, months) {
  if (!card.credit) return [{ date, amount: -amount, label: '체크카드 즉시 출금' }];
  const first = date.getMonth() + (date.getDate() <= 5 ? 0 : 1);
  const n = months || 1;
  const each = Math.floor(amount / n);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(date.getFullYear(), first + i, card.payDay ?? 25);
    const part = i === 0 ? amount - each * (n - 1) : each;
    return { date: d, amount: -part, label: months ? `${i + 1}/${n}회차 (${d.getMonth() + 1}월 청구)` : `일시불 (${d.getMonth() + 1}월 청구)` };
  });
}
const PROBLEMS = {
  CATEGORY_REQUIRED: { title: '어디서 살지 골라 주세요', body: '업종을 고르면 혜택이 가장 큰 카드를 찾아 드려요', action: 'PICK_CATEGORY' },
  NO_ELIGIBLE_CARD: { title: '지금 이 구매에 쓸 수 있는 카드가 없어요', body: '카드를 직접 고르면 잔고가 어떻게 바뀌는지는 볼 수 있어요', action: 'PICK_CARD' },
  UNPAID_BILL: { title: '미납 청구서가 있어 결제할 수 없는 카드예요', body: '다른 카드를 고르거나 혜택이 가장 큰 카드로 볼 수 있어요', action: 'OTHER_CARD', toRecommended: true },
  CARD_INACTIVE: { title: '꺼 둔 카드예요', body: '다른 카드를 고르거나 혜택이 가장 큰 카드로 볼 수 있어요', action: 'OTHER_CARD', toRecommended: true },
  INVALID_INSTALLMENT: { title: '할부는 신용카드로 5만 원 이상, 2~12개월만 돼요', body: '일시불로 보거나 다른 카드를 골라 주세요', action: 'LUMP_SUM' },
  PURCHASE_DATE: { title: '구매일은 오늘 이후로 골라 주세요', body: '날짜가 지났어요', action: 'PICK_DATE' },
  BANK: { title: '은행 연결이 늦어요', body: '잠시 뒤 다시 시도해 주세요', action: 'RETRY' },
  UNSUPPORTED: { title: '지금은 계산할 수 없어요', body: '이 업종은 모의 구매를 지원하지 않아요.', action: 'PICK_CATEGORY' },
};
export const ACTION_LABEL = { PICK_CATEGORY: '업종 고르기', PICK_CARD: '카드 직접 고르기', OTHER_CARD: '다른 카드 고르기', PICK_DATE: '날짜 다시 고르기', LUMP_SUM: '일시불로 보기', RETRY: '다시 시도', BACK: '금액 다시 넣기' };

/**
 * 가상 구매 — q { amount, title, category, merchant, channel 'OFFLINE'|'ONLINE', card(null=추천), months(null=일시불), date }
 * → { sim } | { problem }. 연결 계좌 전체 · 30일로 사기 전 · 후를 계산한다
 */
export function simulate(q) {
  const name = (q.title || '').toUpperCase();
  const chosen = q.card != null ? simCard(q.card) : null;
  const cat = categoryOf(q.category);
  if (!cat || !cat.supported) return { problem: PROBLEMS.UNSUPPORTED };
  if (name === 'BANK') return { problem: PROBLEMS.BANK };
  if (name === 'CATEGORY' && !chosen) return { problem: PROBLEMS.CATEGORY_REQUIRED };
  if (name === 'NOCARD' && !chosen) return { problem: PROBLEMS.NO_ELIGIBLE_CARD };
  if (name === 'UNPAID' && chosen) return { problem: PROBLEMS.UNPAID_BILL };
  if (chosen?.inactive) return { problem: PROBLEMS.CARD_INACTIVE };
  if (q.months && (q.amount < INSTALLMENT_MIN || chosen?.credit === false)) return { problem: PROBLEMS.INVALID_INSTALLMENT };
  if (q.date < TODAY) return { problem: PROBLEMS.PURCHASE_DATE };
  const usable = SIM_CARDS.filter(c => !c.inactive && (!q.months || c.credit));
  const net = c => { const [label, rate] = c.rate(q.category, q.channel); return [label, q.amount * rate]; };
  let top = null;
  usable.forEach(c => { if (!top || net(c)[1] > net(top)[1]) top = c; });
  if (!top) return { problem: PROBLEMS.NO_ELIGIBLE_CARD };
  const card = chosen || top;
  const [benefitName, benefitAmount] = net(card);
  const schedule = withdrawals(card, q.date, q.amount, q.months);
  const acct = store.cards.some(c => c.id === card.id) ? cardAccount(card.id) : spendAccount();
  const pf = schedule.map(w => ({ acct, date: w.date, amount: w.amount, type: 'SIMULATED_PURCHASE', conf: 'CONFIRMED', title: w.label }));
  const before = build(DAYS_30_ALL), after = build(DAYS_30_ALL, pf);
  const to = before.to;
  const snap = f => ({ min: f.minBalance, minDate: f.minBalanceDate, end: f.endBalance, status: f.status, riskStart: f.riskFrom });
  const beyond = schedule.filter(w => w.date > to).reduce((s, w) => s + w.amount, 0);
  const one = id => ({ period: 'DAYS_30', accountIds: [id] });
  const checkOverdrawn = !card.credit && q.date <= to && (() => { const d = build(one(acct), pf).days.find(x => sameDay(x.date, q.date)); return d && rideValue(d) < 0; })();
  const am = after.minBalance, ad = after.minBalanceDate;
  let message = `${mKo(ad)} 잔액이 ${Math.abs(am).toLocaleString('ko-KR')}원 ${am < 0 ? '모자라요.' : '까지 내려가요.'}`.replace('원 까지', '원까지');
  if (beyond < 0) message += ` 예보 기간 밖에서 ${(-beyond).toLocaleString('ko-KR')}원이 더 빠져요.`;
  if (checkOverdrawn) message += ' 체크카드는 구매일 잔액보다 큰 금액은 결제되지 않을 수 있어요.';
  // 카드 출금 계좌만 보면 모자라는 몫
  const ca = store.accounts.find(a => a.id === acct);
  let shortfall = null;
  if (ca) {
    const b = build(one(acct)), a = build(one(acct), pf);
    if (a.minBalance < 0 && a.minBalance < b.minBalance) shortfall = { account: ca, amount: -a.minBalance, date: a.minBalanceDate };
  }
  return {
    sim: {
      query: { ...q }, card: { id: card.id, name: card.name, credit: card.credit, recommended: !chosen, top: net(card)[1] >= net(top)[1] },
      benefit: { net: benefitAmount, lines: [{ name: benefitName, amount: benefitAmount }], charged: q.amount },
      schedule: schedule.map(w => ({ ...w, beyond: w.date > to })), account: ca || null,
      before: snap(before), after: snap(after), to, message, shortfall,
      days: before.days.map((d, i) => ({ date: d.date, before: rideValue(d), after: rideValue(after.days[i]) })),
      accountsLabel: store.accounts.length === 1 ? shortName(store.accounts[0]) : `계좌 ${store.accounts.length}개 합`,
      assumptions: ['구매일 낮 12시에 결제한다고 보고 계산했어요.'].concat(q.merchant ? [] : ['브랜드를 고르지 않아 브랜드 혜택은 빼고 계산했어요.']),
    },
  };
}

/** 계획 저장 — 일시불 첫 출금일에 예정 지출로 들어간다 */
export function savePlan(sim) {
  const p = {
    id: nextId++, title: (sim.query.title || '').trim().slice(0, 30) || '구매 계획', amount: sim.benefit.charged ?? sim.query.amount,
    payDate: sim.schedule[0]?.date || sim.query.date, date: sim.query.date, card: sim.card.id, minBefore: sim.before.min, minAfter: sim.after.min,
  };
  plans.push(p);
  return p;
}
export function deletePlan(id) { const i = plans.findIndex(p => p.id === id); if (i >= 0) plans.splice(i, 1); }

// ── 받침 ──
const jong = s => { const c = s.trim().slice(-1).charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : -1; };
export const objParticle = s => (jong(s) > 0 ? '을' : '를');
export const dirParticle = s => { const j = jong(s); return j <= 0 || j === 8 ? '로' : '으로'; };
