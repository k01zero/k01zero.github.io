// 소비분석(S-01 · S-04 · S-05) 가짜 데이터 — 원본 FakeReportAndMy · FakeAssetFlow · FakeForecast 시드 사용자 '김야무'
// 숫자는 이번 달(11월)에만 있고 지난 달은 빈 달이다(원본과 같음). 이번 세션 결제(store.payments)는 위에 더한다.
import { TODAY, addDays, daysBetween, lastDay, md } from '../fmt.js';
import * as store from '../store.js';

// ── 달 ──
/** 달 번호 = 연 × 12 + 월(0부터) */
export const ymOf = d => d.getFullYear() * 12 + d.getMonth();
export const THIS_YM = ymOf(TODAY);
export const MIN_YM = THIS_YM - 11;          // 최근 12개월까지(REPORT_MONTHS)
export const ymYear = ym => Math.floor(ym / 12);
export const ymMonth = ym => (ym % 12) + 1;
export const ymFirst = ym => new Date(ymYear(ym), ym % 12, 1);
export const ymDays = ym => lastDay(ymFirst(ym));
/** '11월' · 다른 해면 '2025년 12월' */
export const monthTitle = ym => ymYear(ym) === ymYear(THIS_YM) ? `${ymMonth(ym)}월` : `${ymYear(ym)}년 ${ymMonth(ym)}월`;
/** '11월 1~29일'(이번 달) · '10월' */
export const periodLabel = ym => ym === THIS_YM ? `${ymMonth(ym)}월 1~${TODAY.getDate()}일` : `${ymMonth(ym)}월`;

/** 소비분석 · 혜택 리포트 · 결제 내역이 같이 보는 달(원본 ReportMonth) */
export const shown = { ym: THIS_YM };
/** 화면이 볼 수 있는 달로 맞춤 — 다음 달(예보만)은 소비분석만 */
export const clampYm = (ym, allowNext) => Math.max(MIN_YM, Math.min(allowNext ? THIS_YM + 1 : THIS_YM, ym));

// ── 자산 흐름 · 30일 예보 ──
const HISTORY_DAYS = 45, FORECAST_DAYS = 30, SALARY_DAY = 25, LIVING = 6_000;
const epochDay = d => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const nowBalance = () => store.totalBalance();

/** 지난 끝 잔고 — 날짜로만 정하는 값(같은 날은 늘 같은 값). 25일 월급 뒤 오르고 조금씩 준다 */
function pastBalance(now, date) {
  let since = date.getDate() - SALARY_DAY;
  if (since < 0) since += lastDay(date);
  const wobble = Math.abs((epochDay(date) * 7919) % 9) * 11_000;
  const drift = (epochDay(TODAY) - epochDay(date)) * 1_500;
  return Math.max(12_000, now + 380_000 - since * 21_000 + wobble - drift);
}

/**
 * 예정된 돈(오늘부터 며칠 뒤) — type: OUT(지출) · BILL(카드 청구) · EST(추정) · IN(수입), expected: 금액 확정 전
 * 추정(EST)은 'AI 생활비 반영' 선에만 들어간다
 */
const FLOWS = [
  { at: 2, label: '미용실', amount: -25_000, type: 'OUT' },
  { at: 4, label: '신한카드 청구', amount: -150_000, type: 'BILL', expected: true },
  { at: 4, label: `생활카드 · ${md(addDays(TODAY, 1))}~${md(addDays(TODAY, 3))} 3일 × 일평균 12,000원`, amount: -36_000, type: 'EST' },
  { at: 9, label: '월세', amount: -250_000, type: 'OUT' },
  { at: 11, label: '통신비', amount: -35_000, type: 'OUT' },
  { at: 16, label: '구독료 (OTT·음악)', amount: -15_000, type: 'OUT' },
  { at: daysBetween(TODAY, new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, SALARY_DAY)), label: '월급', amount: 2_800_000, type: 'IN' },
];
/** 예보 끝 다음 — 그래프 밖 큰 출금(원본 beyondHorizon) */
const BEYOND = [{ at: FORECAST_DAYS + 2, label: `톡톡카드 ${addDays(TODAY, FORECAST_DAYS + 2).getMonth() + 1}월 청구`, amount: -180_000 }];

/** 오늘(0)부터 30일 — { date, value(AI 생활비 반영), events } */
export function forecastDays() {
  const now = nowBalance();
  let expected = now, est = 0;
  const out = [];
  for (let i = 0; i <= FORECAST_DAYS; i++) {
    const events = FLOWS.filter(f => f.at === i);
    events.forEach(f => { if (f.type === 'EST') est += f.amount; else expected += f.amount; });
    out.push({ date: addDays(TODAY, i), value: expected - LIVING * i + est, events });
  }
  return out;
}
export const forecastEnd = () => addDays(TODAY, FORECAST_DAYS);
/** 7 · 14 · 30일 뒤 */
export const forecastAfter = n => { const d = forecastDays()[n]; return { date: d.date, value: d.value }; };
/** 그달에 있는 예보 범위 밖 출금 */
export const beyondInMonth = ym => BEYOND.map(b => ({ ...b, date: addDays(TODAY, b.at) })).filter(b => ymOf(b.date) === ym && b.amount < 0);

/**
 * 한 달 날짜별 — kind: ACTUAL(실제) · TODAY(지금) · EXPECTED(예상) · NO_DATA(데이터 없음) · OUT_OF_RANGE(범위 밖)
 * 지난 잔고는 오늘부터 45일 앞까지만, 예보는 오늘부터 30일
 */
export function assetDays(ym) {
  const now = nowBalance();
  const fc = forecastDays();
  const first = ymFirst(ym), n = ymDays(ym);
  return Array.from({ length: n }, (_, k) => {
    const date = addDays(first, k);
    const off = daysBetween(TODAY, date);
    if (off < 0) return -off <= HISTORY_DAYS ? { date, kind: 'ACTUAL', value: pastBalance(now, date), events: [] } : { date, kind: 'NO_DATA', value: null, events: [] };
    if (off === 0) return { date, kind: 'TODAY', value: now, events: fc[0].events };
    if (off <= FORECAST_DAYS) return { date, kind: 'EXPECTED', value: fc[off].value, events: fc[off].events };
    return { date, kind: 'OUT_OF_RANGE', value: null, events: [] };
  });
}
/** 지난 잔고가 비는 구간 — '10/1~10/14 · 거래 내역이 …' */
export function gapLine(days) {
  const gap = days.filter(d => d.kind === 'NO_DATA' && daysBetween(TODAY, d.date) < 0);
  if (!gap.length) return null;
  const a = md(gap[0].date), b = md(gap[gap.length - 1].date);
  return `${a === b ? a : `${a}~${b}`} · 거래 내역이 모두 오지 않아 지난 잔고를 확인하지 못했어요`;
}
export const KIND_SHORT = { ACTUAL: '실제', TODAY: '지금', EXPECTED: '예상', NO_DATA: '데이터 없음', OUT_OF_RANGE: '범위 밖' };
export const HATCH_LABEL = { NO_DATA: '실제 잔고 없음', OUT_OF_RANGE: '예보 범위 밖' };
/** 입출금 보조 줄 — '예정 · 카드 청구 · 금액 확정 전' */
export const eventSub = (e, today) => `${today ? '오늘' : '예정'} · ${e.type === 'BILL' ? (e.expected ? '카드 청구 · 금액 확정 전' : '카드 청구') : e.type === 'EST' ? '추정' : e.amount > 0 ? '수입' : '지출'}`;

/** 알약 금액 — '−2.5만' · '−18.6만' · '+280만' · '−6.3천'(버림, 끝의 0은 뗌) */
export function pillAmount(net) {
  if (!net) return null;
  const sign = net > 0 ? '+' : '−';
  const a = Math.abs(net);
  const dec = (v, div) => { const i = Math.floor(v / div), f = v % div; if (!f) return String(i); return `${i}.${String(f).padStart(String(div).length - 1, '0').replace(/0+$/, '')}`; };
  if (a < 10_000) return `${sign}${dec(Math.max(1, Math.floor(a / 100)), 10)}천`;
  for (const [size, unit] of [[1e4, '만'], [1e8, '억'], [1e12, '조']]) {
    const h = Math.floor(a / (size / 100));
    if (h >= 10_000 * 100 && unit !== '조') continue;
    return `${sign}${dec(h, 100)}${unit}`;
  }
  return null;
}

// ── 결제 내역(S-05) ──
/** 업종 — 가맹점 이름으로(원본 FakeReportAndMy.categoryOf) */
export function categoryOf(name) {
  if (/카페|베이커리|스타벅스|커피/.test(name)) return '카페';
  if (/GS25|CU|편의점|세븐/.test(name)) return '편의점';
  if (/대중교통|지하철|버스/.test(name)) return '대중교통';
  if (/마트/.test(name)) return '마트';
  if (/주유/.test(name)) return '주유';
  if (/몰|쿠팡/.test(name)) return '온라인 쇼핑';
  if (/상품권/.test(name)) return '상품권';
  if (/생활용품|다이소/.test(name)) return '생활';
  return '음식점';
}
// [번호, 며칠 전, 시각, 가맹점, 카드, 금액, 혜택, 혜택 이름, 실적 제외]
const SEED = [
  [938, 0, '09:38', '스타벅스 역삼점', 11, 15_000, 7_500],
  [937, 0, '08:12', '지하철 (대중교통)', 14, 1_450, 145],
  [936, 1, '19:42', '야무치킨 역삼점', 13, 22_000],
  [935, 1, '18:50', '역삼 생활용품점', 12, 39_000, 468, '적립'],
  [934, 1, '12:30', '스타벅스 테헤란점', 11, 4_500, 2_250],
  [933, 1, '12:05', '역삼 백반집', 12, 24_000, 288, '적립'],
  [932, 2, '20:15', '동네마트 역삼점', 15, 32_000, 3_000],
  [931, 2, '12:40', '역삼 국수집', 12, 9_000],
  [930, 2, '12:10', '모바일 문화상품권', 13, 50_000, null, null, true],
  [929, 2, '08:05', '역삼 베이커리', 12, 5_500, 66, '적립'],
];
const GEN_NAMES = [['GS25 역삼역점', 16], ['야무주유소 선릉점', 15], ['역삼 분식', 11], ['온라인 야무몰', 13], ['버스 (대중교통)', 14]];
const GEN_AMOUNTS = [6_800, 41_000, 8_500, 23_900, 1_450];
const GEN_TIMES = ['08:40', '12:20', '18:30', '21:10'];
const seedItems = (() => {
  const list = SEED.map(([id, ago, time, merchant, card, amount, benefit, label, excluded]) =>
    ({ id, date: addDays(TODAY, -ago), time, merchant, card, amount, benefit: benefit || null, benefitLabel: label || '할인', excluded: !!excluded, canceled: false }));
  for (let i = 0; i < 57; i++) {
    const [merchant, card] = GEN_NAMES[i % 5];
    list.push({ id: 928 - i, date: addDays(TODAY, -(3 + Math.floor(i / 4))), time: GEN_TIMES[i % 4], merchant, card, amount: GEN_AMOUNTS[i % 5], benefit: null, benefitLabel: '할인', excluded: false, canceled: false });
  }
  return list.map(p => ({ ...p, category: categoryOf(p.merchant) }));
})();
const SEED_TOTAL = 2_164_200;
const two = n => String(n).padStart(2, '0');
/** 이번 세션 결제(P-07 영수증) → 결제 내역 한 줄 */
const fromReceipt = r => {
  const at = r.paidAt instanceof Date ? r.paidAt : TODAY;
  return {
    id: r.id, date: new Date(at.getFullYear(), at.getMonth(), at.getDate()), time: r.time || `${two(at.getHours())}:${two(at.getMinutes())}`,
    merchant: r.merchant, card: r.card, amount: r.amount, category: categoryOf(r.merchant || ''),
    benefit: r.canceled ? null : (r.benefit > 0 ? r.benefit : null), benefitLabel: r.kind === 'POINT' || r.kind === 'CASHBACK' ? '적립' : '할인',
    excluded: false, canceled: !!r.canceled, session: true,
  };
};
const sessionItems = () => store.payments.map(fromReceipt).filter(p => ymOf(p.date) === THIS_YM);

/** 그달 결제 — 이번 세션 결제가 맨 위 */
export function payments(ym) {
  if (ym !== THIS_YM) return { count: 0, amount: 0, items: [] };
  const extra = sessionItems();
  const items = [...extra, ...seedItems];
  const canceled = extra.filter(p => p.canceled).reduce((s, p) => s + p.amount, 0);
  return { count: items.length, amount: SEED_TOTAL + extra.reduce((s, p) => s + p.amount, 0) - canceled, items };
}
export const PAGE_SIZE = 20;

// ── 사용금액(S-01) ──
export function spend(ym) {
  if (ym !== THIS_YM) return { empty: true };
  const extra = sessionItems().filter(p => !p.canceled);
  const plus = extra.reduce((s, p) => s + p.amount, 0);
  return {
    empty: false, spent: 842_000 + plus, diff: 48_000 + plus,
    categories: [{ name: '식비', ratio: 29, amount: 248_000 }, { name: '쇼핑', ratio: 20, amount: 172_000 }, { name: '주유·마트', ratio: 16, amount: 138_000 }],
    benefit: 32_400 + extra.reduce((s, p) => s + (p.benefit || 0), 0),
    count: payments(ym).count,
  };
}
/** '지난달 같은 기간보다 48,000원 더 썼어요' */
export const diffSentence = diff => diff > 0 ? ['지난달 같은 기간보다 ', `${diff.toLocaleString('ko-KR')}원 더`, ' 썼어요'] : diff < 0 ? ['지난달 같은 기간보다 ', `${(-diff).toLocaleString('ko-KR')}원 덜`, ' 썼어요'] : ['지난달 같은 기간과 같아요', '', ''];

// ── 혜택 리포트(S-04) ──
/** 이번 달 혜택 — 확정 · 예정 · 원화로 못 바꾼 건수. 이번 세션 결제 혜택은 예정으로 더한다(즉시 할인은 확정) */
export function benefitReport(ym) {
  if (ym !== THIS_YM) return { empty: true };
  const kinds = [
    { kind: 'DISCOUNT', label: '할인', confirmed: 18_000, unconfirmed: 2_400, unconverted: 0 },
    { kind: 'CASHBACK', label: '캐시백', confirmed: 6_000, unconfirmed: 1_000, unconverted: 0 },
    { kind: 'POINT', label: '적립', confirmed: 0, unconfirmed: 5_000, unconverted: 1 },
  ];
  const cards = [
    { card: 11, name: 'KB국민 청춘대로 톡톡카드', confirmed: 14_000, unconfirmed: 4_400, unconverted: 1 },
    { card: 15, name: '신한카드 Mr.Life', confirmed: 8_000, unconfirmed: 4_000, unconverted: 0 },
    { card: 99, name: '삼성카드 taptap O', confirmed: 2_000, unconfirmed: 0, unconverted: 0 },
  ];
  const places = [['생활·렌탈', 10_000], ['마트·주유', 8_300], ['카페', 5_280]];
  let extra = 0;
  store.payments.filter(r => !r.canceled && r.benefit > 0).forEach(r => {
    extra += r.benefit;
    const now = r.kind === 'INSTANT';
    const k = kinds.find(x => x.kind === (r.kind === 'CASHBACK' ? 'CASHBACK' : r.kind === 'POINT' ? 'POINT' : 'DISCOUNT'));
    k[now ? 'confirmed' : 'unconfirmed'] += r.benefit;
    let c = cards.find(x => x.card === r.card);
    if (!c) cards.push(c = { card: r.card, name: store.cardById(r.card)?.name || '카드', confirmed: 0, unconfirmed: 0, unconverted: 0 });
    c[now ? 'confirmed' : 'unconfirmed'] += r.benefit;
    const cat = categoryOf(r.merchant || '');
    const place = cat === '카페' ? '카페' : cat === '마트' || cat === '주유' ? '마트·주유' : cat === '생활' ? '생활·렌탈' : cat;
    const p = places.find(x => x[0] === place);
    if (p) p[1] += r.benefit; else places.push([place, r.benefit]);
  });
  return {
    empty: false,
    received: 32_400 + extra, unconverted: 1, yamuExtra: 5_200,
    kinds, cards: cards.sort((a, b) => (b.confirmed + b.unconfirmed) - (a.confirmed + a.unconfirmed)),
    missedTotal: 2_980,
    missed: [
      { merchant: '동네마트 역삼점', date: addDays(TODAY, -5), reason: '자동 선택 꺼짐', amount: 2_080 },
      { merchant: '편의점 테헤란점', date: addDays(TODAY, -8), reason: '직접 고른 카드', amount: 900 },
    ],
    places: places.sort((a, b) => b[1] - a[1]),
  };
}
/** '(예정) 4,400원 · 원화로 못 바꾼 1건' */
export const amountSub = (unconfirmed, unconverted) =>
  [unconfirmed > 0 && `(예정) ${unconfirmed.toLocaleString('ko-KR')}원`, unconverted > 0 && `원화로 못 바꾼 ${unconverted}건`].filter(Boolean).join(' · ') || null;
